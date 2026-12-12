"""Quiz generation & scoring endpoints.

Responsible for generating quizzes from topic content and managing quiz data.
"""

import logging
import uuid
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request

from app.middleware.auth import require_auth, verify_user_ownership
from app.utils.mongo_utils import connect_to_mongodb

from ..config import Config
from ..utils.quizzes_utils import create_quiz

logger = logging.getLogger(__name__)

quizzes_bp = Blueprint("quizzes", __name__)

client = None
db = None
quizzes_collection = None
quiz_history_collection = None


def get_collections():
    """Retrieve collections dynamically with reconnection support."""
    global client, db, quizzes_collection, quiz_history_collection
    if db is None or quizzes_collection is None or quiz_history_collection is None:
        try:
            client, db, collection_name = connect_to_mongodb("MONGODB_QUIZ_COLLECTION")
            if db is not None and collection_name:
                quizzes_collection = db[collection_name]
                quiz_history_collection = db[Config.MONGODB_QUIZ_HISTORY_COLLECTION]
        except Exception as exc:
            logger.warning("Quiz MongoDB connection failed: %s", exc)
    return db, quizzes_collection, quiz_history_collection


get_collections()


def _get_authenticated_email() -> str | None:
    if hasattr(request, "user") and isinstance(request.user, dict):
        return request.user.get("email")
    return None


@quizzes_bp.route("/api/quizzes/generate", methods=["POST"])
@require_auth
def generate_quiz():
    """Generate a quiz from provided topic text or summary.

    Expected JSON: {"topic": "...", "difficulty": "easy|medium|hard", "numberOfQuestions": 5-20}
    """
    try:
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({"error": "No JSON data provided"}), 400

        raw_topic = data.get("topic", "")
        topic = raw_topic.strip() if isinstance(raw_topic, str) else ""
        raw_difficulty = data.get("difficulty", "medium")
        difficulty = (
            raw_difficulty.lower() if isinstance(raw_difficulty, str) else "medium"
        )
        num_questions = data.get("numberOfQuestions", 10)

        if not topic:
            return jsonify({"error": "Topic is required"}), 400

        if difficulty not in ["easy", "medium", "hard"]:
            return jsonify({"error": "Difficulty must be easy, medium, or hard"}), 400

        if (
            isinstance(num_questions, bool)
            or not isinstance(num_questions, int)
            or num_questions < 5
            or num_questions > 20
        ):
            return (
                jsonify({"error": "Number of questions must be between 5 and 20"}),
                400,
            )

        quiz_data = create_quiz(topic, difficulty, num_questions)
        if not quiz_data:
            return jsonify({"error": "Failed to generate quiz"}), 500

        return jsonify(quiz_data)

    except Exception as exc:
        logger.error("Quiz generation error: %s", exc)
        return jsonify({"error": f"Internal server error: {exc!s}"}), 500


