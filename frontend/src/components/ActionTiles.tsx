"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, Check, ChevronDown, MonitorUp, Plus, Video } from "lucide-react";

interface ActionTilesProps {
  onNewMeeting: (opts: { video: boolean; muted: boolean }) => void;
  onOpenJoin: () => void;
  onOpenSchedule: () => void;
  creating?: boolean;
}

export default function ActionTiles({
  onNewMeeting,
  onOpenJoin,
  onOpenSchedule,
  creating = false,
}: ActionTilesProps) {
  const [startWithVideo, setStartWithVideo] = useState(true);
  const [startMuted, setStartMuted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div className="grid grid-cols-4 gap-3 sm:gap-8 w-full max-w-md sm:max-w-none sm:flex sm:items-start sm:justify-center">
      <div className="relative flex flex-col items-center gap-2" ref={menuRef}>
        <button
          type="button"
          onClick={() => onNewMeeting({ video: startWithVideo, muted: startMuted })}
          disabled={creating}
          className="group focus:outline-none disabled:opacity-60"
        >
          <div className="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-[18px] bg-[#FF742E] group-hover:bg-[#F2651D] shadow-xs flex items-center justify-center text-white transition transform group-active:scale-95">
            <Video className="w-6 h-6 fill-white" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="text-xs font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-0.5 rounded px-1 py-0.5 hover:bg-slate-100 transition"
        >
          {creating ? "Starting..." : "New meeting"}
          <ChevronDown className="w-3 h-3 text-slate-500" />
        </button>

        {menuOpen && (
          <div className="absolute top-[86px] left-0 sm:left-1/2 sm:-translate-x-1/2 z-30 w-52 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl text-xs">
            <button
              type="button"
              onClick={() => setStartWithVideo((v) => !v)}
              className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center justify-between"
            >
              <span>Start with video</span>
              <span
                className={`w-4 h-4 rounded flex items-center justify-center border ${
                  startWithVideo
                    ? "bg-[#0B5CFF] border-[#0B5CFF] text-white"
                    : "border-slate-300"
                }`}
              >
                {startWithVideo && <Check className="w-3 h-3" />}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setStartMuted((v) => !v)}
              className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center justify-between"
            >
              <span>Start muted</span>
              <span
                className={`w-4 h-4 rounded flex items-center justify-center border ${
                  startMuted
                    ? "bg-[#0B5CFF] border-[#0B5CFF] text-white"
                    : "border-slate-300"
                }`}
              >
                {startMuted && <Check className="w-3 h-3" />}
              </span>
            </button>
            <div className="my-1 border-t border-slate-100" />
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNewMeeting({ video: startWithVideo, muted: startMuted });
              }}
              className="w-full px-3 py-2 text-left font-semibold text-[#0B5CFF] hover:bg-slate-50"
            >
              Start meeting now
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenJoin}
        className="group flex flex-col items-center gap-2 focus:outline-none"
      >
        <div className="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-[18px] bg-[#0B5CFF] group-hover:bg-[#004EEB] shadow-xs flex items-center justify-center text-white transition transform group-active:scale-95">
          <Plus className="w-7 h-7 stroke-[2.5]" />
        </div>
        <span className="text-xs font-medium text-slate-700">Join</span>
      </button>

      <button
        type="button"
        onClick={onOpenSchedule}
        className="group flex flex-col items-center gap-2 focus:outline-none"
      >
        <div className="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-[18px] bg-[#0B5CFF] group-hover:bg-[#004EEB] shadow-xs flex items-center justify-center text-white transition transform group-active:scale-95">
          <Calendar className="w-6 h-6" />
        </div>
        <span className="text-xs font-medium text-slate-700">Schedule</span>
      </button>

      <button
        type="button"
        onClick={onOpenJoin}
        className="group flex flex-col items-center gap-2 focus:outline-none"
      >
        <div className="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-[18px] bg-[#0B5CFF] group-hover:bg-[#004EEB] shadow-xs flex items-center justify-center text-white transition transform group-active:scale-95">
          <MonitorUp className="w-6 h-6" />
        </div>
        <span className="text-xs font-medium text-slate-700">Share screen</span>
      </button>
    </div>
  );
}
