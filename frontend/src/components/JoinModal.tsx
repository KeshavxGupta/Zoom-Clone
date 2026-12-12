"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { meetingsApi } from "@/lib/api";

interface JoinModalProps {
  open: boolean;
  onClose: () => void;
  initialCode?: string;
}

export default function JoinModal({ open, onClose, initialCode = "" }: JoinModalProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [meetingInput, setMeetingInput] = useState(initialCode);
  const [displayName, setDisplayName] = useState("");
  const [rememberName, setRememberName] = useState(true);
  const [dontConnectAudio, setDontConnectAudio] = useState(false);
  const [turnOffVideo, setTurnOffVideo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMeetingInput(initialCode);
      const savedName =
        typeof window !== "undefined"
          ? localStorage.getItem("zoom_clone_remembered_name")
          : null;
      setDisplayName(savedName || user?.name || "");
      setError(null);
    }
  }, [open, initialCode, user?.name]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = meetingInput.trim();
    const trimmedName = displayName.trim();

    if (!trimmedInput) {
      setError("Please enter a Meeting ID or invite link.");
      return;
    }
    if (!trimmedName) {
      setError("Please enter your display name.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const { meeting } = await meetingsApi.join({
        meeting_input: trimmedInput,
        display_name: trimmedName,
        is_muted: dontConnectAudio,
        is_video_on: !turnOffVideo,
      });
      if (typeof window !== "undefined") {
        if (rememberName) localStorage.setItem("zoom_clone_remembered_name", trimmedName);
        else localStorage.removeItem("zoom_clone_remembered_name");
      }
      onClose();
      const qs = new URLSearchParams({
        name: trimmedName,
        muted: String(dontConnectAudio),
        video: String(!turnOffVideo),
      });
      router.push(`/meeting/${meeting.meeting_code}?${qs.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to join meeting");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Join Meeting</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Meeting ID or Invite Link
            </label>
            <input
              type="text"
              value={meetingInput}
              onChange={(e) => setMeetingInput(e.target.value)}
              placeholder="e.g. 123 4567 8901 or https://.../meeting/..."
              autoFocus
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0B5CFF] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Your Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Enter your name"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0B5CFF] focus:outline-none"
            />
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={rememberName}
                onChange={(e) => setRememberName(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0B5CFF] focus:ring-[#0B5CFF]"
              />
              Remember my name for future meetings
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={dontConnectAudio}
                onChange={(e) => setDontConnectAudio(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0B5CFF] focus:ring-[#0B5CFF]"
              />
              Don&apos;t connect to audio
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={turnOffVideo}
                onChange={(e) => setTurnOffVideo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0B5CFF] focus:ring-[#0B5CFF]"
              />
              Turn off my video
            </label>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#0B5CFF] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#094ed6] disabled:opacity-60"
            >
              {submitting ? "Joining..." : "Join"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
