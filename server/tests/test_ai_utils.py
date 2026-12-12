"""Unit tests for centralized AI utility module (app.utils.ai_utils)."""

import json
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from app.utils import ai_utils


def test_try_repair_json_closes_truncated_json():
    """Verify truncated JSON objects and arrays are closed cleanly."""
    broken = '{"score": 80, "strengths": ["Python", "Flask'
    repaired = ai_utils.try_repair_json(broken)
    parsed = json.loads(repaired)
    assert parsed["score"] == 80
    assert parsed["strengths"] == ["Python", "Flask"]
    assert ai_utils.try_repair_json("   ") == ""


def test_optimize_for_voice_replaces_markdown_and_abbreviations():
    """Verify markdown symbols are stripped and common tech abbreviations expanded."""
    raw = "Learn **AI** and `JS` using *HTML* and HTTP API URL DB"
    optimized = ai_utils._optimize_for_voice(raw)
    assert "**" not in optimized
    assert "`" not in optimized
    assert "*" not in optimized
    assert "artificial intelligence" in optimized
    assert "JavaScript" in optimized
    assert "database" in optimized
    assert "A P I" in optimized


def test_get_fallback_response_subjects():
    """Verify fallback templates exist for specialized subjects and general."""
    assert "mathematical" in ai_utils._get_fallback_response(
        "integrals", {"subject": "math"}
    )
    assert "coding" in ai_utils._get_fallback_response(
        "loops", {"subject": "programming"}
    )
    assert "science" in ai_utils._get_fallback_response("atoms", {"subject": "science"})
    assert "reliable educational" in ai_utils._get_fallback_response("anything")


def test_get_ai_model_respects_zero_temperature():
    """Verify temperature=0.0 is preserved rather than falling back to Config default."""
    with (
        patch("app.utils.ai_utils.initialize_ai", return_value=True),
        patch("app.utils.ai_utils.genai.GenerativeModel") as mock_model_cls,
    ):
        ai_utils.get_ai_model(
            temperature=0.0, max_tokens=256, response_mime_type="application/json"
        )
        _, kwargs = mock_model_cls.call_args
        assert kwargs["generation_config"]["temperature"] == 0.0
        assert kwargs["generation_config"]["max_output_tokens"] == 256
        assert kwargs["generation_config"]["response_mime_type"] == "application/json"


def test_generate_ai_response_success_and_safety_filters():
    """Verify generate_ai_response handles normal responses, context, and safety blocks."""
    mock_model = MagicMock()
    mock_candidate = SimpleNamespace(finish_reason=1)
    mock_model.generate_content.return_value = SimpleNamespace(
        text="  Great question!  ", candidates=[mock_candidate]
    )

    with patch("app.utils.ai_utils.get_ai_model", return_value=mock_model):
        res = ai_utils.generate_ai_response(
            prompt="What is gravity?",
            system_prompt="Be concise.",
            context={
                "conversation_history": [
                    {"role": "user", "content": "Hi"},
                    {"role": "assistant", "content": "Hello"},
                ],
                "subject": "physics",
            },
            ai_type="tutor",
        )
        assert res["success"] is True
        assert res["response"] == "Great question!"

    # Safety filter for roadmap returns structured failure for fallback
    safety_candidate = SimpleNamespace(finish_reason=3)
    mock_model.generate_content.return_value = SimpleNamespace(
        candidates=[safety_candidate]
    )
    with patch("app.utils.ai_utils.get_ai_model", return_value=mock_model):
        res = ai_utils.generate_ai_response("test", ai_type="roadmap")
        assert res["success"] is False
        assert res["error"] == "safety_filter"

    # Safety filter for non-roadmap raises
    with patch("app.utils.ai_utils.get_ai_model", return_value=mock_model):
        with pytest.raises(Exception, match="safety filters"):
            ai_utils.generate_ai_response("test", ai_type="tutor")


