from unittest.mock import patch

import pytest

from app import create_app


@pytest.fixture
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client


@patch("app.routes.tutor.get_tutor_response")
@patch("app.routes.tutor.save_chat_message")
def test_tutor_ask_success(mock_save, mock_tutor, client):
    """Test asking tutor a question successfully."""
    mock_tutor.return_value = {
        "success": True,
        "response": "To declare a variable in Python, write variable_name = value.",
    }

    payload = {
        "prompt": "How to declare variables in Python?",
        "mode": "tutor",
        "subject": "Python",
        "isVoiceInput": False,
        "userEmail": "test@example.com",
    }

    response = client.post("/api/tutor/ask", json=payload)

    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert "To declare a variable" in data["response"]
    mock_save.assert_called_once()
    mock_tutor.assert_called_once_with(
        "How to declare variables in Python?", "Python", conversation_history=[]
    )


def test_tutor_ask_missing_params(client):
    """Test asking tutor fails with missing parameters."""
    payload = {"prompt": "Hello"}  # Missing email
    response = client.post("/api/tutor/ask", json=payload)
    assert response.status_code == 400
    assert "User email is required" in response.get_json()["error"]


@patch("app.routes.tutor.get_active_session")
@patch("app.routes.tutor.get_tutor_response")
@patch("app.routes.tutor.save_active_session")
def test_start_session_new(mock_save, mock_tutor, mock_get_active, client):
    """Test starting a brand new tutoring session."""
    mock_get_active.return_value = None  # No existing session
    mock_tutor.return_value = {"success": True, "response": "Welcome to Python class!"}

    payload = {
        "mode": "tutor",
        "subject": "Python",
        "userEmail": "test@example.com",
        "isVoiceInput": False,
    }

    response = client.post("/api/tutor/session/start", json=payload)

    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert "Welcome to Python class" in data["message"]
    assert data["is_resumed"] is False
    mock_save.assert_called_once()


@patch("app.routes.tutor.get_active_session")
def test_start_session_resumed(mock_get_active, client):
    """Test resuming an already active session."""
    mock_get_active.return_value = {
        "session_id": "active_tutor_Python_20260619",
        "mode": "tutor",
        "subject": "Python",
    }

    payload = {"mode": "tutor", "subject": "Python", "userEmail": "test@example.com"}

    response = client.post("/api/tutor/session/start", json=payload)

    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert data["is_resumed"] is True
    assert data["session_id"] == "active_tutor_Python_20260619"


@patch("app.routes.tutor.end_active_session")
def test_end_session(mock_end, client):
    """Test ending a tutoring session."""
    payload = {"session_id": "session-123", "userEmail": "test@example.com"}
    response = client.post("/api/tutor/session/end", json=payload)

    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    mock_end.assert_called_once_with("test@example.com")


def test_tutor_voice_toggle_and_health(client):
    """Test voice toggle, voice connection, voice optimize, and tutor health."""
    toggle_resp = client.post(
        "/api/tutor/voice/toggle",
        json={"enabled": True, "session_id": "s1", "userEmail": "test@example.com"},
    )
    assert toggle_resp.status_code == 200
    assert toggle_resp.get_json()["voice_enabled"] is True

    with patch("app.routes.tutor.initialize_ai", return_value=True):
        conn_resp = client.get("/api/tutor/voice/connection")
        assert conn_resp.status_code == 200
        health_resp = client.get("/api/tutor/health")
        assert health_resp.status_code == 200
        assert health_resp.get_json()["ai_service"] == "connected"

    with patch("app.routes.tutor.initialize_ai", return_value=False):
        conn_down = client.get("/api/tutor/voice/connection")
        assert conn_down.status_code == 503

    opt_resp = client.post(
        "/api/tutor/voice/optimize",
        json={"text": "Use **AI** and `API`", "userEmail": "test@example.com"},
        headers={"Authorization": "Bearer dev-token-test@example.com"},
    )
    assert opt_resp.status_code == 200
    assert "artificial intelligence" in opt_resp.get_json()["optimized_text"]

    opt_idor = client.post(
        "/api/tutor/voice/optimize",
        json={"text": "Hi", "userEmail": "victim@example.com"},
        headers={"Authorization": "Bearer dev-token-attacker@example.com"},
    )
    assert opt_idor.status_code == 403


def test_tutor_history_clear_and_active_session(client):
    """Test tutor active session check, chat history pagination, and clearing history."""
    with patch(
        "app.routes.tutor.get_active_session",
        return_value={
            "_id": "oid1",
            "session_id": "s1",
            "mode": "tutor",
            "subject": "Math",
        },
    ):
        resp = client.get("/api/tutor/session/active?userEmail=test@example.com")
        assert resp.status_code == 200
        assert resp.get_json()["has_active_session"] is True

    with patch(
        "app.routes.tutor.get_chat_history",
        return_value=[{"content": "Q1"}, {"content": "A1"}, {"content": "Q2"}],
    ):
        hist_resp = client.get(
            "/api/tutor/chat/history?userEmail=test@example.com&limit=2&offset=1"
        )
        assert hist_resp.status_code == 200
        assert hist_resp.get_json()["count"] == 2

    with patch("app.routes.tutor.clear_chat_history", return_value=True):
        clr_resp = client.post(
            "/api/tutor/chat/clear",
            json={"userEmail": "test@example.com", "confirm": True},
        )
        assert clr_resp.status_code == 200
        assert clr_resp.get_json()["success"] is True

    # Missing confirmation -> 400
    no_confirm = client.post(
        "/api/tutor/chat/clear",
        json={"userEmail": "test@example.com", "confirm": False},
    )
    assert no_confirm.status_code == 400


@patch(
    "app.routes.tutor.get_tutor_response", side_effect=RuntimeError("Quota exceeded")
)
def test_tutor_ask_graceful_fallback_without_extra_ai_call(mock_tutor, client):
    """Test tutor_ask returns graceful fallback message when AI raises."""
    resp = client.post(
        "/api/tutor/ask",
        json={
            "prompt": "Explain calculus",
            "subject": "math",
            "userEmail": "test@example.com",
        },
    )
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["success"] is False
    assert "mathematical" in data["response"]
    mock_tutor.assert_called_once()
