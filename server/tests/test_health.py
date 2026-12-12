"""Tests for application factory, health checks, security headers, and error handlers."""

from app import create_app


def test_health_endpoint_returns_ok():
    app = create_app()
    assert isinstance(app.config["DEBUG"], bool)
    assert app.config["ENV"] in ("development", "production")
    client = app.test_client()
    response = client.get("/")
    assert response.status_code == 200
    data = response.get_json()
    assert data["status"] == "ok"
    assert data["service"] == "edvanta-backend"
    assert response.headers.get("X-Content-Type-Options") == "nosniff"
    assert response.headers.get("X-Frame-Options") == "DENY"


def test_runtime_features_endpoint():
    app = create_app()
    client = app.test_client()
    response = client.get("/api/runtime-features")
    assert response.status_code == 200
    data = response.get_json()
    assert data["status"] == "ok"
    assert "features" in data


def test_not_found_and_method_not_allowed_preserve_http_status():
    """Verify HTTPException codes (404/405) are preserved rather than turned into 500."""
    app = create_app()
    client = app.test_client()

    resp_404 = client.get("/api/does-not-exist")
    assert resp_404.status_code == 404
    assert "Endpoint not found" in resp_404.get_json()["error"]

    resp_405 = client.post("/api/health")
    assert resp_405.status_code == 405


def test_cors_origin_echo_for_allowed_origin():
    """Verify CORS echoes allowed Origin header."""
    app = create_app()
    app.config["ALLOWED_ORIGINS"] = "http://localhost:5173,https://edvanta.vercel.app"
    client = app.test_client()
    response = client.get(
        "/api/health", headers={"Origin": "https://edvanta.vercel.app"}
    )
    assert response.status_code == 200
    assert (
        response.headers.get("Access-Control-Allow-Origin")
        == "https://edvanta.vercel.app"
    )
    assert response.headers.get("Access-Control-Allow-Credentials") == "true"
