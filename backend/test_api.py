import os
import tempfile

# Use an isolated temporary DB for smoke testing before importing app modules.
_tmp_db = os.path.join(tempfile.gettempdir(), "zoom_clone_test.db")
if os.path.exists(_tmp_db):
    os.remove(_tmp_db)
os.environ["DB_PATH"] = _tmp_db

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402


def run_smoke_tests() -> None:
    with TestClient(app) as client:
        assert client.get("/health").json() == {"status": "ok"}

        demo = client.get("/api/auth/demo-token")
        assert demo.status_code == 200
        host_token = demo.json()["token"]
        assert demo.json()["user"]["name"] == "Alex Morgan"

        signup = client.post(
            "/api/auth/signup",
            json={"name": "Test Guest", "email": "guest@example.com", "password": "secret"},
        )
        assert signup.status_code == 201
        guest_token = signup.json()["token"]

        seeded = client.get("/api/meetings").json()
        assert len(seeded) >= 4

        instant = client.post(
            "/api/meetings/instant",
            json={"title": "Quick Sync"},
            headers={"Authorization": f"Bearer {host_token}"},
        )
        assert instant.status_code in (200, 201)
        code = instant.json()["meeting_code"]
        assert len(code) == 11

        scheduled = client.post(
            "/api/meetings/schedule",
            json={
                "title": "Design Review",
                "description": "UI check",
                "scheduled_at": "2026-12-20T10:00:00Z",
                "duration_minutes": 45,
            },
            headers={"Authorization": f"Bearer {host_token}"},
        )
        assert scheduled.status_code in (200, 201)
        assert scheduled.json()["status"] == "scheduled"

        joined = client.post(
            "/api/meetings/join",
            json={"meeting_input": f"https://example.com/meeting/{code}", "display_name": "Sam"},
        )
        assert joined.status_code == 200
        assert joined.json()["meeting"]["meeting_code"] == code

        # Non-host cannot end meeting.
        forbidden = client.post(
            f"/api/meetings/{code}/end",
            headers={"Authorization": f"Bearer {guest_token}"},
        )
        assert forbidden.status_code == 403

        # WebSocket room + chat + host mute_all verification.
        with client.websocket_connect(f"/ws/meetings/{code}?name=Alex&token={host_token}") as ws_host:
            state_host = ws_host.receive_json()
            assert state_host["type"] == "room_state"
            assert state_host["is_host"] is True

            with client.websocket_connect(f"/ws/meetings/{code}?name=Sam") as ws_guest:
                state_guest = ws_guest.receive_json()
                assert state_guest["type"] == "room_state"
                assert state_guest["is_host"] is False
                assert ws_host.receive_json()["type"] == "peer_joined"

                ws_guest.send_json({"type": "chat", "content": "Hello room!"})
                assert ws_guest.receive_json()["type"] == "chat_message"
                assert ws_host.receive_json()["type"] == "chat_message"

                ws_host.send_json({"type": "mute_all"})
                assert ws_guest.receive_json()["type"] == "force_mute"

        ended = client.post(
            f"/api/meetings/{code}/end",
            headers={"Authorization": f"Bearer {host_token}"},
        )
        assert ended.status_code == 200
        assert ended.json()["status"] == "ended"

    try:
        if os.path.exists(_tmp_db):
            os.remove(_tmp_db)
    except PermissionError:
        pass
    print("ALL BACKEND SMOKE TESTS PASSED")


if __name__ == "__main__":
    run_smoke_tests()
