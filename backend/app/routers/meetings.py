from datetime import datetime, timezone
import re
import secrets
import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import get_current_user
from app.db import get_conn
from app.schemas import (
    ChatMessageOut,
    InstantMeetingRequest,
    JoinValidateRequest,
    MeetingOut,
    ParticipantOut,
    ScheduleMeetingRequest,
    UserOut,
)

router = APIRouter(prefix="/api/meetings", tags=["meetings"])

MEETING_SELECT = """
SELECT
    m.id,
    m.meeting_code,
    m.title,
    m.description,
    m.host_id,
    u.name AS host_name,
    m.scheduled_at,
    m.duration_minutes,
    m.status,
    m.passcode,
    m.created_at,
    m.ended_at,
    (
        SELECT COUNT(*)
        FROM participants p
        WHERE p.meeting_id = m.id AND p.left_at IS NULL
    ) AS participant_count
FROM meetings m
JOIN users u ON u.id = m.host_id
"""


def extract_meeting_code(raw: str) -> str:
    text = raw.strip()
    match = re.search(r"/meeting/([^/?#]+)", text)
    if match:
        text = match.group(1)
    return re.sub(r"[\s-]+", "", text)


def generate_meeting_code(conn: sqlite3.Connection) -> str:
    while True:
        code = str(secrets.randbelow(90_000_000_000) + 10_000_000_000)
        exists = conn.execute("SELECT 1 FROM meetings WHERE meeting_code = ?", (code,)).fetchone()
        if not exists:
            return code


def _generate_passcode() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _row_to_meeting(row: sqlite3.Row) -> MeetingOut:
    return MeetingOut(
        id=row["id"],
        meeting_code=row["meeting_code"],
        title=row["title"],
        description=row["description"],
        host_id=row["host_id"],
        host_name=row["host_name"],
        scheduled_at=row["scheduled_at"],
        duration_minutes=row["duration_minutes"],
        status=row["status"],
        passcode=row["passcode"],
        invite_path=f"/meeting/{row['meeting_code']}",
        created_at=row["created_at"],
        ended_at=row["ended_at"],
        participant_count=row["participant_count"],
    )


def _row_to_participant(row: sqlite3.Row) -> ParticipantOut:
    return ParticipantOut(
        id=row["id"],
        meeting_id=row["meeting_id"],
        display_name=row["display_name"],
        role=row["role"],
        is_muted=bool(row["is_muted"]),
        is_video_on=bool(row["is_video_on"]),
        joined_at=row["joined_at"],
        left_at=row["left_at"],
    )


def _get_meeting_by_code(conn: sqlite3.Connection, meeting_code: str) -> MeetingOut:
    row = conn.execute(f"{MEETING_SELECT} WHERE m.meeting_code = ?", (meeting_code,)).fetchone()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Meeting not found")
    return _row_to_meeting(row)


@router.get("", response_model=list[MeetingOut])
def list_meetings(
    meeting_status: Optional[str] = Query(default=None, alias="status"),
    q: Optional[str] = Query(default=None),
) -> list[MeetingOut]:
    conditions = []
    params: list[str] = []

    if meeting_status:
        conditions.append("m.status = ?")
        params.append(meeting_status)

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        conditions.append("(m.title LIKE ? OR m.description LIKE ? OR m.meeting_code LIKE ?)")
        params.extend([pattern, pattern, pattern])

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    order_clause = """
    ORDER BY
        CASE WHEN m.status = 'ended' THEN 1 ELSE 0 END ASC,
        CASE WHEN m.status != 'ended' THEN m.scheduled_at END ASC,
        CASE WHEN m.status = 'ended' THEN m.scheduled_at END DESC
    """

    with get_conn() as conn:
        rows = conn.execute(f"{MEETING_SELECT} {where_clause} {order_clause}", params).fetchall()
    return [_row_to_meeting(row) for row in rows]


@router.post("/instant", response_model=MeetingOut, status_code=status.HTTP_201_CREATED)
def create_instant_meeting(
    body: InstantMeetingRequest,
    current_user: UserOut = Depends(get_current_user),
) -> MeetingOut:
    now_iso = datetime.now(timezone.utc).isoformat()
    passcode = _generate_passcode()

    with get_conn() as conn:
        code = generate_meeting_code(conn)
        conn.execute(
            """
            INSERT INTO meetings (
                meeting_code, title, description, host_id, scheduled_at,
                duration_minutes, status, passcode, created_at
            ) VALUES (?, ?, '', ?, ?, 30, 'live', ?, ?)
            """,
            (code, body.title.strip(), current_user.id, now_iso, passcode, now_iso),
        )
        conn.commit()
        return _get_meeting_by_code(conn, code)


