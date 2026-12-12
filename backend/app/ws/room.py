from dataclasses import dataclass
from datetime import datetime, timezone
import secrets
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.auth import decode_token
from app.db import get_conn

router = APIRouter()


@dataclass
class PeerState:
    websocket: WebSocket
    peer_id: str
    display_name: str
    is_host: bool
    is_muted: bool = False
    is_video_on: bool = True
    is_screen_sharing: bool = False

    def to_dict(self) -> dict:
        return {
            "peer_id": self.peer_id,
            "display_name": self.display_name,
            "is_host": self.is_host,
            "is_muted": self.is_muted,
            "is_video_on": self.is_video_on,
            "is_screen_sharing": self.is_screen_sharing,
        }


class RoomManager:
    # ponytail: in-memory single-process room map; use Redis pub/sub if scaling horizontally.
    def __init__(self) -> None:
        self.rooms: dict[str, dict[str, PeerState]] = {}

    def add_peer(self, meeting_code: str, peer: PeerState) -> None:
        self.rooms.setdefault(meeting_code, {})[peer.peer_id] = peer

    def remove_peer(self, meeting_code: str, peer_id: str) -> Optional[PeerState]:
        room = self.rooms.get(meeting_code)
        if not room:
            return None
        peer = room.pop(peer_id, None)
        if not room:
            self.rooms.pop(meeting_code, None)
        return peer

    def get_peer(self, meeting_code: str, peer_id: str) -> Optional[PeerState]:
        return self.rooms.get(meeting_code, {}).get(peer_id)

    def get_peers(self, meeting_code: str) -> list[PeerState]:
        return list(self.rooms.get(meeting_code, {}).values())

    async def send_to(self, meeting_code: str, peer_id: str, payload: dict) -> None:
        peer = self.get_peer(meeting_code, peer_id)
        if not peer:
            return
        try:
            await peer.websocket.send_json(payload)
        except Exception:
            pass

    async def broadcast(
        self,
        meeting_code: str,
        payload: dict,
        exclude_peer_id: Optional[str] = None,
    ) -> None:
        for peer in self.get_peers(meeting_code):
            if peer.peer_id == exclude_peer_id:
                continue
            try:
                await peer.websocket.send_json(payload)
            except Exception:
                pass


manager = RoomManager()


def _get_meeting(meeting_code: str):
    with get_conn() as conn:
        return conn.execute(
            "SELECT id, meeting_code, host_id, status FROM meetings WHERE meeting_code = ?",
            (meeting_code,),
        ).fetchone()


