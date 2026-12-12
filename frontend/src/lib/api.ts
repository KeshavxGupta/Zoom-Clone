import { AuthResponse, Meeting, Participant, User } from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export const WS_BASE =
  process.env.NEXT_PUBLIC_WS_URL?.replace(/\/$/, "") || "ws://localhost:8000";

const TOKEN_KEY = "zoom_clone_token";
const HOSTED_KEY = "zoom_clone_hosted_codes";

export function markHostedMeeting(meetingCode: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(HOSTED_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(meetingCode)) {
      list.push(meetingCode);
      localStorage.setItem(HOSTED_KEY, JSON.stringify(list.slice(-50)));
    }
  } catch {
    // ignore storage errors
  }
}

export function isHostedMeeting(meetingCode: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(HOSTED_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    return list.includes(meetingCode);
  } catch {
    return false;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function formatMeetingCode(code: string): string {
  const digits = code.replace(/\D/g, "");
  if (digits.length === 11) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`;
  }
  return code;
}

export function getInviteUrl(meetingCode: string): string {
  if (typeof window === "undefined") return `/meeting/${meetingCode}`;
  return `${window.location.origin}/meeting/${meetingCode}`;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  tokenOverride?: string | null
): Promise<T> {
  const token = tokenOverride !== undefined ? tokenOverride : getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json() as Promise<T>;
}

export const authApi = {
  demoToken: () => apiFetch<AuthResponse>("/api/auth/demo-token", {}, null),
  me: () => apiFetch<User>("/api/auth/me"),
  users: () => apiFetch<User[]>("/api/auth/users"),
  login: (email: string, password: string) =>
    apiFetch<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  signup: (name: string, email: string, password: string) =>
    apiFetch<AuthResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
};

export const meetingsApi = {
  list: (params?: { status?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<Meeting[]>(`/api/meetings${suffix}`);
  },
  get: (code: string) => apiFetch<Meeting>(`/api/meetings/${code}`),
  instant: (title = "Instant Meeting") =>
    apiFetch<Meeting>("/api/meetings/instant", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  schedule: (payload: {
    title: string;
    description: string;
    scheduled_at: string;
    duration_minutes: number;
  }) =>
    apiFetch<Meeting>("/api/meetings/schedule", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  join: (payload: {
    meeting_input: string;
    display_name: string;
    is_muted?: boolean;
    is_video_on?: boolean;
  }) =>
    apiFetch<{ meeting: Meeting; participant: Participant }>("/api/meetings/join", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  start: (code: string) =>
    apiFetch<Meeting>(`/api/meetings/${code}/start`, { method: "POST" }),
  end: (code: string) =>
    apiFetch<Meeting>(`/api/meetings/${code}/end`, { method: "POST" }),
  remove: (code: string) =>
    apiFetch<{ deleted: boolean }>(`/api/meetings/${code}`, { method: "DELETE" }),
};
