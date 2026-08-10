import json
import logging
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

logger = logging.getLogger("db")

# The SQLite database lives alongside this file, inside backend/src/.
DB_PATH = Path(__file__).resolve().parent / "vidya.db"


def init_db() -> None:
    """Create the SQLite database file and the `callers` table if they don't exist."""
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS callers (
                user_id            TEXT PRIMARY KEY,
                name               TEXT NOT NULL,
                language_preference TEXT NOT NULL,
                facts              TEXT NOT NULL,
                last_interaction   TEXT NOT NULL
            )
            """
        )


def get_caller(user_id: str):
    """Return a caller's record as a dict (with `facts` parsed from JSON), or None."""
    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT user_id, name, language_preference, facts, last_interaction "
            "FROM callers WHERE user_id = ?",
            (user_id,),
        ).fetchone()

    if row is None:
        return None

    caller = {
        "user_id": row[0],
        "name": row[1],
        "language_preference": row[2],
        "facts": json.loads(row[3]),
        "last_interaction": row[4],
    }
    return caller


def save_caller(
    user_id: str,
    name: str,
    language_preference: str,
    facts: dict,
) -> None:
    """Upsert a caller into the `callers` table, stamping the interaction time."""
    last_interaction = datetime.now(timezone.utc).isoformat()
    try:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                """
                INSERT INTO callers (user_id, name, language_preference, facts, last_interaction)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    name = excluded.name,
                    language_preference = excluded.language_preference,
                    facts = excluded.facts,
                    last_interaction = excluded.last_interaction
                """,
                (user_id, name, language_preference, json.dumps(facts), last_interaction),
            )
    except Exception:
        logger.exception(
            "save_caller FAILED for user_id=%s name=%s language_preference=%s facts=%s",
            user_id,
            name,
            language_preference,
            facts,
        )
        raise
    else:
        logger.info(
            "save_caller succeeded: user_id=%s name=%s language_preference=%s facts=%s",
            user_id,
            name,
            language_preference,
            facts,
        )


def make_user_id(name: str) -> str:
    """Normalize a caller's name into a stable `user_id`."""
    return name.strip().lower().replace(" ", "_")


# Ensure the table exists before any caller is looked up or saved.
init_db()
