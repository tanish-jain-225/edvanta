"""Roadmap generation endpoints.

Generates a learning roadmap with milestones, resources and estimated durations using centralized AI.
Stores and retrieves roadmaps from MongoDB with in-memory fallback.
"""

import html
import io
import logging
import uuid
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request, send_file

from app.middleware.auth import require_auth, verify_user_ownership
from app.utils.ai_utils import generate_roadmap_content
from app.utils.mongo_utils import connect_to_mongodb

logger = logging.getLogger(__name__)

roadmap_bp = Blueprint("roadmap", __name__)

client, db, collection_name = connect_to_mongodb("MONGODB_ROADMAP_COLLECTION")
_in_memory_roadmaps = {}


def _serialize_roadmap(roadmap: dict) -> dict:
    """Serialize MongoDB ObjectId and datetime fields cleanly for JSON output."""
    if "_id" in roadmap:
        roadmap["_id"] = str(roadmap["_id"])
    for field in ("created_at", "updated_at"):
        if field in roadmap and isinstance(roadmap[field], datetime):
            roadmap[field] = roadmap[field].isoformat()
    return roadmap


@roadmap_bp.route("/api/roadmap/generate", methods=["POST"])
@require_auth
def generate_roadmap():
    """Generate roadmap for a target skill or goal."""
    global client, db, collection_name
    if db is None:
        client, db, collection_name = connect_to_mongodb("MONGODB_ROADMAP_COLLECTION")

    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify({"error": "Invalid JSON body"}), 400

    raw_goal = data.get("goal")
    raw_background = data.get("background")
    goal = raw_goal.strip() if isinstance(raw_goal, str) else ""
    background = raw_background.strip() if isinstance(raw_background, str) else ""

    raw_duration = data.get("duration_weeks") or data.get("duration")
    try:
        duration_weeks = int(raw_duration) if raw_duration is not None else 12
        if duration_weeks < 1:
            duration_weeks = 12
        elif duration_weeks > 260:
            duration_weeks = 260
    except (TypeError, ValueError):
        duration_weeks = 12

    user_email = data.get("user_email") or data.get("userEmail")

    if not goal or not background:
        return jsonify({"error": "Missing goal or background"}), 400

    if not user_email:
        return jsonify({"error": "Missing user email"}), 400

    if not verify_user_ownership(user_email):
        return (
            jsonify(
                {
                    "error": "Forbidden: Access denied to requested user data",
                    "code": "FORBIDDEN",
                }
            ),
            403,
        )

    try:
        result = generate_roadmap_content(goal, background, duration_weeks)

        if not result.get("success"):
            raise RuntimeError(
                f"AI roadmap generation failed: {result.get('error', 'Unknown error')}"
            )

        roadmap_data = result["roadmap"]

        roadmap_document = {
            "id": str(uuid.uuid4()),
            "user_email": user_email,
            "title": goal,
            "description": background,
            "duration_weeks": duration_weeks,
            "created_at": datetime.now(timezone.utc),
            "data": roadmap_data,
        }

        if db is not None and collection_name is not None:
            roadmap_collection = db[collection_name]
            roadmap_collection.insert_one(roadmap_document)
        else:
            _in_memory_roadmaps[roadmap_document["id"]] = roadmap_document

        return jsonify(
            {"success": True, "roadmap": _serialize_roadmap(roadmap_document.copy())}
        )
    except Exception as exc:
        logger.error("Roadmap generation failed: %s", exc)
        return jsonify({"error": f"Roadmap generation failed: {exc!s}"}), 500


@roadmap_bp.route("/api/roadmap/user", methods=["GET"])
@require_auth
def get_user_roadmaps():
    """Get all roadmaps for a specific user."""
    global client, db, collection_name
    if db is None:
        client, db, collection_name = connect_to_mongodb("MONGODB_ROADMAP_COLLECTION")

    user_email = request.args.get("user_email") or request.args.get("userEmail")
    if not user_email:
        return jsonify({"error": "Missing user_email parameter"}), 400

    if not verify_user_ownership(user_email):
        return (
            jsonify(
                {
                    "error": "Forbidden: Access denied to requested user data",
                    "code": "FORBIDDEN",
                }
            ),
            403,
        )

    try:
        if db is not None and collection_name is not None:
            roadmap_collection = db[collection_name]
            roadmaps_cursor = roadmap_collection.find({"user_email": user_email}).sort(
                "created_at", -1
            )
            return jsonify([_serialize_roadmap(roadmap) for roadmap in roadmaps_cursor])

        user_roadmaps = [
            _serialize_roadmap(r.copy())
            for r in _in_memory_roadmaps.values()
            if r.get("user_email") == user_email
        ]
        return jsonify(user_roadmaps)
    except Exception as exc:
        logger.error("Failed to retrieve roadmaps: %s", exc)
        return jsonify({"error": f"Failed to retrieve roadmaps: {exc!s}"}), 500


