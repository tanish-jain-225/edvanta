"""Utility package for Edvanta backend services."""


def optional_lib_available(lib_name: str) -> bool:
    """Check if an optional library is importable in this runtime."""
    try:
        import importlib.util

        return importlib.util.find_spec(lib_name) is not None
    except Exception:
        return False
