"""Doubt Solving Chatbot API endpoints.

Handles conversational Q&A for student doubts with chat session management,
message persistence and AI responses using centralized AI system.
"""

import logging
from datetime import datetime, timezone

from bson import ObjectId
from flask import Blueprint, jsonify, request

from app.middleware.auth import require_auth, verify_user_ownership
from app.utils.ai_utils import get_tutor_response
from app.utils.mongo_utils import connect_to_mongodb, get_mongo_client, safe_object_id

from ..config import Config

logger = logging.getLogger(__name__)

chatbot_bp = Blueprint("chatbot", __name__)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class LazyCollectionProxy:
    """Lazy MongoDB collection proxy with automatic initialization."""

    def __init__(self, init_fn):
        self._init_fn = init_fn
        self._collection = None

    def _get_collection(self):
        if self._collection is None:
            self._collection = self._init_fn()
            if self._collection is None:
                raise RuntimeError(
                    "MongoDB collection not available - connection failed"
                )
        return self._collection

    def __getattr__(self, name):
        return getattr(self._get_collection(), name)

    def __getitem__(self, item):
        return self._get_collection()[item]


def _init_chat_sessions():
    try:
        connect_to_mongodb("MONGODB_CHAT_COLLECTION")
        client = get_mongo_client()
        if client is not None:
            db = client[Config.MONGODB_DB_NAME]
            return db[Config.MONGODB_CHAT_COLLECTION]
    except Exception as exc:
        logger.warning("Chatbot MongoDB connection failed: %s", exc)
    return None


chat_sessions_col = LazyCollectionProxy(_init_chat_sessions)

SYSTEM_PROMPT = """You are an expert educational tutor helping students with their academic doubts and questions. You should:

1. Provide clear, step-by-step explanations
2. Use simple language that students can understand
3. Include relevant examples when helpful
4. Break down complex concepts into digestible parts
5. Encourage learning with follow-up questions
6. If it's a coding question, provide code examples with explanations
7. Be patient, supportive and encouraging
8. Adapt your teaching style to the student's level of understanding
9. Reference previous messages in the conversation when relevant
10. Build upon concepts discussed earlier in the session

Remember to maintain context from previous messages in the conversation to provide personalized and coherent responses."""


def fix_id(document):
    """Convert MongoDB ObjectId to string for JSON serialization."""
    if document and "_id" in document:
        document["id"] = str(document["_id"])
        del document["_id"]
    return document


def get_identifier(source):
    """Extract the preferred identifier and its field from request data or args."""
    if not source:
        return None, None

    user_email = source.get("userEmail") or source.get("user_email")
    user_id = source.get("userId") or source.get("user_id")

    if user_email:
        return user_email, "userEmail"
    if user_id:
        return user_id, "userId"

    return None, None


def append_session_message(session_id, identifier_field, identifier, role, content):
    """Append a message to an existing chat session."""
    if not session_id or not identifier:
        return False

    oid = safe_object_id(session_id)
    if not oid:
        return False

    now_iso = _utc_now_iso()
    message = {
        "role": role,
        "content": content,
        "timestamp": now_iso,
    }

    chat_sessions_col.update_one(
        {"_id": oid, identifier_field: identifier},
        {
            "$push": {"messages": message},
            "$set": {"lastActivity": now_iso},
            "$inc": {"messageCount": 1},
        },
    )
    return True


def get_ai_response(question: str, context: str = "", chat_history: list | None = None):
    """Generate AI response for doubt solving with conversation context."""
    try:
        result = get_tutor_response(
            prompt=question,
            subject=None,
            conversation_history=chat_history[-10:] if chat_history else None,
        )

        if result["success"]:
            return result["response"]
        return None

    except Exception as exc:
        logger.warning("Failed to get AI response in chatbot: %s", exc)
        return None


# ================= Route Definitions =================


@chatbot_bp.route("/api/chat/loadChat", methods=["GET"])
@require_auth
def load_chat_sessions():
    """Load all chat sessions for a user by email."""
    user_email = request.args.get("user_email") or request.args.get("userEmail")
    user_id = request.args.get("userId") or request.args.get("user_id")

    identifier = user_email if user_email else user_id
    identifier_field = "userEmail" if user_email else "userId"

    if not identifier:
        return jsonify({"error": "userEmail or userId is required"}), 400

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

    try:
        sessions = list(
            chat_sessions_col.find({identifier_field: identifier}).sort(
                "lastActivity", -1
            )
        )
        for session in sessions:
            fix_id(session)

        current_session_id = sessions[0]["id"] if sessions else None
        session_counter = len(sessions) + 1

        return jsonify(
            {
                "success": True,
                "sessions": sessions,
                "currentSessionId": current_session_id,
                "sessionCounter": session_counter,
            }
        )
    except Exception as exc:
        logger.error("Failed to load chat sessions: %s", exc)
        return jsonify({"error": "Failed to load chat sessions"}), 500


