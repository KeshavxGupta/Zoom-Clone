from datetime import datetime, timezone
import secrets

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import (
    _row_to_user,
    create_token,
    get_current_user,
    get_user_by_id,
    hash_password,
    verify_password,
)
from app.db import get_conn
from app.schemas import AuthResponse, LoginRequest, SignupRequest, UserOut

router = APIRouter(prefix="/api/auth", tags=["auth"])

AVATAR_COLORS = ["#0B5CFF", "#7C3AED", "#059669", "#D97706", "#E11D48"]


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(body: SignupRequest) -> AuthResponse:
    email = body.email.strip().lower()
    name = body.name.strip()
    now_iso = datetime.now(timezone.utc).isoformat()
    avatar_color = secrets.choice(AVATAR_COLORS)
    password_hash = hash_password(body.password)

    with get_conn() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

        cursor = conn.execute(
            "INSERT INTO users (name, email, password_hash, avatar_color, created_at) VALUES (?, ?, ?, ?, ?)",
            (name, email, password_hash, avatar_color, now_iso),
        )
        conn.commit()
        user_id = cursor.lastrowid

    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create user")
    return AuthResponse(token=create_token(user.id), user=user)


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest) -> AuthResponse:
    email = body.email.strip().lower()
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, name, email, password_hash, avatar_color, created_at FROM users WHERE email = ?",
            (email,),
        ).fetchone()

    if not row or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    user = _row_to_user(row)
    return AuthResponse(token=create_token(user.id), user=user)


@router.get("/me", response_model=UserOut)
def me(current_user: UserOut = Depends(get_current_user)) -> UserOut:
    return current_user


@router.get("/demo-token", response_model=AuthResponse)
def demo_token() -> AuthResponse:
    user = get_user_by_id(1)
    if not user:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Default user missing")
    return AuthResponse(token=create_token(user.id), user=user)


@router.get("/users", response_model=list[UserOut])
def list_users() -> list[UserOut]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, name, email, avatar_color, created_at FROM users ORDER BY id"
        ).fetchall()
    return [_row_to_user(row) for row in rows]
