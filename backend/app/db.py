from datetime import datetime, timedelta, timezone
import os
import sqlite3

from app.config import DB_PATH


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT '#0B5CFF',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meetings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meeting_code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    host_id INTEGER NOT NULL,
    scheduled_at TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    status TEXT NOT NULL CHECK (status IN ('scheduled', 'live', 'ended')) DEFAULT 'scheduled',
    passcode TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    ended_at TEXT,
    FOREIGN KEY (host_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS participants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meeting_id INTEGER NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('host', 'participant')) DEFAULT 'participant',
    is_muted INTEGER NOT NULL DEFAULT 0,
    is_video_on INTEGER NOT NULL DEFAULT 1,
    joined_at TEXT NOT NULL,
    left_at TEXT,
    FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meeting_id INTEGER NOT NULL,
    sender_name TEXT NOT NULL,
    content TEXT NOT NULL,
    sent_at TEXT NOT NULL,
    FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_meetings_code ON meetings(meeting_code);
CREATE INDEX IF NOT EXISTS idx_meetings_status ON meetings(status);
CREATE INDEX IF NOT EXISTS idx_participants_meeting ON participants(meeting_id);
CREATE INDEX IF NOT EXISTS idx_chat_meeting ON chat_messages(meeting_id);
"""


def init_db() -> None:
    db_dir = os.path.dirname(DB_PATH)
    if db_dir:
        os.makedirs(db_dir, exist_ok=True)
    with get_conn() as conn:
        conn.executescript(SCHEMA_SQL)
        seed_data(conn)


def seed_data(conn: sqlite3.Connection) -> None:
    existing = conn.execute("SELECT COUNT(*) AS cnt FROM users").fetchone()["cnt"]
    if existing > 0:
        return

    from app.auth import hash_password

    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    conn.execute(
        "INSERT INTO users (name, email, password_hash, avatar_color, created_at) VALUES (?, ?, ?, ?, ?)",
        ("Alex Morgan", "alex@zoomclone.dev", hash_password("demo1234"), "#0B5CFF", now_iso),
    )
    conn.execute(
        "INSERT INTO users (name, email, password_hash, avatar_color, created_at) VALUES (?, ?, ?, ?, ?)",
        ("Priya Sharma", "priya@zoomclone.dev", hash_password("demo1234"), "#7C3AED", now_iso),
    )

    sample_meetings = [
        (
            "84219304821",
            "Product Design Sync",
            "Weekly review of Zoom Workplace dashboard prototypes and UX flows.",
            1,
            (now + timedelta(hours=2)).isoformat(),
            45,
            "scheduled",
            "482910",
            now_iso,
            None,
        ),
        (
            "91538274610",
            "Frontend Architecture Review",
            "WebRTC mesh signaling and responsive meeting grid discussion.",
            1,
            (now + timedelta(days=1, hours=1)).isoformat(),
            60,
            "scheduled",
            "731094",
            now_iso,
            None,
        ),
        (
            "76420193845",
            "Morning Engineering Standup",
            "Daily 15-minute blocker check and sprint updates.",
            1,
            (now - timedelta(hours=4)).isoformat(),
            15,
            "ended",
            "119283",
            (now - timedelta(hours=5)).isoformat(),
            (now - timedelta(hours=3, minutes=45)).isoformat(),
        ),
        (
            "52819473620",
            "Client Onboarding Walkthrough",
            "Live demo of instant meeting creation and host controls.",
            1,
            (now - timedelta(days=1)).isoformat(),
            30,
            "ended",
            "654321",
            (now - timedelta(days=1, hours=1)).isoformat(),
            (now - timedelta(days=1) + timedelta(minutes=30)).isoformat(),
        ),
    ]

    conn.executemany(
        """
        INSERT INTO meetings (
            meeting_code, title, description, host_id, scheduled_at,
            duration_minutes, status, passcode, created_at, ended_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        sample_meetings,
    )
    conn.commit()
