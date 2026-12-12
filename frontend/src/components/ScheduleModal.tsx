"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { formatMeetingCode, getInviteUrl, markHostedMeeting, meetingsApi } from "@/lib/api";
import { Meeting } from "@/lib/types";

interface ScheduleModalProps {
  open: boolean;
  onClose: () => void;
  onScheduled: (meeting: Meeting) => void;
}

function defaultDateTimeLocal(): string {
  const d = new Date(Date.now() + 30 * 60_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function ScheduleModal({ open, onClose, onScheduled }: ScheduleModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [created, setCreated] = useState<Meeting | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle("");
      setDescription("");
      setScheduledAt(defaultDateTimeLocal());
      setDurationMinutes(30);
      setCreated(null);
      setCopied(false);
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Meeting topic is required.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const meeting = await meetingsApi.schedule({
        title: title.trim(),
        description: description.trim(),
        scheduled_at: new Date(scheduledAt).toISOString(),
        duration_minutes: durationMinutes,
      });
      markHostedMeeting(meeting.meeting_code);
      setCreated(meeting);
      onScheduled(meeting);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule meeting");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!created) return;
    await navigator.clipboard.writeText(getInviteUrl(created.meeting_code));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {created ? "Meeting Scheduled" : "Schedule Meeting"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {created ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-[#F7F9FA] p-4 text-sm">
              <p className="font-semibold text-slate-900">{created.title}</p>
              <p className="mt-1 text-xs text-slate-500">
                Meeting ID: {formatMeetingCode(created.meeting_code)}
              </p>
              <p className="mt-1 truncate text-xs text-slate-500">
                {getInviteUrl(created.meeting_code)}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied!" : "Copy Invite Link"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#0B5CFF] px-5 py-2 text-sm font-semibold text-white hover:bg-[#094ed6]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Topic</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekly Team Sync"
                autoFocus
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0B5CFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Description (optional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Agenda or notes..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0B5CFF] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#0B5CFF] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Duration</label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0B5CFF] focus:outline-none"
                >
                  {[15, 30, 45, 60, 90].map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
              </div>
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
                {submitting ? "Saving..." : "Schedule"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
