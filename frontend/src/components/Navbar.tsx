"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, LogOut, Plus, RotateCcw, Search, User as UserIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onGoHome: () => void;
  onOpenSchedule: () => void;
  onOpenAuth: () => void;
}

export default function Navbar({
  searchQuery,
  onSearchChange,
  onGoHome,
  onOpenSchedule,
  onOpenAuth,
}: NavbarProps) {
  const { user, resetToDemo } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const initials = (user?.name || "A M")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="h-12 bg-[#ECEFF3] px-3 sm:px-4 flex items-center justify-between gap-3 select-none shrink-0">
      <button
        type="button"
        onClick={onGoHome}
        className="flex items-center gap-2 min-w-[104px] text-left rounded-lg px-1 py-0.5 hover:bg-black/5 transition"
      >
        <div className="leading-none">
          <div className="text-[10px] font-bold tracking-tight text-[#0B5CFF]">zoom</div>
          <div className="text-sm font-bold text-slate-900 -mt-0.5">Workplace</div>
        </div>
      </button>

      <div className="flex items-center gap-2 flex-1 max-w-md justify-center">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search (Ctrl+E)"
            className="w-full h-7 px-8 rounded-lg bg-[#DDE2E8] text-xs text-slate-800 text-center focus:text-left placeholder:text-slate-500 placeholder:text-center focus:placeholder:text-left focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0B5CFF]/30 transition"
          />
        </div>

        <button
          type="button"
          onClick={onOpenSchedule}
          title="Schedule meeting"
          className="p-1.5 rounded-lg text-slate-600 hover:bg-black/5 transition"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSchedule}
          title="Schedule Meeting"
          className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-600 hover:bg-black/5 transition"
        >
          <Calendar className="w-4 h-4" />
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="relative flex items-center gap-2 p-0.5 rounded-full hover:ring-2 hover:ring-black/10 transition"
            title={user?.name || "Profile"}
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold"
              style={{ backgroundColor: user?.avatar_color || "#1E293B" }}
            >
              {initials}
            </div>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#ECEFF3] absolute -bottom-0.5 -right-0.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-40">
              <div className="px-4 py-2 border-b border-slate-100">
                <p className="text-sm font-semibold text-slate-900">{user?.name || "Alex Morgan"}</p>
                <p className="text-xs text-slate-500 truncate">{user?.email || "alex@zoomclone.dev"}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenAuth();
                }}
                className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <UserIcon className="w-4 h-4 text-slate-500" />
                Sign In / Switch Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  resetToDemo();
                }}
                className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4 text-[#0B5CFF]" />
                Reset to Demo User
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  resetToDemo();
                }}
                className="w-full px-4 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
