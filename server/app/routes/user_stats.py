"""User statistics & analytics routes for Edvanta backend."""

import logging
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request

from app.config import Config
from app.middleware.auth import require_auth, verify_user_ownership
from app.utils.mongo_utils import connect_to_mongodb

logger = logging.getLogger(__name__)

user_stats_bp = Blueprint("user_stats", __name__)

client = None
db = None
quiz_history_collection = None
roadmaps_collection = None


def get_collections():
    """Retrieve collections dynamically with reconnection support."""
    global client, db, quiz_history_collection, roadmaps_collection
    if db is None or quiz_history_collection is None or roadmaps_collection is None:
        try:
            client, db, _ = connect_to_mongodb()
            if db is not None:
                quiz_history_collection = db[Config.MONGODB_QUIZ_HISTORY_COLLECTION]
                roadmaps_collection = db[Config.MONGODB_ROADMAP_COLLECTION]
        except Exception as exc:
            logger.warning("MongoDB connection failed in user_stats: %s", exc)
    return db, quiz_history_collection, roadmaps_collection


get_collections()


@user_stats_bp.route("/api/user-stats", methods=["GET"])
@require_auth
def get_user_stats():
    """Get real-time user statistics: Active Roadmaps, Skills Learning, Quizzes Made."""
    user_email = request.args.get("user_email") or request.args.get("userEmail")
    try:
        if not user_email:
            return jsonify({"error": "user_email parameter is required"}), 400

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

        db_conn, q_col, r_col = get_collections()
        if db_conn is None or q_col is None or r_col is None:
            return (
                jsonify(
                    {
                        "error": "Database not available",
                        "total_learning_minutes": 0,
                        "quizzes_taken": 0,
                        "active_roadmaps": 0,
                        "skills_learning": 0,
                        "roadmaps_created": 0,
                        "total_skills_learning": 0,
                        "data_source": "fallback_no_db",
                        "user_email": user_email,
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    }
                ),
                503,
            )

        active_roadmaps_count = r_col.count_documents({"user_email": user_email})

        skills_pipeline = [
            {"$match": {"user_email": user_email}},
            {"$project": {"nodes": {"$ifNull": ["$data.nodes", []]}}},
            {"$unwind": "$nodes"},
            {
                "$project": {
                    "skills": {
                        "$cond": {
                            "if": {"$isArray": "$nodes.skills"},
                            "then": "$nodes.skills",
                            "else": {
                                "$cond": {
                                    "if": {
                                        "$and": [
                                            {"$ne": ["$nodes.title", None]},
                                            {"$ne": ["$nodes.title", ""]},
                                        ]
                                    },
                                    "then": ["$nodes.title"],
                                    "else": [],
                                }
                            },
                        }
                    }
                }
            },
            {"$unwind": "$skills"},
            {"$match": {"skills": {"$type": "string", "$ne": ""}}},
            {"$group": {"_id": {"$toLower": {"$trim": {"input": "$skills"}}}}},
            {"$count": "unique_skills_count"},
        ]

        skills_result = list(r_col.aggregate(skills_pipeline))
        unique_skills_count = (
            skills_result[0].get("unique_skills_count", 0) if skills_result else 0
        )

        quizzes_made_count = q_col.count_documents({"user_email": user_email})
        estimated_learning_minutes = (quizzes_made_count * 12) + (
            unique_skills_count * 15
        )

        return (
            jsonify(
                {
                    "total_learning_minutes": estimated_learning_minutes,
                    "quizzes_taken": quizzes_made_count,
                    "active_roadmaps": active_roadmaps_count,
                    "skills_learning": unique_skills_count,
                    "roadmaps_created": active_roadmaps_count,
                    "total_skills_learning": unique_skills_count,
                    "data_source": "real_mongodb_data",
                    "user_email": user_email,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            ),
            200,
        )

    except Exception as exc:
        logger.error("Failed to retrieve user stats: %s", exc)
        return (
            jsonify(
                {
                    "error": f"Failed to retrieve user stats: {exc!s}",
                    "total_learning_minutes": 0,
                    "quizzes_taken": 0,
                    "active_roadmaps": 0,
                    "skills_learning": 0,
                    "roadmaps_created": 0,
                    "total_skills_learning": 0,
                    "data_source": "error_fallback",
                    "user_email": user_email or "unknown",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            ),
            500,
        )


@user_stats_bp.route("/api/user-stats/test", methods=["GET"])
def test_user_stats():
    """Test endpoint to verify user-stats routes are working."""
    db_conn, q_col, r_col = get_collections()
    return (
        jsonify(
            {
                "status": "ok",
                "message": "User stats routes are working",
                "mongodb_available": db_conn is not None,
                "collections_available": {
                    "quiz_history": q_col is not None,
                    "roadmaps": r_col is not None,
                },
            }
        ),
        200,
    )


@user_stats_bp.route("/api/user-stats/session", methods=["POST"])
def save_user_session():
    """Deprecated: No session storage needed for real-time stats."""
    return (
        jsonify(
            {
                "success": True,
                "message": "Session tracking not needed - using real-time calculations",
                "deprecated": True,
            }
        ),
        200,
    )


@user_stats_bp.route("/api/user-stats/debug", methods=["GET"])
@require_auth
def debug_user_stats():
    """Debug endpoint to verify data sources (protected by auth and ownership check)."""
    try:
        user_email = request.args.get("user_email") or request.args.get("userEmail")
        if not user_email:
            return jsonify({"error": "user_email parameter is required"}), 400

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

        db_conn, q_col, r_col = get_collections()
        if db_conn is None or q_col is None or r_col is None:
            return jsonify({"error": "Database connection not available"}), 503

        roadmap_sample = r_col.find_one({"user_email": user_email})
        roadmap_count = r_col.count_documents({"user_email": user_email})

        quiz_sample = q_col.find_one({"user_email": user_email})
        quiz_count = q_col.count_documents({"user_email": user_email})

        sample_skills = []
        if (
            roadmap_sample
            and isinstance(roadmap_sample.get("data"), dict)
            and "nodes" in roadmap_sample["data"]
        ):
            sample_skills = roadmap_sample["data"]["nodes"][:3]

        return (
            jsonify(
                {
                    "user_email": user_email,
                    "roadmaps": {
                        "count": roadmap_count,
                        "has_sample": roadmap_sample is not None,
                        "sample_skills_structure": sample_skills,
                    },
                    "quizzes": {
                        "count": quiz_count,
                        "has_sample": quiz_sample is not None,
                        "sample_fields": (
                            list(quiz_sample.keys()) if quiz_sample else []
                        ),
                    },
                }
            ),
            200,
        )

    except Exception as exc:
        logger.error("Debug user stats error: %s", exc)
        return jsonify({"error": f"Debug error: {exc!s}"}), 500
