from unittest.mock import MagicMock, patch

import pytest

from app import create_app


@pytest.fixture
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client


@patch("app.routes.roadmap.generate_roadmap_content")
def test_generate_roadmap_success(mock_ai, client):
    """Test generating a roadmap using AI and storing it in memory fallback."""
    mock_ai.return_value = {
        "success": True,
        "roadmap": {
            "nodes": [
                {
                    "id": "1",
                    "title": "Learn Git",
                    "description": "Version control basic",
                    "recommended_weeks": 1,
                }
            ],
            "edges": [],
        },
    }

    payload = {
        "goal": "Learn Git",
        "background": "Absolute beginner",
        "duration_weeks": 1,
        "user_email": "test@example.com",
    }

    # Temporarily force db connection to None to test the in-memory fallback
    with (
        patch("app.routes.roadmap.db", None),
        patch("app.routes.roadmap.connect_to_mongodb", return_value=(None, None, None)),
    ):
        response = client.post("/api/roadmap/generate", json=payload)

        assert response.status_code == 200
        data = response.get_json()
        assert data["success"] is True
        assert data["roadmap"]["title"] == "Learn Git"
        assert len(data["roadmap"]["data"]["nodes"]) == 1
        mock_ai.assert_called_once_with("Learn Git", "Absolute beginner", 1)


def test_generate_roadmap_missing_payload(client):
    """Test generating a roadmap fails with missing parameters."""
    payload = {"goal": "Learn Git", "background": "Beginner"}  # Missing email
    response = client.post("/api/roadmap/generate", json=payload)
    assert response.status_code == 400
    assert "Missing user email" in response.get_json()["error"]


@patch("app.routes.roadmap.connect_to_mongodb", return_value=(None, None, None))
@patch("app.routes.roadmap.db", None)
def test_get_user_roadmaps_fallback(mock_connect, client):
    """Test getting roadmaps for a user using in-memory store."""
    from app.routes.roadmap import _in_memory_roadmaps

    _in_memory_roadmaps.clear()

    # Pre-populate dummy roadmap
    _in_memory_roadmaps["mock-id-123"] = {
        "id": "mock-id-123",
        "user_email": "test@example.com",
        "title": "Machine Learning",
        "description": "Python dev",
        "duration_weeks": 8,
        "data": {"nodes": []},
    }

    response = client.get("/api/roadmap/user?user_email=test@example.com")

    assert response.status_code == 200
    data = response.get_json()
    assert len(data) == 1
    assert data[0]["title"] == "Machine Learning"


@patch("app.routes.roadmap.connect_to_mongodb", return_value=(None, None, None))
@patch("app.routes.roadmap.db", None)
def test_delete_roadmap_success(mock_connect, client):
    """Test successfully deleting a roadmap from in-memory fallback."""
    from app.routes.roadmap import _in_memory_roadmaps

    _in_memory_roadmaps["mock-id-123"] = {
        "id": "mock-id-123",
        "user_email": "test@example.com",
        "title": "Roadmap to Delete",
    }

    response = client.delete("/api/roadmap/mock-id-123?user_email=test@example.com")

    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert "deleted successfully" in data["message"]
    assert "mock-id-123" not in _in_memory_roadmaps


@patch("app.routes.roadmap.connect_to_mongodb", return_value=(None, None, None))
@patch("app.routes.roadmap.db", None)
def test_get_user_roadmaps_fallback_empty(mock_connect, client):
    """Test getting roadmaps when in-memory store is empty returns empty array cleanly."""
    from app.routes.roadmap import _in_memory_roadmaps

    _in_memory_roadmaps.clear()

    response = client.get("/api/roadmap/user?user_email=test@example.com")
    assert response.status_code == 200
    data = response.get_json()
    assert isinstance(data, list)
    assert len(data) == 0


