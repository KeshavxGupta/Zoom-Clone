from typing import Literal, Optional
from pydantic import BaseModel, Field


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    email: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=4, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    avatar_color: str
    created_at: str


class AuthResponse(BaseModel):
    token: str
    user: UserOut


class InstantMeetingRequest(BaseModel):
    title: str = Field(default="Instant Meeting", min_length=1, max_length=120)


class ScheduleMeetingRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    description: str = Field(default="", max_length=500)
    scheduled_at: str = Field(..., min_length=10)
    duration_minutes: int = Field(default=30, ge=5, le=480)


class JoinValidateRequest(BaseModel):
    meeting_input: str = Field(..., min_length=3, max_length=255)
    display_name: str = Field(..., min_length=1, max_length=80)
    is_muted: bool = False
    is_video_on: bool = True


class MeetingOut(BaseModel):
    id: int
    meeting_code: str
    title: str
    description: str
    host_id: int
    host_name: str
    scheduled_at: str
    duration_minutes: int
    status: Literal["scheduled", "live", "ended"]
    passcode: str
    invite_path: str
    created_at: str
    ended_at: Optional[str] = None
    participant_count: int = 0


class ParticipantOut(BaseModel):
    id: int
    meeting_id: int
    display_name: str
    role: Literal["host", "participant"]
    is_muted: bool
    is_video_on: bool
    joined_at: str
    left_at: Optional[str] = None


class ChatMessageOut(BaseModel):
    id: int
    meeting_id: int
    sender_name: str
    content: str
    sent_at: str
