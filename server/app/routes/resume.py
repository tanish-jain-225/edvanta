"""Resume upload, parsing, and AI ATS analysis endpoints."""

import io
import logging
from datetime import datetime, timezone

import cloudinary
import cloudinary.uploader
import PyPDF2
from flask import Blueprint, jsonify, request

from app.config import Config
from app.middleware.auth import require_auth, verify_user_ownership
from app.utils.ai_utils import analyze_resume_text
from app.utils.mongo_utils import connect_to_mongodb, safe_object_id

logger = logging.getLogger(__name__)

resume_bp = Blueprint("resume", __name__)

if (
    Config.CLOUDINARY_CLOUD_NAME
    and Config.CLOUDINARY_API_KEY
    and Config.CLOUDINARY_API_SECRET
):
    cloudinary.config(
        cloud_name=Config.CLOUDINARY_CLOUD_NAME,
        api_key=Config.CLOUDINARY_API_KEY,
        api_secret=Config.CLOUDINARY_API_SECRET,
        secure=True,
    )
else:
    logger.warning("Cloudinary credentials not fully configured. Uploads might fail.")

client = None
db = None
resumes_collection = None


def get_resumes_collection():
    """Retrieve the MongoDB resumes collection, initializing connection if needed."""
    global client, db, resumes_collection
    if resumes_collection is None:
        try:
            client, db, _ = connect_to_mongodb()
            if db is not None:
                resumes_collection = db[Config.MONGODB_RESUME_COLLECTION]
                logger.info(
                    f"Resume MongoDB connected successfully to {Config.MONGODB_DB_NAME}"
                )
        except Exception as exc:
            logger.warning(f"Resume MongoDB connection failed: {exc!s}")
    return resumes_collection