@roadmap_bp.route("/api/roadmap/<roadmap_id>", methods=["GET", "PUT", "DELETE"])
@require_auth
def get_roadmap_by_id(roadmap_id):
    """Get, update, or delete a specific roadmap by ID."""
    global client, db, collection_name
    if db is None:
        client, db, collection_name = connect_to_mongodb("MONGODB_ROADMAP_COLLECTION")

    if not roadmap_id:
        return jsonify({"error": "Missing roadmap_id parameter"}), 400

    user_email = request.args.get("user_email") or request.args.get("userEmail")
    if not user_email:
        return jsonify({"error": "Missing user_email parameter"}), 400

    if not verify_user_ownership(user_email):
        return (
            jsonify(
                {
                    "error": "Forbidden: Access denied to requested user data",
                    "code": "FORBIDDEN",
                }
            ),
            403,
        )

    try:
        if db is not None and collection_name is not None:
            roadmap_collection = db[collection_name]
            roadmap = roadmap_collection.find_one(
                {"id": roadmap_id, "user_email": user_email}
            )

            if not roadmap:
                return jsonify({"error": "Roadmap not found or access denied"}), 404

            if request.method == "PUT":
                update_data = {}
                body = request.get_json(silent=True) or {}
                for field in ["title", "description", "duration_weeks", "data"]:
                    if field in body:
                        update_data[field] = body[field]

                if not update_data:
                    return jsonify({"error": "No update payload provided"}), 400

                update_data["updated_at"] = datetime.now(timezone.utc)
                result = roadmap_collection.update_one(
                    {"id": roadmap_id, "user_email": user_email},
                    {"$set": update_data},
                )

                if result.modified_count > 0:
                    updated_doc = roadmap_collection.find_one(
                        {"id": roadmap_id, "user_email": user_email}
                    )
                    return (
                        jsonify(
                            {
                                "success": True,
                                "roadmap": _serialize_roadmap(updated_doc),
                            }
                        ),
                        200,
                    )

                return (
                    jsonify({"success": True, "message": "No changes were made"}),
                    200,
                )

            if request.method == "DELETE":
                result = roadmap_collection.delete_one(
                    {"id": roadmap_id, "user_email": user_email}
                )
                if result.deleted_count > 0:
                    return (
                        jsonify(
                            {"success": True, "message": "Roadmap deleted successfully"}
                        ),
                        200,
                    )
                return jsonify({"error": "Failed to delete roadmap"}), 500

            return jsonify(_serialize_roadmap(roadmap))

        # In-memory fallback store
        target = None
        for roadmap in _in_memory_roadmaps.values():
            if (
                roadmap.get("id") == roadmap_id
                and roadmap.get("user_email") == user_email
            ):
                target = roadmap
                break

        if not target:
            return jsonify({"error": "Roadmap not found or access denied"}), 404

        if request.method == "PUT":
            body = request.get_json(silent=True) or {}
            has_updates = False
            for field in ["title", "description", "duration_weeks", "data"]:
                if field in body:
                    target[field] = body[field]
                    has_updates = True
            if not has_updates:
                return jsonify({"error": "No update payload provided"}), 400
            target["updated_at"] = datetime.now(timezone.utc)
            _in_memory_roadmaps[target.get("id")] = target
            return (
                jsonify(
                    {"success": True, "roadmap": _serialize_roadmap(target.copy())}
                ),
                200,
            )

        if request.method == "DELETE":
            _in_memory_roadmaps.pop(target.get("id"), None)
            return (
                jsonify({"success": True, "message": "Roadmap deleted successfully"}),
                200,
            )

        return jsonify(_serialize_roadmap(target.copy()))

    except Exception as exc:
        logger.error("Roadmap operation failed: %s", exc)
        return jsonify({"error": f"Operation failed: {exc!s}"}), 500


