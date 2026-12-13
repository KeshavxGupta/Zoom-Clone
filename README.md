# Zoom Clone — Video Conferencing Platform

A full-stack video conferencing web application modeled after **Zoom Workplace**, built with **Next.js**, **FastAPI**, **SQLite**, **WebSockets**, and **WebRTC**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, `lucide-react` |
| **Backend** | Python 3.13, FastAPI, Uvicorn, WebSockets, PyJWT |
| **Database** | SQLite (explicit relational schema with foreign keys & indexes) |
| **Real-Time Media** | Native Browser WebRTC (mesh + Google STUN) + FastAPI WebSocket signaling |
| **Deployment** | Vercel (Frontend) + Railway (Backend & persistent SQLite Volume) |

---

## Features

### Core Features
- **Landing Dashboard**: Zoom Workplace-inspired UI with universal navbar (profile & settings), quick-action tiles (**New Meeting**, **Join**, **Schedule**), live clock/date card, **Upcoming Meetings**, and **Recent Meetings**.
- **Instant Meeting Creation**: One-click meeting creation with a unique 11-digit Meeting ID, shareable invite link, and automatic redirect to the meeting room.
- **Join Meeting**: Join via Meeting ID or invite link, enter display name, configure pre-join audio/video toggles, and validate meeting existence before entering.
- **Schedule Meetings**: Create scheduled meetings with Title, Description, Date & Time picker, Duration, and auto-generated invite link stored in SQLite.

### Bonus Features
- **Real-Time Video, Audio, Screen Share & Chat**: Peer-to-peer WebRTC media with WebSocket signaling and graceful avatar fallback when camera/mic is unavailable.
- **Host Controls**: Mute All, Mute/Unmute individual participants, Remove participant, and End Meeting for All.
- **Non-Blocking User Authentication**: Boots directly into a seeded default user session (*No Login Required* rule) while supporting full Sign Up, Sign In, and Account Switching.
- **Responsive Design**: Optimized for desktop, tablet, and mobile viewports.

---

## Database Schema (SQLite)

- **`users`**: `id`, `name`, `email`, `password_hash`, `avatar_color`, `created_at`
- **`meetings`**: `id`, `meeting_code` (unique), `title`, `description`, `host_id` (FK → `users.id`), `scheduled_at`, `duration_minutes`, `status` (`scheduled` | `live` | `ended`), `passcode`, `created_at`, `ended_at`
- **`participants`**: `id`, `meeting_id` (FK → `meetings.id`), `display_name`, `role` (`host` | `participant`), `is_muted`, `is_video_on`, `joined_at`, `left_at`
- **`chat_messages`**: `id`, `meeting_id` (FK → `meetings.id`), `sender_name`, `content`, `sent_at`

---

## Local Setup

### 1. Backend (`backend/`)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
The SQLite database is automatically initialized and seeded with a default user and sample upcoming/recent meetings on first startup.

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Create `frontend/.env.local` if needed (defaults to `localhost:8000`):
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```
Open `http://localhost:3000`.

---

## API Overview

Interactive OpenAPI docs are available at `/docs` when FastAPI is running locally.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Check API health status |
| `POST` | `/api/auth/signup` | Register a new user account |
| `POST` | `/api/auth/login` | Sign in and receive a JWT |
| `GET` | `/api/auth/me` | Get current user (falls back to default demo user) |
| `GET` | `/api/auth/demo-token` | Issue JWT for the seeded default user |
| `GET` | `/api/auth/users` | List available demo/registered users |
| `GET` | `/api/meetings` | List meetings (supports `?status=` and `?q=` search) |
| `POST` | `/api/meetings/instant` | Create an instant live meeting |
| `POST` | `/api/meetings/schedule` | Schedule a future meeting |
| `POST` | `/api/meetings/join` | Validate meeting ID/link and join as participant |
| `GET` | `/api/meetings/{meeting_code}` | Fetch meeting details by 11-digit code |
| `GET` | `/api/meetings/{meeting_code}/participants` | List meeting participants |
| `GET` | `/api/meetings/{meeting_code}/messages` | Fetch persisted in-meeting chat messages |
| `POST` | `/api/meetings/{meeting_code}/start` | Mark a scheduled meeting as live |
| `POST` | `/api/meetings/{meeting_code}/end` | End a meeting (host only) |
| `DELETE` | `/api/meetings/{meeting_code}` | Delete a meeting (host only) |
| `WS` | `/ws/meetings/{meeting_code}` | WebRTC signaling, chat, reactions, and host controls |

---

## Deployment (Vercel + Railway)

1. **Backend on Railway**:
   - Root directory: `backend`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Attach a Railway Volume (e.g., `/data`) and set `DB_PATH=/data/zoom_clone.db`
   - Set `ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app` and `JWT_SECRET=<strong-random-secret>`
2. **Frontend on Vercel**:
   - Root directory: `frontend`
   - Set `NEXT_PUBLIC_API_URL=https://<your-railway-domain>`
   - Set `NEXT_PUBLIC_WS_URL=wss://<your-railway-domain>`

---

## Assumptions
- **Default Logged-In User**: Per the assignment guidelines, the app opens directly into a seeded default user session (`Alex Morgan`) so evaluators can test all workflows immediately without hitting a login wall; optional Sign Up / Sign In is available in the profile menu.
- **WebRTC NAT Traversal**: Uses public STUN (`stun:stun.l.google.com:19302`) for peer connections; symmetric corporate NATs without a TURN server fall back gracefully to WebSocket chat and participant state sync.
- **Database Seeding**: On an empty SQLite database, sample upcoming and recent meetings are seeded automatically on startup.
