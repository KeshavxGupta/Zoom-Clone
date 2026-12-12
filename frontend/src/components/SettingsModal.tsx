"use client";

import React, { useEffect, useRef, useState } from "react";
import { Moon, Sun, User, Video, VideoOff, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export default function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<"profile" | "av">("profile");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [testing, setTesting] = useState(false);
  const [avError, setAvError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (open && typeof document !== "undefined") {
      const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      setTheme(current);
    }
  }, [open]);

  const applyTheme = (next: "light" | "dark") => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("zoom_clone_theme", next);
  };

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setTesting(false);
  };

  useEffect(() => {
    if (!open || tab !== "av") {
      stopStream();
    }
    return () => stopStream();
  }, [open, tab]);

  if (!open) return null;

  const startTest = async () => {
    setAvError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setTesting(true);
    } catch (err) {
      setAvError(
        err instanceof Error ? err.message : "Could not access camera/microphone"
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-[280px] flex-col sm:flex-row">
          <aside className="border-b border-slate-200 p-3 sm:w-44 sm:border-b-0 sm:border-r">
            <button
              type="button"
              onClick={() => setTab("profile")}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                tab === "profile"
                  ? "bg-blue-50 text-[#0B5CFF]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <User className="h-4 w-4" />
              Profile
            </button>
            <button
              type="button"
              onClick={() => setTab("av")}
              className={`mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                tab === "av"
                  ? "bg-blue-50 text-[#0B5CFF]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Video className="h-4 w-4" />
              Audio &amp; Video
            </button>
          </aside>

          <div className="flex-1 p-6">
            {tab === "profile" ? (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-bold text-white"
                    style={{ backgroundColor: user?.avatar_color || "#0B5CFF" }}
                  >
                    {(user?.name || "D")[0]?.toUpperCase()}
                  </div>
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      {user?.name || "Demo User"}
                    </p>
                    <p className="text-sm text-slate-500">
                      {user?.email || "demo@zoomclone.local"}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#F7F9FA] p-3.5 text-xs text-slate-600">
                  Signed-in profile is used as your default display name when hosting or joining
                  meetings.
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">Appearance</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => applyTheme("light")}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                        theme === "light"
                          ? "border-[#0B5CFF] bg-[#0B5CFF]/10 text-[#0B5CFF]"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Sun className="h-4 w-4" />
                      Light Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTheme("dark")}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                        theme === "dark"
                          ? "border-[#0B5CFF] bg-[#0B5CFF]/10 text-[#0B5CFF]"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Moon className="h-4 w-4" />
                      Dark Mode
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-slate-900">
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`h-full w-full object-cover ${testing ? "block" : "hidden"}`}
                  />
                  {!testing && (
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <VideoOff className="h-8 w-8" />
                      <span className="text-xs">Camera preview off</span>
                    </div>
                  )}
                </div>

                {avError && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    {avError}
                  </p>
                )}

                <div className="flex justify-end">
                  {testing ? (
                    <button
                      type="button"
                      onClick={stopStream}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Stop Test
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startTest}
                      className="rounded-xl bg-[#0B5CFF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094ed6]"
                    >
                      Test Camera &amp; Mic
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
