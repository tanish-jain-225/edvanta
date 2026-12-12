"""Conversational voice-aware AI tutor API endpoints."""

import logging
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request

from app.middleware.auth import require_auth, verify_user_ownership
from app.utils.ai_utils import (
    _get_fallback_response,
    _optimize_for_voice,
    clear_chat_history,
    end_active_session,
    get_active_session,
    get_chat_history,
    get_tutor_response,
    initialize_ai,
    save_active_session,
    save_chat_message,
)

logger = logging.getLogger(__name__)

tutor_bp = Blueprint("tutor", __name__)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@tutor_bp.route("/api/tutor/ask", methods=["POST"])
@require_auth
def tutor_ask():
    """Receive a tutoring question/prompt and return guidance optimized for voice or text."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    raw_prompt = data.get("prompt", "")
    prompt = raw_prompt.strip() if isinstance(raw_prompt, str) else ""
    mode = data.get("mode", "tutor")
    subject = data.get("subject", "general")
    is_voice_input = data.get("isVoiceInput", True)
    user_email = data.get("userEmail") or data.get("user_email")
    session_id = data.get("sessionId") or data.get("session_id")
    conversation_history = data.get("conversationHistory") or data.get(
        "conversation_history", []
    )
    if not isinstance(conversation_history, list):
        conversation_history = []

    if not prompt:
        return jsonify({"error": "Prompt is required"}), 400

    if not user_email:
        return (
            jsonify({"error": "User email is required for conversation tracking"}),
            400,
        )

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
        ai_result = get_tutor_response(
            prompt, subject, conversation_history=conversation_history
        )

        if not ai_result.get("success"):
            raise RuntimeError(
                f"AI tutor response failed: {ai_result.get('error', 'Unknown error')}"
            )

        response = ai_result["response"]
        if is_voice_input:
            response = _optimize_for_voice(response)

        try:
            save_chat_message(
                user_email=user_email,
                message=prompt,
                response=response,
                conversation_id=session_id,
            )
        except Exception as save_error:
            logger.warning("Failed to save tutor chat message: %s", save_error)

        return jsonify(
            {
                "success": True,
                "response": response,
                "mode": mode,
                "subject": subject,
                "isVoiceInput": is_voice_input,
                "timestamp": _utc_now_iso(),
            }
        )

    except Exception as exc:
        logger.warning("Tutor ask fallback triggered: %s", exc)
        fallback_response = _get_fallback_response(prompt, {"subject": subject})
        return (
            jsonify(
                {
                    "success": False,
                    "error": str(exc),
                    "response": fallback_response,
                    "mode": mode,
                    "subject": subject,
                    "isVoiceInput": is_voice_input,
                    "timestamp": _utc_now_iso(),
                }
            ),
            200,
        )


@tutor_bp.route("/api/tutor/session/start", methods=["POST"])
@require_auth
def start_session():
    """Start a new tutoring session with voice-aware initialization."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    mode = data.get("mode", "tutor")
    raw_subject = data.get("subject", "general")
    subject = raw_subject.strip() if isinstance(raw_subject, str) else ""
    user_email = data.get("userEmail") or data.get("user_email")
    is_voice_input = data.get("isVoiceInput", True)

    if not user_email:
        return jsonify({"error": "User email is required"}), 400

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

    if not subject:
        return jsonify({"error": "Subject is required"}), 400

    try:
        active_session = get_active_session(user_email)
        if active_session:
            return jsonify(
                {
                    "success": True,
                    "session_id": active_session["session_id"],
                    "mode": active_session["mode"],
                    "subject": active_session["subject"],
                    "message": (
                        f"Welcome back to your {active_session['mode']} session "
                        f"about {active_session['subject']}"
                    ),
                    "timestamp": _utc_now_iso(),
                    "is_resumed": True,
                }
            )

        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        session_id = f"tutor_{mode}_{subject.replace(' ', '_')}_{timestamp}"

        welcome_prompt = (
            f"Generate a welcoming message for a {mode} session about {subject}"
        )
        welcome_result = get_tutor_response(welcome_prompt, subject)
        welcome_message = welcome_result.get(
            "response", f"Welcome to your {mode} session about {subject}!"
        )

        if is_voice_input:
            welcome_message = _optimize_for_voice(welcome_message)

        session_data = {
            "session_id": session_id,
            "mode": mode,
            "subject": subject,
            "started_at": datetime.now(timezone.utc),
        }
        save_active_session(user_email, session_data)

        return jsonify(
            {
                "success": True,
                "session_id": session_id,
                "mode": mode,
                "subject": subject,
                "message": welcome_message,
                "user_email": user_email,
                "isVoiceInput": is_voice_input,
                "timestamp": _utc_now_iso(),
                "is_resumed": False,
            }
        )

    except Exception as exc:
        logger.error("Failed to start tutor session: %s", exc)
        return (
            jsonify(
                {
                    "success": False,
                    "error": str(exc),
                    "message": (
                        f"There was an issue starting your {mode} session about {subject}. "
                        "Please try again."
                    ),
                    "timestamp": _utc_now_iso(),
                }
            ),
            500,
        )