@router.post("/schedule", response_model=MeetingOut, status_code=status.HTTP_201_CREATED)
def schedule_meeting(
    body: ScheduleMeetingRequest,
    current_user: UserOut = Depends(get_current_user),
) -> MeetingOut:
    now_iso = datetime.now(timezone.utc).isoformat()
    passcode = _generate_passcode()

    with get_conn() as conn:
        code = generate_meeting_code(conn)
        conn.execute(
            """
            INSERT INTO meetings (
                meeting_code, title, description, host_id, scheduled_at,
                duration_minutes, status, passcode, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)
            """,
            (
                code,
                body.title.strip(),
                body.description.strip(),
                current_user.id,
                body.scheduled_at,
                body.duration_minutes,
                passcode,
                now_iso,
            ),
        )
        conn.commit()
        return _get_meeting_by_code(conn, code)


@router.post("/join")
def join_meeting(body: JoinValidateRequest) -> dict:
    code = extract_meeting_code(body.meeting_input)
    now_iso = datetime.now(timezone.utc).isoformat()

    with get_conn() as conn:
        meeting = _get_meeting_by_code(conn, code)
        if meeting.status == "ended":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Meeting has already ended")

        if meeting.status == "scheduled":
            conn.execute("UPDATE meetings SET status = 'live' WHERE id = ?", (meeting.id,))

        cursor = conn.execute(
            """
            INSERT INTO participants (
                meeting_id, display_name, role, is_muted, is_video_on, joined_at
            ) VALUES (?, ?, 'participant', ?, ?, ?)
            """,
            (
                meeting.id,
                body.display_name.strip(),
                int(body.is_muted),
                int(body.is_video_on),
                now_iso,
            ),
        )
        conn.commit()

        part_row = conn.execute(
            "SELECT * FROM participants WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()
        updated_meeting = _get_meeting_by_code(conn, code)

    return {
        "meeting": updated_meeting,
        "participant": _row_to_participant(part_row),
    }


@router.get("/{meeting_code}", response_model=MeetingOut)
def get_meeting(meeting_code: str) -> MeetingOut:
    with get_conn() as conn:
        return _get_meeting_by_code(conn, meeting_code)


@router.get("/{meeting_code}/participants", response_model=list[ParticipantOut])
def get_meeting_participants(meeting_code: str) -> list[ParticipantOut]:
    with get_conn() as conn:
        meeting = _get_meeting_by_code(conn, meeting_code)
        rows = conn.execute(
            "SELECT * FROM participants WHERE meeting_id = ? ORDER BY joined_at ASC, id ASC",
            (meeting.id,),
        ).fetchall()
    return [_row_to_participant(row) for row in rows]


@router.get("/{meeting_code}/messages", response_model=list[ChatMessageOut])
def get_meeting_messages(meeting_code: str) -> list[ChatMessageOut]:
    with get_conn() as conn:
        meeting = _get_meeting_by_code(conn, meeting_code)
        rows = conn.execute(
            "SELECT * FROM chat_messages WHERE meeting_id = ? ORDER BY sent_at ASC, id ASC",
            (meeting.id,),
        ).fetchall()
    return [
        ChatMessageOut(
            id=row["id"],
            meeting_id=row["meeting_id"],
            sender_name=row["sender_name"],
            content=row["content"],
            sent_at=row["sent_at"],
        )
        for row in rows
    ]


@router.post("/{meeting_code}/start", response_model=MeetingOut)
def start_meeting(meeting_code: str) -> MeetingOut:
    with get_conn() as conn:
        meeting = _get_meeting_by_code(conn, meeting_code)
        if meeting.status == "scheduled":
            conn.execute("UPDATE meetings SET status = 'live' WHERE id = ?", (meeting.id,))
            conn.commit()
        return _get_meeting_by_code(conn, meeting_code)


@router.post("/{meeting_code}/end", response_model=MeetingOut)
def end_meeting(
    meeting_code: str,
    current_user: UserOut = Depends(get_current_user),
) -> MeetingOut:
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        meeting = _get_meeting_by_code(conn, meeting_code)
        if meeting.host_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the host can end this meeting")
        conn.execute(
            "UPDATE meetings SET status = 'ended', ended_at = ? WHERE id = ?",
            (now_iso, meeting.id),
        )
        conn.commit()
        return _get_meeting_by_code(conn, meeting_code)


@router.delete("/{meeting_code}")
def delete_meeting(
    meeting_code: str,
    current_user: UserOut = Depends(get_current_user),
) -> dict[str, bool]:
    with get_conn() as conn:
        meeting = _get_meeting_by_code(conn, meeting_code)
        if meeting.host_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the host can delete this meeting")
        conn.execute("DELETE FROM meetings WHERE id = ?", (meeting.id,))
        conn.commit()
    return {"deleted": True}
