"""Application factory for Edvanta backend."""

import importlib
import importlib.util
import logging

from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

# Load environment variables from a .env file if present (local dev convenience)
try:  # pragma: no cover - optional dependency handling
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # pragma: no cover
    pass

from .config import Config


def setup_logging(app: Flask) -> None:
    """Configure logging based on environment.

    - Production/serverless: INFO level, concise formatting
    - Development: DEBUG level, detailed formatting with timestamps
    """
    config = Config()

    if config.DEBUG or config.ENV == "development":
        log_level = logging.DEBUG
        log_format = "[%(asctime)s] %(levelname)s in %(module)s: %(message)s"
    else:
        log_level = logging.INFO
        log_format = "%(levelname)s: %(message)s"

    logging.basicConfig(level=log_level, format=log_format, force=True)
    app.logger.setLevel(log_level)


def _detect_platform(config: Config) -> str:
    """Detect which platform the app is running on."""
    if config.IS_VERCEL:
        return "vercel"
    if config.IS_AWS_LAMBDA:
        return "aws-lambda"
    if config.IS_HEROKU:
        return "heroku"
    if config.IS_NETLIFY:
        return "netlify"
    if config.IS_GOOGLE_CLOUD:
        return "google-cloud"
    if config.IS_SERVERLESS:
        return "serverless-unknown"
    return "local"


def _parse_allowed_origins(raw_origins) -> list[str]:
    """Parse ALLOWED_ORIGINS string or iterable into a clean list of origin strings."""
    try:
        if isinstance(raw_origins, str):
            origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
            return origins or ["http://localhost:5173"]
        origins = [str(o).strip() for o in raw_origins if str(o).strip()]
        return origins or ["http://localhost:5173"]
    except (TypeError, ValueError):
        return ["http://localhost:5173"]


def create_app() -> Flask:
    """Create and configure the Flask application."""
    app = Flask(__name__)
    app.config.from_object(Config())

    setup_logging(app)

    allowed_origins = _parse_allowed_origins(
        app.config.get("ALLOWED_ORIGINS", Config.ALLOWED_ORIGINS)
    )
    CORS(
        app, resources={r"/*": {"origins": allowed_origins}}, supports_credentials=True
    )

    blueprints_to_register = [
        (
            "chatbot",
            lambda: __import__(
                "app.routes.chatbot", fromlist=["chatbot_bp"]
            ).chatbot_bp,
        ),
        (
            "quizzes",
            lambda: __import__(
                "app.routes.quizzes", fromlist=["quizzes_bp"]
            ).quizzes_bp,
        ),
        (
            "tutor",
            lambda: __import__("app.routes.tutor", fromlist=["tutor_bp"]).tutor_bp,
        ),
        (
            "roadmap",
            lambda: __import__(
                "app.routes.roadmap", fromlist=["roadmap_bp"]
            ).roadmap_bp,
        ),
        (
            "user_stats",
            lambda: __import__(
                "app.routes.user_stats", fromlist=["user_stats_bp"]
            ).user_stats_bp,
        ),
        (
            "resume",
            lambda: __import__("app.routes.resume", fromlist=["resume_bp"]).resume_bp,
        ),
        (
            "videos",
            lambda: __import__("app.routes.videos", fromlist=["videos_bp"]).videos_bp,
        ),
    ]

    registered_blueprints = []
    for name, blueprint_loader in blueprints_to_register:
        try:
            blueprint = blueprint_loader()
            app.register_blueprint(blueprint)
            registered_blueprints.append(name)
            app.logger.info(f"Successfully registered blueprint: {name}")
        except Exception as exc:
            app.logger.error(f"Failed to register blueprint '{name}': {exc!s}")

    @app.route("/", methods=["GET"])
    @app.route("/api/health", methods=["GET"])
    def health():
        """Health check endpoint with environment info."""
        from .utils.mongo_utils import is_mongodb_connected

        config = Config()
        return {
            "status": "ok",
            "service": "edvanta-backend",
            "environment": config.ENV,
            "debug": config.DEBUG,
            "is_serverless": config.IS_SERVERLESS,
            "platform": _detect_platform(config),
            "registered_blueprints": (
                list(app.blueprints.keys()) if hasattr(app, "blueprints") else []
            ),
            "total_blueprints": len(registered_blueprints),
            "mongodb_uri_configured": bool(
                config.MONGODB_URI
                and config.MONGODB_URI != "mongodb://localhost:27017/"
            ),
            "mongodb_connected": is_mongodb_connected(),
        }

    @app.route("/api/runtime-features", methods=["GET"])
    def runtime_features():
        """Report which optional libraries are available at runtime and configuration status."""
        features = {}
        try:
            config = Config()
            optional_libs = [
                "google.generativeai",
                "moviepy",
                "gtts",
                "PIL",
                "whisper",
                "pymongo",
            ]
            for lib in optional_libs:
                try:
                    features[lib] = importlib.util.find_spec(lib) is not None
                except (ImportError, ValueError):
                    features[lib] = False

            features.update(
                {
                    "gemini_api_configured": bool(config.GEMINI_API_KEY),
                    "mongodb_configured": bool(
                        config.MONGODB_URI
                        and config.MONGODB_URI != "mongodb://localhost:27017/"
                    ),
                    "environment": config.ENV,
                    "debug_mode": config.DEBUG,
                }
            )
        except Exception as exc:
            features = {"error": f"runtime check failed: {exc!s}"}

        return {"status": "ok", "features": features}

    @app.before_request
    def log_request():
        """Log incoming requests in debug mode."""
        if app.config.get("DEBUG"):
            app.logger.debug(f"{request.method} {request.path}")

    @app.after_request
    def ensure_response_headers(response):
        """Attach CORS and baseline security headers on every response."""
        origin = request.headers.get("Origin")
        allowed_list = _parse_allowed_origins(
            app.config.get("ALLOWED_ORIGINS", Config.ALLOWED_ORIGINS)
        )

        if origin and ("*" in allowed_list or origin in allowed_list):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Vary"] = "Origin"
            response.headers["Access-Control-Allow-Credentials"] = "true"
        elif "*" in allowed_list:
            response.headers["Access-Control-Allow-Origin"] = "*"

        response.headers.setdefault(
            "Access-Control-Allow-Headers", "Content-Type,Authorization"
        )
        response.headers.setdefault(
            "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS,PATCH"
        )

        # Baseline HTTP security headers
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault(
            "Referrer-Policy", "strict-origin-when-cross-origin"
        )

        return response

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(Exception)
    def handle_exception(error):
        if isinstance(error, HTTPException):
            return jsonify({"error": error.description or error.name}), error.code

        app.logger.exception("Unhandled server error: %s", error)
        if app.config.get("DEBUG"):
            return (
                jsonify(
                    {
                        "error": "Internal server error",
                        "message": str(error),
                        "type": type(error).__name__,
                    }
                ),
                500,
            )
        return (
            jsonify(
                {
                    "error": "Internal server error",
                    "message": "An unexpected error occurred. Please try again later.",
                }
            ),
            500,
        )

    @app.errorhandler(500)
    def internal_error(error):
        return jsonify({"error": "Internal server error"}), 500

    return app