def _get_authenticated_email() -> str | None:
    if hasattr(request, "user") and isinstance(request.user, dict):
        return request.user.get("email")
    return None


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract plain text from PDF file bytes using PyPDF2."""
    pdf_file = io.BytesIO(file_bytes)
    reader = PyPDF2.PdfReader(pdf_file)
    if reader.is_encrypted:
        try:
            if reader.decrypt("") == 0:
                raise ValueError("Encrypted PDF files are not supported.")
        except Exception as exc:
            raise ValueError("Encrypted PDF files are not supported.") from exc

    text_parts = []
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text_parts.append(page_text)
    return "\n".join(text_parts)


@resume_bp.route("/api/resume/analyze", methods=["POST"])
@require_auth
def analyze_resume():
    """Upload resume to Cloudinary, extract text and analyze with Gemini AI."""
    if "file" not in request.files:
        return jsonify({"error": "No file part in request"}), 400

    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "No file selected"}), 400

    user_email = (
        request.form.get("user_email")
        or request.args.get("user_email")
        or _get_authenticated_email()
    )
    if user_email and not verify_user_ownership(user_email):
        return (
            jsonify(
                {
                    "error": "Forbidden: Access denied to requested user data",
                    "code": "FORBIDDEN",
                }
            ),
            403,
        )

    content_length = request.content_length
    if content_length and content_length > 10 * 1024 * 1024:
        return jsonify({"error": "File size exceeds 10MB limit."}), 400

    file_bytes = file.read()
    if len(file_bytes) > 10 * 1024 * 1024:
        return jsonify({"error": "File size exceeds 10MB limit."}), 400

    filename = file.filename.lower()
    if filename.endswith(".pdf"):
        try:
            resume_text = extract_text_from_pdf(file_bytes)
        except Exception as exc:
            return jsonify({"error": f"Failed to parse PDF file: {exc!s}"}), 400
    elif filename.endswith(".txt"):
        try:
            resume_text = file_bytes.decode("utf-8", errors="ignore")
        except Exception as exc:
            return jsonify({"error": f"Failed to parse text file: {exc!s}"}), 400
    else:
        return (
            jsonify(
                {"error": "Unsupported file format. Please upload a PDF or TXT file."}
            ),
            400,
        )

    if not resume_text.strip():
        return jsonify({"error": "The uploaded file contains no readable text."}), 400

    if not (
        Config.CLOUDINARY_CLOUD_NAME
        and Config.CLOUDINARY_API_KEY
        and Config.CLOUDINARY_API_SECRET
    ):
        return (
            jsonify(
                {"error": "Cloudinary credentials are not configured on the server."}
            ),
            500,
        )

    try:
        file_stream = io.BytesIO(file_bytes)
        is_pdf = filename.endswith(".pdf")
        public_id = f"resume_{int(datetime.now(timezone.utc).timestamp())}"
        if not is_pdf:
            public_id += ".txt"

        upload_result = cloudinary.uploader.upload(
            file_stream,
            folder="edvanta_resumes",
            resource_type="auto",
            public_id=public_id,
            filename=file.filename,
        )
        secure_url = upload_result.get("secure_url")
    except Exception as exc:
        logger.error("Cloudinary upload failed: %s", exc)
        return jsonify({"error": f"Cloudinary upload failed: {exc!s}"}), 500

    try:
        analysis_result = analyze_resume_text(resume_text)
        if not analysis_result.get("success"):
            return (
                jsonify(
                    {"error": f"Gemini analysis failed: {analysis_result.get('error')}"}
                ),
                500,
            )

        response_payload = {
            "success": True,
            "file_url": secure_url,
            "filename": file.filename,
            "analysis": analysis_result["analysis"],
        }

        col = get_resumes_collection()
        if col is not None and user_email:
            try:
                resume_doc = {
                    "user_email": user_email,
                    "filename": file.filename,
                    "file_url": secure_url,
                    "analysis": analysis_result["analysis"],
                    "created_at": datetime.now(timezone.utc),
                }
                result = col.insert_one(resume_doc)
                response_payload["id"] = str(result.inserted_id)
            except Exception as db_err:
                logger.warning("Failed to save resume analysis to MongoDB: %s", db_err)

        return jsonify(response_payload), 200
    except Exception as exc:
        logger.error("Resume analysis error: %s", exc)
        return (
            jsonify({"error": f"An error occurred during resume analysis: {exc!s}"}),
            500,
        )


@resume_bp.route("/api/resume/history", methods=["GET"])
@require_auth
def get_resume_history():
    """Fetch saved resume analyses for a user."""
    user_email = request.args.get("user_email")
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

    col = get_resumes_collection()
    if col is None:
        return jsonify({"error": "Database connection not available"}), 503

    try:
        cursor = col.find({"user_email": user_email}).sort("created_at", -1)
        history = []
        for doc in cursor:
            created_at = doc.get("created_at")
            history.append(
                {
                    "id": str(doc["_id"]),
                    "user_email": doc.get("user_email"),
                    "filename": doc.get("filename"),
                    "file_url": doc.get("file_url"),
                    "analysis": doc.get("analysis"),
                    "created_at": (
                        created_at.isoformat()
                        if isinstance(created_at, datetime)
                        else created_at
                    ),
                }
            )
        return jsonify(history), 200
    except Exception as exc:
        logger.error("Failed to retrieve resume history: %s", exc)
        return jsonify({"error": f"Failed to retrieve resume history: {exc!s}"}), 500


@resume_bp.route("/api/resume/history/<resume_id>", methods=["DELETE"])
@require_auth
def delete_resume_analysis(resume_id):
    """Delete a specific resume analysis by its ID with ownership check."""
    oid = safe_object_id(resume_id)
    if not oid:
        return jsonify({"error": "Invalid resume ID format"}), 400

    user_email = request.args.get("user_email") or _get_authenticated_email()
    if user_email and not verify_user_ownership(user_email):
        return (
            jsonify(
                {
                    "error": "Forbidden: Access denied to requested user data",
                    "code": "FORBIDDEN",
                }
            ),
            403,
        )

    col = get_resumes_collection()
    if col is None:
        return jsonify({"error": "Database connection not available"}), 503

    try:
        delete_filter = {"_id": oid}
        if user_email:
            delete_filter["user_email"] = user_email
        result = col.delete_one(delete_filter)
        if result.deleted_count == 0:
            return jsonify({"error": "Resume analysis not found"}), 404
        return (
            jsonify(
                {"success": True, "message": "Resume analysis deleted successfully"}
            ),
            200,
        )
    except Exception as exc:
        logger.error("Failed to delete resume analysis: %s", exc)
        return jsonify({"error": f"Failed to delete resume analysis: {exc!s}"}), 500