@quizzes_bp.route("/api/tools/quizzes", methods=["GET", "POST"])
@require_auth
def manage_quizzes():
    """Handle quiz management (fetch saved quizzes or save a new quiz)."""
    if request.method == "GET":
        try:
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

            _, q_col, _ = get_collections()
            if q_col is None:
                return jsonify([])

            quizzes_cursor = q_col.find({"created_by": user_email})
            formatted_quizzes = []

            for quiz in quizzes_cursor:
                quiz["_id"] = str(quiz["_id"])
                questions = quiz.get("questions", [])
                difficulty_val = str(quiz.get("difficulty", "medium"))
                topic_val = quiz.get("topic", "Untitled Quiz")
                formatted_quizzes.append(
                    {
                        "id": quiz["id"],
                        "title": topic_val,
                        "category": "AI Generated",
                        "questions": len(questions),
                        "difficulty": difficulty_val.title(),
                        "duration": f"{len(questions) * 1.5:.0f} min",
                        "description": f"Quiz about {topic_val} - {difficulty_val} level",
                        "completed": False,
                        "score": None,
                        "quiz_data": quiz,
                        "created_by": quiz.get("created_by", "anonymous@example.com"),
                    }
                )

            return jsonify(formatted_quizzes)

        except Exception as exc:
            logger.error("Failed to fetch user quizzes: %s", exc)
            return jsonify([])

    if request.method == "POST":
        try:
            quiz_data = request.get_json(silent=True)

            if not quiz_data or not isinstance(quiz_data, dict):
                return jsonify({"error": "Invalid quiz data"}), 400

            auth_email = _get_authenticated_email()
            user_email = (
                quiz_data.get("user_email") or auth_email or "anonymous@example.com"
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

            quiz_uuid = str(uuid.uuid4())
            questions = quiz_data.get("questions", [])
            if not isinstance(questions, list):
                return jsonify({"error": "questions must be a list"}), 400

            quiz_entry = {
                "id": quiz_uuid,
                "topic": quiz_data.get("topic", "Untitled Quiz"),
                "difficulty": quiz_data.get("difficulty", "medium"),
                "questions": questions,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "created_by": user_email,
                "num_questions": len(questions),
            }

            _, q_col, _ = get_collections()
            if q_col is None:
                return jsonify({"error": "Database not available"}), 503

            result = q_col.insert_one(quiz_entry)

            return jsonify(
                {
                    "message": "Quiz saved successfully",
                    "quiz_id": quiz_entry["id"],
                    "mongo_id": str(result.inserted_id),
                }
            )

        except Exception as exc:
            logger.error("Failed to save quiz: %s", exc)
            return jsonify({"error": f"Failed to save quiz: {exc!s}"}), 500


@quizzes_bp.route("/api/tools/quizzes/<quiz_id>", methods=["DELETE"])
@require_auth
def delete_quiz(quiz_id):
    """Delete a quiz by UUID with ownership enforcement."""
    try:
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

        _, q_col, _ = get_collections()
        if q_col is None:
            return jsonify({"error": "Database not available"}), 503

        delete_query = {"id": quiz_id}
        if user_email:
            delete_query["created_by"] = user_email

        result = q_col.delete_one(delete_query)

        if result.deleted_count == 0:
            return jsonify({"error": "Quiz not found"}), 404

        return jsonify(
            {
                "message": "Quiz deleted successfully",
                "deleted_quiz_id": quiz_id,
            }
        )

    except Exception as exc:
        logger.error("Failed to delete quiz: %s", exc)
        return jsonify({"error": f"Failed to delete quiz: {exc!s}"}), 500


@quizzes_bp.route("/api/quizzes/submit", methods=["POST"])
@require_auth
def submit_quiz():
    """Evaluate submitted answers and return score & feedback."""
    try:
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({"error": "No JSON data provided"}), 400

        quiz_id = data.get("quiz_id")
        if not quiz_id:
            return jsonify({"error": "quiz_id is required"}), 400

        answers = data.get("answers", [])
        if not isinstance(answers, list):
            return jsonify({"error": "answers must be a list"}), 400

        _, q_col, _ = get_collections()
        if q_col is None:
            return jsonify({"error": "Database not available"}), 503

        quiz = q_col.find_one({"id": quiz_id})

        if not quiz:
            return jsonify({"error": "Quiz not found"}), 404

        questions = quiz.get("questions", [])
        total_questions = len(questions)
        correct_count = 0
        feedback = []

        answer_lookup = {
            ans.get("id"): ans.get("answer")
            for ans in answers
            if isinstance(ans, dict) and "id" in ans
        }

        for question in questions:
            question_id = question.get("id")
            user_answer = answer_lookup.get(question_id)
            correct_answer = question.get("correctAnswer")
            is_correct = user_answer is not None and user_answer == correct_answer

            if is_correct:
                correct_count += 1

            feedback.append(
                {
                    "question_id": question_id,
                    "question": question.get("question", ""),
                    "user_answer": user_answer,
                    "correct_answer": correct_answer,
                    "is_correct": is_correct,
                    "options": question.get("options", []),
                }
            )

        score_percentage = (
            round((correct_count / total_questions) * 100) if total_questions > 0 else 0
        )

        return jsonify(
            {
                "score": correct_count,
                "total": total_questions,
                "percentage": score_percentage,
                "feedback": feedback,
            }
        )

    except Exception as exc:
        logger.error("Quiz submission error: %s", exc)
        return jsonify({"error": f"Internal server error: {exc!s}"}), 500


@quizzes_bp.route("/api/quiz-history", methods=["GET", "POST", "DELETE"])
@require_auth
def quiz_history_endpoint():
    """Handle quiz history operations."""
    if request.method == "GET":
        try:
            user_email = (
                request.args.get("user_email")
                or request.args.get("userEmail")
                or request.args.get("userId")
                or request.args.get("user_id")
            )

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

            _, _, qh_col = get_collections()
            if qh_col is None:
                return jsonify([])

            history_cursor = qh_col.find({"user_email": user_email}).sort(
                "completedAt", -1
            )
            history_list = []

            for entry in history_cursor:
                entry["_id"] = str(entry["_id"])
                history_list.append(entry)

            return jsonify(history_list)

        except Exception as exc:
            logger.error("Failed to fetch quiz history: %s", exc)
            return jsonify([])

    if request.method == "POST":
        try:
            data = request.get_json(silent=True)
            if not isinstance(data, dict):
                return jsonify({"error": "No JSON data provided"}), 400

            auth_email = _get_authenticated_email()
            user_email = (
                data.get("user_email")
                or data.get("userEmail")
                or data.get("userId")
                or data.get("user_id")
                or auth_email
                or "anonymous@example.com"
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

            history_uuid = str(uuid.uuid4())

            history_entry = {
                "id": history_uuid,
                "quizId": data.get("quizId", ""),
                "quizTitle": data.get("quizTitle", "Unknown Quiz"),
                "topic": data.get("topic", "Unknown Topic"),
                "difficulty": data.get("difficulty", "medium"),
                "totalQuestions": data.get("totalQuestions", 0),
                "correctAnswers": data.get("correctAnswers", 0),
                "percentage": data.get("percentage", 0),
                "completedAt": data.get(
                    "completedAt", datetime.now(timezone.utc).isoformat()
                ),
                "timeTaken": data.get("timeTaken", "Not tracked"),
                "user_email": user_email,
                "user_uid": data.get("userUid") or data.get("user_uid"),
            }

            _, _, qh_col = get_collections()
            if qh_col is None:
                return jsonify({"error": "Database not available"}), 503

            result = qh_col.insert_one(history_entry)

            return (
                jsonify(
                    {
                        "message": "Quiz history logged successfully",
                        "id": history_entry["id"],
                        "mongo_id": str(result.inserted_id),
                    }
                ),
                201,
            )

        except Exception as exc:
            logger.error("Failed to log quiz history: %s", exc)
            return jsonify({"error": f"Failed to log quiz history: {exc!s}"}), 500

    if request.method == "DELETE":
        try:
            user_email = (
                request.args.get("user_email")
                or request.args.get("userEmail")
                or request.args.get("userId")
                or request.args.get("user_id")
            )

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

            _, _, qh_col = get_collections()
            if qh_col is None:
                return jsonify({"error": "Database not available"}), 503

            result = qh_col.delete_many({"user_email": user_email})

            return (
                jsonify(
                    {
                        "message": f"Quiz history cleared successfully for user {user_email}",
                        "deleted_count": result.deleted_count,
                    }
                ),
                200,
            )

        except Exception as exc:
            logger.error("Failed to clear quiz history: %s", exc)
            return jsonify({"error": f"Failed to clear quiz history: {exc!s}"}), 500