@tutor_bp.route("/api/tutor/session/end", methods=["POST"])
@require_auth
def end_session():
    """End a tutoring session with proper cleanup."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    session_id = data.get("session_id") or data.get("sessionId")
    user_email = data.get("userEmail") or data.get("user_email")

    if not session_id:
        return jsonify({"error": "Session ID is required"}), 400

    if not user_email:
        return (
            jsonify({"error": "User email is required for conversation tracking"}),
            400,
        )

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
        end_active_session(user_email)
        return jsonify(
            {
                "success": True,
                "session_id": session_id,
                "timestamp": _utc_now_iso(),
            }
        )

    except Exception as exc:
        logger.warning("Error ending tutor session: %s", exc)
        return (
            jsonify(
                {
                    "success": False,
                    "error": str(exc),
                    "timestamp": _utc_now_iso(),
                }
            ),
            200,
        )


@tutor_bp.route("/api/tutor/voice/toggle", methods=["POST"])
@require_auth
def toggle_voice():
    """Toggle voice output on/off with immediate feedback."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    enabled = bool(data.get("enabled", False))
    session_id = data.get("session_id") or data.get("sessionId")
    user_email = data.get("userEmail") or data.get("user_email")

    if not session_id:
        return jsonify({"error": "Session ID is required"}), 400

    if not user_email:
        return (
            jsonify({"error": "User email is required for conversation tracking"}),
            400,
        )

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

    status_msg = "Voice output enabled" if enabled else "Voice output disabled"
    return jsonify(
        {
            "success": True,
            "voice_enabled": enabled,
            "message": status_msg,
            "session_id": session_id,
            "timestamp": _utc_now_iso(),
        }
    )


@tutor_bp.route("/api/tutor/session/active", methods=["GET"])
@require_auth
def check_active_session():
    """Check if a user has an active tutoring session."""
    user_email = request.args.get("userEmail") or request.args.get("user_email")

    if not user_email:
        return jsonify({"error": "User email is required"}), 400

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
        active_session = get_active_session(user_email)

        if active_session:
            if "_id" in active_session:
                active_session["_id"] = str(active_session["_id"])

            return jsonify(
                {
                    "success": True,
                    "has_active_session": True,
                    "session_data": active_session,
                    "timestamp": _utc_now_iso(),
                }
            )

        return jsonify(
            {
                "success": True,
                "has_active_session": False,
                "timestamp": _utc_now_iso(),
            }
        )

    except Exception as exc:
        logger.error("Error checking active session: %s", exc)
        return (
            jsonify(
                {
                    "success": False,
                    "error": str(exc),
                    "has_active_session": False,
                    "timestamp": _utc_now_iso(),
                }
            ),
            500,
        )


@tutor_bp.route("/api/tutor/chat/history", methods=["GET"])
@require_auth
def get_chat_history_endpoint():
    """Get chat history for a user with pagination and filtering."""
    user_email = request.args.get("userEmail") or request.args.get("user_email")
    session_id = request.args.get("sessionId") or request.args.get("session_id")

    try:
        limit = min(max(int(request.args.get("limit", 50)), 1), 200)
        offset = max(int(request.args.get("offset", 0)), 0)
    except ValueError:
        limit = 50
        offset = 0

    if not user_email:
        return jsonify({"error": "User email is required"}), 400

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
        messages = get_chat_history(user_email, limit + offset, session_id)
        total_messages = len(messages)
        sliced_messages = (
            messages[offset : offset + limit] if offset < total_messages else []
        )

        return jsonify(
            {
                "success": True,
                "messages": sliced_messages,
                "count": len(sliced_messages),
                "total": total_messages,
                "session_id": session_id,
                "timestamp": _utc_now_iso(),
            }
        )

    except Exception as exc:
        logger.error("Error getting tutor chat history: %s", exc)
        return (
            jsonify(
                {
                    "success": False,
                    "error": str(exc),
                    "messages": [],
                    "count": 0,
                    "timestamp": _utc_now_iso(),
                }
            ),
            500,
        )


