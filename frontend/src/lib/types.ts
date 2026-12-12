export interface User {
  id: number;
  name: string;
  email: string;
  avatar_color: string;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export type MeetingStatus = "scheduled" | "live" | "ended";

export interface Meeting {
  id: number;
  meeting_code: string;
  title: string;
  description: string;
  host_id: number;
  host_name: string;
  scheduled_at: string;
  duration_minutes: number;
  status: MeetingStatus;
  passcode: string;
  invite_path: string;
  created_at: string;
  ended_at: string | null;
  participant_count: number;
}

export interface Participant {
  id: number;
  meeting_id: number;
  display_name: string;
  role: "host" | "participant";
  is_muted: boolean;
  is_video_on: boolean;
  joined_at: string;
  left_at: string | null;
}

export interface ChatMessage {
  id: number;
  meeting_id: number;
  sender_name: string;
  content: string;
  sent_at: string;
}

export interface RoomPeer {
  peer_id: string;
  display_name: string;
  is_host: boolean;
  is_muted: boolean;
  is_video_on: boolean;
  is_screen_sharing: boolean;
}
