"""SQLite persistence for family preferences and community air reports."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from app.config import settings
from app.models import CommunityReportCreate, FamilyProfile


def _ensure_parent_dir(db_path: str) -> None:
    if db_path != ":memory:":
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)


@contextmanager
def get_connection(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with row factory enabled."""
    target = db_path or settings.database_path
    _ensure_parent_dir(target)
    conn = sqlite3.connect(target, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db(db_path: str | None = None) -> None:
    """Create tables if they do not exist."""
    with get_connection(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS preferences (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                profile_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS community_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                location_name TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                category TEXT NOT NULL,
                severity TEXT NOT NULL,
                note TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )


def get_saved_profile(db_path: str | None = None) -> dict:
    """Return saved family profile or default profile."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT profile_json, updated_at FROM preferences WHERE id = 1"
        ).fetchone()
        if row is None:
            default_profile = FamilyProfile()
            return {
                "profile": default_profile.model_dump(),
                "saved": False,
                "updated_at": None,
            }
        return {
            "profile": json.loads(row["profile_json"]),
            "saved": True,
            "updated_at": row["updated_at"],
        }


def save_profile(profile: FamilyProfile, db_path: str | None = None) -> dict:
    """Persist the family profile to SQLite."""
    now = datetime.now(timezone.utc).isoformat()
    payload = json.dumps(profile.model_dump())
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO preferences (id, profile_json, updated_at)
            VALUES (1, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                profile_json = excluded.profile_json,
                updated_at = excluded.updated_at
            """,
            (payload, now),
        )
    return {"profile": profile.model_dump(), "saved": True, "updated_at": now}


def create_community_report(
    report: CommunityReportCreate, db_path: str | None = None
) -> dict:
    """Store a user-submitted local air observation."""
    now = datetime.now(timezone.utc).isoformat()
    with get_connection(db_path) as conn:
        cursor = conn.execute(
            """
            INSERT INTO community_reports
                (location_name, latitude, longitude, category, severity, note, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report.location_name.strip(),
                report.latitude,
                report.longitude,
                report.category,
                report.severity,
                report.note.strip(),
                now,
            ),
        )
        report_id = cursor.lastrowid
    return {
        "id": report_id,
        **report.model_dump(),
        "created_at": now,
        "data_origin": "community_submitted",
    }


def list_community_reports(
    limit: int = 25, db_path: str | None = None
) -> list[dict]:
    """Return recent community-submitted observations."""
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT id, location_name, latitude, longitude, category, severity, note, created_at
            FROM community_reports
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [
        {
            "id": row["id"],
            "location_name": row["location_name"],
            "latitude": row["latitude"],
            "longitude": row["longitude"],
            "category": row["category"],
            "severity": row["severity"],
            "note": row["note"],
            "created_at": row["created_at"],
            "data_origin": "community_submitted",
        }
        for row in rows
    ]
