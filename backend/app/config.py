from pathlib import Path
from typing import Any

import yaml

DEFAULT_CONFIG_PATH = Path(__file__).resolve().parent.parent / "data" / "config.yaml"
DEFAULT_SESSIONS_PATH = Path(__file__).resolve().parent.parent / "data" / "sessions.yaml"


def load_config(path: Path | None = None) -> dict[str, Any]:
    config_path = path or DEFAULT_CONFIG_PATH
    if not config_path.exists():
        return {}
    with open(config_path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def save_config(data: dict[str, Any], path: Path | None = None) -> None:
    config_path = path or DEFAULT_CONFIG_PATH
    config_path.parent.mkdir(parents=True, exist_ok=True)
    with open(config_path, "w", encoding="utf-8") as f:
        yaml.dump(data, f, default_flow_style=False, allow_unicode=True)


def load_sessions(path: Path | None = None) -> list[dict[str, Any]]:
    sessions_path = path or DEFAULT_SESSIONS_PATH
    if not sessions_path.exists():
        return []
    with open(sessions_path, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f)
    return data if isinstance(data, list) else []


def save_sessions(sessions: list[dict[str, Any]], path: Path | None = None) -> None:
    sessions_path = path or DEFAULT_SESSIONS_PATH
    sessions_path.parent.mkdir(parents=True, exist_ok=True)
    with open(sessions_path, "w", encoding="utf-8") as f:
        yaml.dump(sessions, f, default_flow_style=False, allow_unicode=True)