@chatbot_bp.route("/api/chat/saveChat", methods=["PUT"])
@require_auth
def save_chat_sessions():
    """Save multiple chat sessions for a user."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    user_email = data.get("user_email") or data.get("userEmail")
    user_id = data.get("userId") or data.get("user_id")
    sessions = data.get("sessions", [])

    if not isinstance(sessions, list):
        return jsonify({"error": "sessions must be a list"}), 400

    identifier = user_email if user_email else user_id
    identifier_field = "userEmail" if user_email else "userId"

    if not identifier:
        return jsonify({"error": "userEmail or userId is required"}), 400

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

    try:
        for session in sessions:
            if isinstance(session, dict):
                session_id = session.get("id") or None
                oid = safe_object_id(session_id) or ObjectId()
                session["_id"] = oid
                session[identifier_field] = identifier
                if user_email:
                    session["userEmail"] = user_email
                if user_id:
                    session["userId"] = user_id
                chat_sessions_col.replace_one({"_id": oid}, session, upsert=True)

        return jsonify({"success": True})

    except Exception as exc:
        logger.error("Failed to save chat sessions: %s", exc)
        return jsonify({"error": "Failed to save chat sessions"}), 500


@chatbot_bp.route("/api/chat/createChat", methods=["POST"])
@require_auth
def create_chat_session():
    """Create a new chat session."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    raw_name = data.get("sessionName", "New Chat Session")
    session_name = str(raw_name).strip() if raw_name else "New Chat Session"
    user_email = data.get("user_email") or data.get("userEmail")
    user_id = data.get("userId") or data.get("user_id")

    identifier = user_email if user_email else user_id

    if not identifier:
        return jsonify({"error": "userEmail or userId is required"}), 400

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

    try:
        now_iso = _utc_now_iso()
        session = {
            "name": session_name,
            "messages": [],
            "createdAt": now_iso,
            "lastActivity": now_iso,
            "messageCount": 0,
        }

        if user_email:
            session["userEmail"] = user_email
        if user_id:
            session["userId"] = user_id

        result = chat_sessions_col.insert_one(session)
        session["id"] = str(result.inserted_id)
        session["_id"] = result.inserted_id

        return jsonify({"success": True, "session": fix_id(session)})
    except Exception as exc:
        logger.error("Failed to create chat session: %s", exc)
        return jsonify({"error": "Failed to create chat session"}), 500


@chatbot_bp.route("/api/chat/updateMessages/<session_id>/messages", methods=["PUT"])
@require_auth
def update_session_messages(session_id):
    """Update messages in a specific chat session."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    messages = data.get("messages", [])
    if not isinstance(messages, list):
        return jsonify({"error": "messages must be a list"}), 400

    user_email = data.get("user_email") or data.get("userEmail")
    user_id = data.get("userId") or data.get("user_id")

    identifier = user_email if user_email else user_id
    identifier_field = "userEmail" if user_email else "userId"

    if not identifier:
        return jsonify({"error": "userEmail or userId is required"}), 400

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

    oid = safe_object_id(session_id)
    if not oid:
        return jsonify({"error": "Invalid session ID format"}), 400

    try:
        result = chat_sessions_col.update_one(
            {"_id": oid, identifier_field: identifier},
            {
                "$set": {
                    "messages": messages,
                    "lastActivity": _utc_now_iso(),
                    "messageCount": len(messages),
                }
            },
        )

        return jsonify({"success": result.modified_count > 0})
    except Exception as exc:
        logger.error("Failed to update session messages: %s", exc)
        return jsonify({"error": "Failed to update session messages"}), 500


@chatbot_bp.route("/api/chat/deleteChat/<session_id>", methods=["DELETE"])
@require_auth
def delete_chat_session(session_id):
    """Delete a chat session."""
    user_email = request.args.get("user_email") or request.args.get("userEmail")
    user_id = request.args.get("userId") or request.args.get("user_id")

    identifier = user_email if user_email else user_id
    identifier_field = "userEmail" if user_email else "userId"

    if not identifier:
        return jsonify({"error": "userEmail or userId is required"}), 400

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

    oid = safe_object_id(session_id)
    if not oid:
        return jsonify({"error": "Invalid session ID format"}), 400

    try:
        chat_sessions_col.delete_one({"_id": oid, identifier_field: identifier})

        sessions = list(
            chat_sessions_col.find({identifier_field: identifier}).sort(
                "lastActivity", -1
            )
        )
        for session in sessions:
            fix_id(session)

        return jsonify({"success": True, "remainingSessions": sessions})
    except Exception as exc:
        logger.error("Failed to delete chat session: %s", exc)
        return jsonify({"error": "Failed to delete chat session"}), 500


@chatbot_bp.route("/api/chat/updateActivity/<session_id>/activity", methods=["PATCH"])
@require_auth
def update_session_activity(session_id):
    """Update the last activity timestamp for a session."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    user_email = data.get("user_email") or data.get("userEmail")
    user_id = data.get("userId") or data.get("user_id")

    identifier = user_email if user_email else user_id
    identifier_field = "userEmail" if user_email else "userId"

    if not identifier:
        return jsonify({"error": "userEmail or userId is required"}), 400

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

    oid = safe_object_id(session_id)
    if not oid:
        return jsonify({"error": "Invalid session ID format"}), 400

    try:
        result = chat_sessions_col.update_one(
            {"_id": oid, identifier_field: identifier},
            {"$set": {"lastActivity": _utc_now_iso()}},
        )

        return jsonify({"success": result.modified_count > 0})
    except Exception as exc:
        logger.error("Failed to update session activity: %s", exc)
        return jsonify({"error": "Failed to update session activity"}), 500