@roadmap_bp.route("/api/roadmap/download/<roadmap_id>", methods=["GET"])
@require_auth
def download_roadmap(roadmap_id):
    """Download a roadmap as PDF."""
    global client, db, collection_name
    if db is None:
        client, db, collection_name = connect_to_mongodb("MONGODB_ROADMAP_COLLECTION")

    user_email = request.args.get("user_email") or request.args.get("userEmail")
    if not user_email:
        return jsonify({"error": "Missing user_email parameter"}), 400

    if not verify_user_ownership(user_email):
        return (
            jsonify(
                {
                    "error": "Forbidden: Access denied to requested user data",
                    "code": "FORBIDDEN",
                }
            ),
            403,
        )

    try:
        if db is not None and collection_name is not None:
            roadmap_collection = db[collection_name]
            roadmap = roadmap_collection.find_one(
                {"id": roadmap_id, "user_email": user_email}
            )
        else:
            roadmap = _in_memory_roadmaps.get(roadmap_id)
            if roadmap and roadmap.get("user_email") != user_email:
                roadmap = None

        if not roadmap:
            return jsonify({"error": "Roadmap not found or access denied"}), 404

        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
        from reportlab.lib.units import mm
        from reportlab.platypus import (
            ListFlowable,
            ListItem,
            Paragraph,
            SimpleDocTemplate,
            Spacer,
        )

        title_text = str(roadmap.get("title") or "Learning Roadmap")
        description_text = str(roadmap.get("description") or "")
        roadmap_data = roadmap.get("data") or {}

        buf = io.BytesIO()
        doc = SimpleDocTemplate(
            buf,
            pagesize=A4,
            leftMargin=18 * mm,
            rightMargin=18 * mm,
            topMargin=18 * mm,
            bottomMargin=18 * mm,
            title=f"Roadmap: {title_text}",
        )

        styles = getSampleStyleSheet()
        h1 = ParagraphStyle(
            "Title", parent=styles["Heading1"], fontSize=18, leading=22, spaceAfter=6
        )
        h2 = ParagraphStyle(
            "Section",
            parent=styles["Heading2"],
            fontSize=13,
            spaceBefore=12,
            spaceAfter=6,
        )
        normal = styles["BodyText"]

        story = [
            Paragraph(f"Roadmap: {html.escape(title_text)}", h1),
            Spacer(1, 6),
        ]

        if description_text:
            story.append(Paragraph(html.escape(description_text), normal))
            story.append(Spacer(1, 12))

        if roadmap.get("duration_weeks"):
            story.append(
                Paragraph(f"Target Duration: {roadmap['duration_weeks']} weeks", normal)
            )
            story.append(Spacer(1, 6))

        if roadmap.get("created_at"):
            created_date = roadmap["created_at"]
            if isinstance(created_date, datetime):
                created_str = created_date.strftime("%Y-%m-%d")
            elif isinstance(created_date, str):
                try:
                    dt = datetime.fromisoformat(created_date.replace("Z", "+00:00"))
                    created_str = dt.strftime("%Y-%m-%d")
                except ValueError:
                    created_str = created_date[:10]
            else:
                created_str = str(created_date)
            story.append(Paragraph(f"Created: {html.escape(created_str)}", normal))
            story.append(Spacer(1, 12))

        story.append(Paragraph("Learning Path:", h2))
        story.append(Spacer(1, 6))

        nodes = roadmap_data.get("nodes") or []
        for i, node in enumerate(nodes, 1):
            node_title = str(node.get("title") or f"Step {i}")
            node_desc = str(node.get("description") or "")
            story.append(Paragraph(f"{i}. {html.escape(node_title)}", h2))
            if node_desc:
                story.append(Paragraph(html.escape(node_desc), normal))
            if node.get("recommended_weeks"):
                story.append(
                    Paragraph(f"Recommended weeks: {node['recommended_weeks']}", normal)
                )
            resources = node.get("resources") or []
            if resources:
                story.append(Paragraph("Resources:", normal))
                bullets = [
                    ListItem(Paragraph(html.escape(str(r)), normal)) for r in resources
                ]
                story.append(ListFlowable(bullets, bulletType="bullet", leftIndent=12))
            story.append(Spacer(1, 12))

        edges = roadmap_data.get("edges") or []
        if edges:
            story.append(Paragraph("Skill Dependencies:", h2))
            story.append(Spacer(1, 6))
            for edge in edges:
                from_node = next(
                    (n for n in nodes if n.get("id") == edge.get("from")), None
                )
                to_node = next(
                    (n for n in nodes if n.get("id") == edge.get("to")), None
                )
                if from_node and to_node:
                    from_title = html.escape(str(from_node.get("title") or ""))
                    to_title = html.escape(str(to_node.get("title") or ""))
                    story.append(Paragraph(f"{from_title} &rarr; {to_title}", normal))
            story.append(Spacer(1, 12))

        doc.build(story)
        buf.seek(0)

        return send_file(
            buf,
            as_attachment=True,
            download_name=f"roadmap_{roadmap_id}.pdf",
            mimetype="application/pdf",
        )

    except Exception as exc:
        logger.error("Roadmap PDF download failed: %s", exc)
        return jsonify({"error": f"Download failed: {exc!s}"}), 500