def _get_recent_messages(meeting_id: int, limit: int = 50) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT id, meeting_id, sender_name, content, sent_at
            FROM chat_messages
            WHERE meeting_id = ?
            ORDER BY id DESC
            LIMIT ?
            """,
            (meeting_id, limit),
        ).fetchall()
    return [dict(r) for r in reversed(rows)]


def _save_chat_message(meeting_id: int, sender_name: str, content: str) -> dict:
    sent_at = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO chat_messages (meeting_id, sender_name, content, sent_at) VALUES (?, ?, ?, ?)",
            (meeting_id, sender_name, content, sent_at),
        )
        conn.commit()
        msg_id = cur.lastrowid
    return {
        "id": msg_id,
        "meeting_id": meeting_id,
        "sender_name": sender_name,
        "content": content,
        "sent_at": sent_at,
    }


def _end_meeting_in_db(meeting_id: int) -> None:
    ended_at = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            "UPDATE meetings SET status = 'ended', ended_at = ? WHERE id = ?",
            (ended_at, meeting_id),
        )
        conn.commit()


@router.websocket("/ws/meetings/{meeting_code}")
async def meeting_ws(
    websocket: WebSocket,
    meeting_code: str,
    name: str = "Guest",
    token: Optional[str] = None,
    muted: bool = False,
    video: bool = True,
) -> None:
    await websocket.accept()

    meeting = _get_meeting(meeting_code)
    if not meeting or meeting["status"] == "ended":
        await websocket.send_json({"type": "error", "message": "Meeting not found or has ended"})
        await websocket.close(code=4004)
        return

    user_id = decode_token(token) if token else None
    is_host = (user_id == meeting["host_id"]) if user_id is not None else False
    peer_id = secrets.token_hex(6)
    display_name = name.strip() or "Guest"

    peer = PeerState(
        websocket=websocket,
        peer_id=peer_id,
        display_name=display_name,
        is_host=is_host,
        is_muted=muted,
        is_video_on=video,
        is_screen_sharing=False,
    )
    manager.add_peer(meeting_code, peer)

    other_peers = [p.to_dict() for p in manager.get_peers(meeting_code) if p.peer_id != peer_id]
    messages = _get_recent_messages(meeting["id"])

    await websocket.send_json(
        {
            "type": "room_state",
            "peer_id": peer_id,
            "is_host": is_host,
            "peers": other_peers,
            "messages": messages,
        }
    )
    await manager.broadcast(
        meeting_code,
        {"type": "peer_joined", "peer": peer.to_dict()},
        exclude_peer_id=peer_id,
    )

    try:
        while True:
            data = await websocket.receive_json()
            if not isinstance(data, dict):
                continue

            msg_type = data.get("type")

            if msg_type == "signal":
                target_id = data.get("target_id")
                signal_type = data.get("signal_type")
                if target_id and signal_type is not None:
                    await manager.send_to(
                        meeting_code,
                        target_id,
                        {
                            "type": "signal",
                            "from_id": peer_id,
                            "signal_type": signal_type,
                            "payload": data.get("payload"),
                        },
                    )

            elif msg_type == "media_state":
                if "is_muted" in data:
                    peer.is_muted = bool(data["is_muted"])
                if "is_video_on" in data:
                    peer.is_video_on = bool(data["is_video_on"])
                if "is_screen_sharing" in data:
                    peer.is_screen_sharing = bool(data["is_screen_sharing"])
                await manager.broadcast(
                    meeting_code,
                    {"type": "peer_updated", "peer": peer.to_dict()},
                )

            elif msg_type == "chat":
                content = str(data.get("content", "")).strip()
                if content:
                    saved = _save_chat_message(meeting["id"], peer.display_name, content)
                    await manager.broadcast(
                        meeting_code,
                        {"type": "chat_message", "message": saved},
                    )

            elif msg_type == "reaction":
                emoji = data.get("emoji")
                if emoji:
                    await manager.broadcast(
                        meeting_code,
                        {
                            "type": "reaction",
                            "peer_id": peer_id,
                            "display_name": peer.display_name,
                            "emoji": emoji,
                        },
                    )

            elif msg_type in ("mute_all", "mute_peer", "remove_peer", "end_meeting"):
                if not peer.is_host:
                    await websocket.send_json({"type": "error", "message": "Host privileges required"})
                    continue

                if msg_type == "mute_all":
                    for other in manager.get_peers(meeting_code):
                        if not other.is_host:
                            other.is_muted = True
                            await manager.send_to(meeting_code, other.peer_id, {"type": "force_mute"})
                            await manager.broadcast(
                                meeting_code,
                                {"type": "peer_updated", "peer": other.to_dict()},
                            )

                elif msg_type == "mute_peer":
                    target_id = data.get("target_id")
                    target = manager.get_peer(meeting_code, target_id) if target_id else None
                    if target:
                        target.is_muted = True
                        await manager.send_to(meeting_code, target.peer_id, {"type": "force_mute"})
                        await manager.broadcast(
                            meeting_code,
                            {"type": "peer_updated", "peer": target.to_dict()},
                        )

                elif msg_type == "remove_peer":
                    target_id = data.get("target_id")
                    if target_id and target_id != peer_id:
                        target = manager.remove_peer(meeting_code, target_id)
                        if target:
                            try:
                                await target.websocket.send_json(
                                    {"type": "kicked", "reason": "Removed by host"}
                                )
                                await target.websocket.close(code=4003)
                            except Exception:
                                pass
                            await manager.broadcast(
                                meeting_code,
                                {"type": "peer_left", "peer_id": target_id},
                            )

                elif msg_type == "end_meeting":
                    _end_meeting_in_db(meeting["id"])
                    peers_to_close = manager.get_peers(meeting_code)
                    manager.rooms.pop(meeting_code, None)
                    for p in peers_to_close:
                        try:
                            await p.websocket.send_json({"type": "meeting_ended"})
                            await p.websocket.close(code=1000)
                        except Exception:
                            pass
                    break

    except WebSocketDisconnect:
        pass
    finally:
        if manager.remove_peer(meeting_code, peer_id):
            await manager.broadcast(
                meeting_code,
                {"type": "peer_left", "peer_id": peer_id},
            )
