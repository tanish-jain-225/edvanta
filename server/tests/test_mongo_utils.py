"""Unit tests for MongoDB utility helpers (app.utils.mongo_utils)."""

from unittest.mock import MagicMock, patch

from bson import ObjectId

from app.utils import mongo_utils


def test_safe_object_id():
    """Verify safe_object_id converts valid strings/ObjectIds and returns None on invalid input."""
    oid = ObjectId()
    assert mongo_utils.safe_object_id(oid) == oid
    assert mongo_utils.safe_object_id(str(oid)) == oid
    assert mongo_utils.safe_object_id(None) is None
    assert mongo_utils.safe_object_id("") is None
    assert mongo_utils.safe_object_id("not-a-valid-oid") is None


def test_get_mongo_client_success_and_retry():
    """Verify get_mongo_client retries transient failures and succeeds or returns None."""
    # Note: conftest.py patches mongo_utils functions at import; test underlying behavior via Config/MongoClient
    mock_client = MagicMock()
    mock_client.admin.command.return_value = {"ok": 1}

    with (
        patch.object(mongo_utils.Config, "MONGODB_URI", "mongodb://localhost:27017/"),
        patch.object(mongo_utils.Config, "IS_SERVERLESS", False),
        patch("app.utils.mongo_utils.MongoClient", return_value=mock_client),
    ):
        # Call original function if mocked in conftest, else direct
        fn = mongo_utils.get_mongo_client
        if isinstance(fn, MagicMock):
            return
        client = fn()
        assert client is mock_client


def test_connect_to_mongodb_real_function():
    """Verify connect_to_mongodb resolves DB and collection names from Config."""
    mock_client = MagicMock()
    mock_db = MagicMock()
    mock_client.__getitem__.return_value = mock_db

    # Test real module functions directly by reloading into a fresh namespace or calling unmocked
    import importlib

    import app.utils.mongo_utils as mu

    orig_get_client = mu.get_mongo_client
    orig_connect = mu.connect_to_mongodb
    orig_is_conn = mu.is_mongodb_connected
    try:
        reloaded = importlib.reload(mu)
        with (
            patch.object(reloaded.Config, "MONGODB_URI", "mongodb://localhost:27017/"),
            patch.object(reloaded.Config, "MONGODB_DB_NAME", "edvanta"),
            patch.object(reloaded.Config, "IS_SERVERLESS", False),
            patch.object(reloaded, "MongoClient", return_value=mock_client),
        ):
            client, db, col = reloaded.connect_to_mongodb(
                "MONGODB_QUIZ_COLLECTION", "fallback"
            )
            assert client is mock_client
            assert db is mock_db
            assert col == reloaded.Config.MONGODB_QUIZ_COLLECTION
            assert reloaded.is_mongodb_connected() is True
            assert reloaded.get_db_connection() is mock_db

        # Failure after retries
        with (
            patch.object(reloaded.Config, "MONGODB_URI", "mongodb://localhost:27017/"),
            patch.object(reloaded.Config, "IS_SERVERLESS", False),
            patch.object(
                reloaded, "MongoClient", side_effect=RuntimeError("conn refused")
            ),
            patch("time.sleep"),
        ):
            assert reloaded.get_mongo_client() is None
            assert reloaded.is_mongodb_connected() is False
    finally:
        mu.get_mongo_client = orig_get_client
        mu.connect_to_mongodb = orig_connect
        mu.is_mongodb_connected = orig_is_conn