@patch("app.routes.roadmap.connect_to_mongodb", return_value=(None, None, None))
@patch("app.routes.roadmap.db", None)
def test_get_user_roadmaps_fallback_multiple(mock_connect, client):
    """Test getting roadmaps when multiple items exist for different users."""
    from app.routes.roadmap import _in_memory_roadmaps

    _in_memory_roadmaps.clear()
    _in_memory_roadmaps["r1"] = {
        "id": "r1",
        "user_email": "other@example.com",
        "title": "Other Roadmap",
    }
    _in_memory_roadmaps["r2"] = {
        "id": "r2",
        "user_email": "test@example.com",
        "title": "Test Roadmap 1",
    }
    _in_memory_roadmaps["r3"] = {
        "id": "r3",
        "user_email": "test@example.com",
        "title": "Test Roadmap 2",
    }

    response = client.get("/api/roadmap/user?user_email=test@example.com")
    assert response.status_code == 200
    data = response.get_json()
    assert len(data) == 2
    titles = [item["title"] for item in data]
    assert "Test Roadmap 1" in titles
    assert "Test Roadmap 2" in titles
    assert "Other Roadmap" not in titles


@patch("app.routes.roadmap.connect_to_mongodb", return_value=(None, None, None))
@patch("app.routes.roadmap.db", None)
def test_update_roadmap_success(mock_connect, client):
    """Test updating a roadmap in in-memory fallback."""
    from app.routes.roadmap import _in_memory_roadmaps

    _in_memory_roadmaps.clear()
    _in_memory_roadmaps["r1"] = {
        "id": "r1",
        "user_email": "test@example.com",
        "title": "Old Title",
        "description": "Old Desc",
    }

    response = client.put(
        "/api/roadmap/r1?user_email=test@example.com",
        json={"title": "New Title", "description": "New Desc"},
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["success"] is True
    assert data["roadmap"]["title"] == "New Title"
    assert _in_memory_roadmaps["r1"]["title"] == "New Title"


@patch("app.routes.roadmap.connect_to_mongodb", return_value=(None, None, None))
@patch("app.routes.roadmap.db", None)
def test_download_roadmap_pdf_success_and_missing(mock_connect, client):
    """Test downloading a roadmap as PDF generates valid PDF bytes and 404s when missing."""
    from app.routes.roadmap import _in_memory_roadmaps

    _in_memory_roadmaps.clear()
    _in_memory_roadmaps["r-pdf"] = {
        "id": "r-pdf",
        "user_email": "test@example.com",
        "title": "Python & AI <Basics>",
        "description": "Learn Python from scratch",
        "duration_weeks": 4,
        "created_at": "2026-06-14T12:00:00Z",
        "data": {
            "nodes": [
                {
                    "id": "n1",
                    "title": "Syntax",
                    "description": "Variables & loops",
                    "recommended_weeks": 2,
                    "resources": ["Official Docs"],
                },
                {"id": "n2", "title": "Functions", "description": "Modules"},
            ],
            "edges": [{"from": "n1", "to": "n2"}],
        },
    }

    resp = client.get("/api/roadmap/download/r-pdf?user_email=test@example.com")
    assert resp.status_code == 200
    assert resp.mimetype == "application/pdf"
    assert resp.data.startswith(b"%PDF")

    resp_404 = client.get(
        "/api/roadmap/download/missing-id?user_email=test@example.com"
    )
    assert resp_404.status_code == 404


@patch("app.routes.roadmap.connect_to_mongodb")
def test_roadmap_crud_with_mongodb_mock(mock_connect, client):
    """Test GET/PUT/DELETE /api/roadmap/<id> with mocked MongoDB collection."""
    mock_col = MagicMock()
    mock_db = {"roadmaps": mock_col}
    mock_connect.return_value = (MagicMock(), mock_db, "roadmaps")

    sample = {
        "_id": "mongo-1",
        "id": "r-db-1",
        "user_email": "test@example.com",
        "title": "DB Roadmap",
        "description": "Learn SQL",
        "data": {"nodes": []},
    }
    mock_col.find_one.return_value = sample
    mock_col.update_one.return_value = MagicMock(modified_count=1)
    mock_col.delete_one.return_value = MagicMock(deleted_count=1)

    with (
        patch("app.routes.roadmap.db", mock_db),
        patch("app.routes.roadmap.collection_name", "roadmaps"),
    ):
        get_resp = client.get("/api/roadmap/r-db-1?user_email=test@example.com")
        assert get_resp.status_code == 200
        assert get_resp.get_json()["title"] == "DB Roadmap"

        put_resp = client.put(
            "/api/roadmap/r-db-1?user_email=test@example.com",
            json={"title": "Updated DB Roadmap"},
        )
        assert put_resp.status_code == 200

        del_resp = client.delete("/api/roadmap/r-db-1?user_email=test@example.com")
        assert del_resp.status_code == 200