def test_generate_roadmap_content_parses_and_falls_back():
    """Verify roadmap generation parses markdown-fenced JSON and falls back on bad JSON."""
    valid_json = '```json\n{"title":"ML","nodes":[],"edges":[]}\n```'
    with patch(
        "app.utils.ai_utils.generate_ai_response",
        return_value={"success": True, "response": valid_json},
    ):
        out = ai_utils.generate_roadmap_content("ML", "beginner", 8)
        assert out["success"] is True
        assert out["roadmap"]["title"] == "ML"

    # Invalid JSON triggers structured 3-node fallback
    with patch(
        "app.utils.ai_utils.generate_ai_response",
        return_value={"success": True, "response": "{not valid json"},
    ):
        out = ai_utils.generate_roadmap_content("Rust", "intermediate", 6)
        assert out["success"] is True
        assert len(out["roadmap"]["nodes"]) == 3


def test_generate_quiz_content_parses_and_handles_invalid_json():
    """Verify quiz generation extracts JSON arrays and reports JSON parse errors."""
    valid = '```json\n[{"question":"Q1","options":["A","B","C","D"],"correct_answer":0}]\n```'
    with patch(
        "app.utils.ai_utils.generate_ai_response",
        return_value={"success": True, "response": valid},
    ):
        out = ai_utils.generate_quiz_content("Python", "easy", 1)
        assert out["success"] is True
        assert len(out["questions"]) == 1

    with patch(
        "app.utils.ai_utils.generate_ai_response",
        return_value={"success": True, "response": "not-json"},
    ):
        out = ai_utils.generate_quiz_content("Python", "easy", 1)
        assert out["success"] is False
        assert "Failed to parse quiz JSON" in out["error"]


def test_analyze_resume_text_fills_defaults_and_repairs_json():
    """Verify resume analysis fills missing expected keys and handles truncated JSON."""
    truncated = '{"score": 92, "summary": "Strong candidate'
    with patch(
        "app.utils.ai_utils.generate_ai_response",
        return_value={"success": True, "response": truncated},
    ):
        out = ai_utils.analyze_resume_text("Software Engineer resume text")
        assert out["success"] is True
        assert out["analysis"]["score"] == 92
        assert out["analysis"]["strengths"] == []
        assert out["analysis"]["detailed_feedback"] == ""


def test_chat_and_session_db_helpers():
    """Verify save/get/clear chat and active session helpers interact cleanly with Mongo."""
    mock_col = MagicMock()
    mock_col.insert_one.return_value = SimpleNamespace(inserted_id="msg-id-1")
    mock_col.find.return_value.sort.return_value.limit.return_value = [
        {
            "content": "Hi",
            "is_ai": False,
            "timestamp": "2026-01-01T00:00:00Z",
            "session_id": "s1",
        }
    ]
    mock_col.delete_many.return_value = SimpleNamespace(deleted_count=2)
    mock_col.find_one.return_value = {"_id": "abc", "session_id": "s1"}

    with patch("app.utils.ai_utils.get_collection", return_value=mock_col):
        inserted = ai_utils.save_chat_message("u@example.com", "Hi", "Hello", "s1")
        assert inserted == "msg-id-1"

        history = ai_utils.get_chat_history("u@example.com", 10, "s1")
        assert len(history) == 1
        assert history[0]["content"] == "Hi"

        assert ai_utils.clear_chat_history("u@example.com", "s1") is True
        assert (
            ai_utils.save_active_session("u@example.com", {"session_id": "s1"}) is True
        )
        session = ai_utils.get_active_session("u@example.com")
        assert session["id"] == "abc"
        assert ai_utils.end_active_session("u@example.com") is True


def test_check_ai_availability():
    """Verify check_ai_availability reports operational status accurately."""
    with (
        patch("app.utils.ai_utils.get_db_connection", return_value=MagicMock()),
        patch.object(ai_utils.Config, "GEMINI_API_KEY", "test-key"),
    ):
        status = ai_utils.check_ai_availability()
        assert status["status"] == "operational"
        assert status["database_available"] is True