@tutor_bp.route("/api/tutor/chat/clear", methods=["POST"])
@require_auth
def clear_chat_history_endpoint():
    """Clear chat history for a user with confirmation."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    user_email = data.get("userEmail") or data.get("user_email")
    confirm = data.get("confirm", False)
    session_id = data.get("sessionId") or data.get("session_id")

    if not user_email:
        return jsonify({"error": "User email is required"}), 400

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

    if not confirm:
        return jsonify({"error": "Confirmation is required to clear chat history"}), 400

    try:
        success = clear_chat_history(user_email, session_id)

        if success:
            session_msg = (
                f"for session {session_id}" if session_id else "for all sessions"
            )
            return jsonify(
                {
                    "success": True,
                    "message": f"Chat history cleared successfully {session_msg}",
                    "session_id": session_id,
                    "timestamp": _utc_now_iso(),
                }
            )
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Failed to clear chat history. No records found or database error.",
                    "timestamp": _utc_now_iso(),
                }
            ),
            404,
        )

    except Exception as exc:
        logger.error("Error clearing tutor chat history: %s", exc)
        return (
            jsonify(
                {
                    "success": False,
                    "error": str(exc),
                    "message": "An error occurred while clearing chat history",
                    "timestamp": _utc_now_iso(),
                }
            ),
            500,
        )


@tutor_bp.route("/api/tutor/voice/connection", methods=["GET"])
def check_voice_connection():
    """Check if voice services are available and working."""
    try:
        if initialize_ai():
            return jsonify(
                {
                    "success": True,
                    "status": "Voice services are working properly",
                    "timestamp": _utc_now_iso(),
                }
            )
        return (
            jsonify(
                {
                    "success": False,
                    "status": "Voice services are unavailable (AI initialization failed)",
                    "timestamp": _utc_now_iso(),
                }
            ),
            503,
        )
    except Exception as exc:
        return (
            jsonify(
                {
                    "success": False,
                    "status": f"Error connecting to voice services: {exc!s}",
                    "timestamp": _utc_now_iso(),
                }
            ),
            500,
        )


@tutor_bp.route("/api/tutor/voice/optimize", methods=["POST"])
@require_auth
def optimize_for_voice_output():
    """Optimize existing text for voice output."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "No JSON data provided"}), 400

    raw_text = data.get("text", "")
    text = raw_text.strip() if isinstance(raw_text, str) else ""
    user_email = data.get("userEmail") or data.get("user_email")

    if not text:
        return jsonify({"error": "Text is required"}), 400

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
        optimized_text = _optimize_for_voice(text)

        if user_email:
            save_chat_message(
                user_email,
                "Optimized text for voice output",
                optimized_text,
            )

        return jsonify(
            {
                "success": True,
                "original_text": text,
                "optimized_text": optimized_text,
                "timestamp": _utc_now_iso(),
            }
        )

    except Exception as exc:
        logger.warning("Voice text optimization fallback: %s", exc)
        return (
            jsonify(
                {
                    "success": False,
                    "error": str(exc),
                    "original_text": text,
                    "optimized_text": text,
                    "timestamp": _utc_now_iso(),
                }
            ),
            200,
        )


@tutor_bp.route("/api/tutor/health", methods=["GET"])
def health_check():
    """Health check endpoint for the tutor service."""
    try:
        ai_status = "connected" if initialize_ai() else "error"
        return jsonify(
            {
                "status": "healthy",
                "ai_service": ai_status,
                "timestamp": _utc_now_iso(),
            }
        )
    except Exception as exc:
        return (
            jsonify(
                {
                    "status": "unhealthy",
                    "error": str(exc),
                    "timestamp": _utc_now_iso(),
                }
            ),
            500,
        )