@chatbot_bp.route("/api/chat/message", methods=["POST"])
@require_auth
def send_message():
    """Send a message and get AI response with full conversation context."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    raw_input = data.get("input")
    user_message = raw_input.strip() if isinstance(raw_input, str) else ""
    user_email = data.get("userEmail") or data.get("user_email")
    user_id = data.get("userId") or data.get("user_id")
    chat_history = data.get("chatHistory", [])
    if not isinstance(chat_history, list):
        chat_history = []
    session_id = data.get("sessionId") or data.get("session_id")

    identifier = user_email if user_email else user_id

    if not user_message or not identifier:
        return jsonify({"error": "Message and userEmail/userId are required"}), 400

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

    try:
        formatted_history = []
        recent_history = chat_history[-10:] if len(chat_history) > 10 else chat_history
        now_iso = _utc_now_iso()

        for msg in recent_history:
            if isinstance(msg, dict) and msg.get("role") in {"user", "assistant"}:
                formatted_history.append(
                    {
                        "role": msg["role"],
                        "content": str(msg.get("content", "")),
                        "timestamp": msg.get("timestamp", now_iso),
                    }
                )

        ai_response = get_ai_response(
            user_message, context="", chat_history=formatted_history
        )

        if not ai_response:
            raise RuntimeError("AI response generation failed - no fallbacks available")

        if session_id:
            try:
                reply_ts = _utc_now_iso()
                updated_history = chat_history + [
                    {"role": "user", "content": user_message, "timestamp": reply_ts},
                    {
                        "role": "assistant",
                        "content": ai_response,
                        "timestamp": reply_ts,
                    },
                ]

                oid = safe_object_id(session_id)
                if oid:
                    update_query = {"_id": oid}
                    if user_email:
                        update_query["userEmail"] = user_email
                    elif user_id:
                        update_query["userId"] = user_id

                    chat_sessions_col.update_one(
                        update_query,
                        {
                            "$set": {
                                "messages": updated_history,
                                "lastActivity": reply_ts,
                            },
                            "$inc": {"messageCount": 2},
                        },
                    )
            except Exception as exc:
                logger.error("Failed to update chat session with new messages: %s", exc)
                return (
                    jsonify(
                        {"error": "Failed to update chat session with new messages"}
                    ),
                    500,
                )

        return jsonify(
            {
                "success": True,
                "message": ai_response,
                "timestamp": _utc_now_iso(),
                "context_messages_used": len(formatted_history),
            }
        )

    except Exception as exc:
        logger.error("Error in send_message: %s", exc)
        return jsonify({"error": f"Internal server error: {exc!s}"}), 500


@chatbot_bp.route("/api/chat/ask", methods=["POST"])
@require_auth
def ask_question():
    """Legacy endpoint - redirects to message AI pipeline."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    raw_question = data.get("question", "")
    question = raw_question.strip() if isinstance(raw_question, str) else ""
    if not question:
        return jsonify({"error": "Question is required"}), 400

    context = data.get("context", "")
    chat_history = []
    if isinstance(context, str) and context:
        for line in context.split("\n"):
            if line.startswith("Student:"):
                chat_history.append(
                    {"role": "user", "content": line.replace("Student:", "").strip()}
                )
            elif line.startswith("Tutor:"):
                chat_history.append(
                    {"role": "assistant", "content": line.replace("Tutor:", "").strip()}
                )

    try:
        ai_response = get_ai_response(question, context, chat_history)

        if not ai_response:
            return (
                jsonify({"error": "Failed to generate AI response. Please try again."}),
                503,
            )

        return jsonify(
            {
                "response": ai_response,
                "sources": ["AI-powered explanation", "Educational best practices"],
                "timestamp": _utc_now_iso(),
                "question": question,
            }
        )

    except Exception as exc:
        logger.error("Error in ask_question: %s", exc)
        return jsonify({"error": f"Internal server error: {exc!s}"}), 500
