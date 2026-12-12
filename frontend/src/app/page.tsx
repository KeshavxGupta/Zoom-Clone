"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Home,
  MoreHorizontal,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Umbrella,
  Video,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Sidebar, { NavTab } from "@/components/Sidebar";
import ActionTiles from "@/components/ActionTiles";
import ClockCard from "@/components/ClockCard";
import JoinModal from "@/components/JoinModal";
import ScheduleModal from "@/components/ScheduleModal";
import AuthModal from "@/components/AuthModal";
import CalendarPopover from "@/components/CalendarPopover";
import SettingsModal from "@/components/SettingsModal";
import { useAuth } from "@/context/AuthContext";
import {
  formatMeetingCode,
  getInviteUrl,
  markHostedMeeting,
  meetingsApi,
} from "@/lib/api";
import { Meeting } from "@/lib/types";

function toDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [meetingListTab, setMeetingListTab] = useState<"upcoming" | "recent">("upcoming");
  const [searchQuery, setSearchQuery] = useState("");
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Agenda date picker & three-dot filter menu
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [showLive, setShowLive] = useState(true);
  const [todayKey, setTodayKey] = useState("");
  const [openCardCode, setOpenCardCode] = useState<string | null>(null);

  const [joinOpen, setJoinOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const calendarRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTodayKey(toDateKey(new Date()));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCalendarOpen(false);
        setMoreMenuOpen(false);
        setOpenCardCode(null);
        setJoinOpen(false);
        setScheduleOpen(false);
        setAuthOpen(false);
        setSettingsOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target as Node)) {
        setCalendarOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const loadMeetings = useCallback(async (q?: string) => {
    try {
      const data = await meetingsApi.list(q ? { q } : undefined);
      setMeetings(data);
    } catch {
      // Handled gracefully if backend is offline.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMeetings(searchQuery.trim() || undefined);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, loadMeetings]);

  const filteredBase = useMemo(() => {
    return meetings.filter((m) => {
      if (onlyMine && user && m.host_id !== user.id) return false;
      if (!showLive && m.status === "live") return false;
      if (selectedDate) {
        const mKey = toDateKey(new Date(m.scheduled_at));
        if (mKey !== selectedDate) return false;
      }
      return true;
    });
  }, [meetings, onlyMine, showLive, selectedDate, user]);

  const upcomingMeetings = useMemo(
    () => filteredBase.filter((m) => m.status === "scheduled" || m.status === "live"),
    [filteredBase]
  );
  const recentMeetings = useMemo(
    () => filteredBase.filter((m) => m.status === "ended"),
    [filteredBase]
  );

  const visibleMeetings =
    meetingListTab === "upcoming" ? upcomingMeetings : recentMeetings;

  const meetingDates = useMemo(() => {
    const set = new Set<string>();
    meetings.forEach((m) => set.add(toDateKey(new Date(m.scheduled_at))));
    return set;
  }, [meetings]);

  const dateHeaderLabel = useMemo(() => {
    if (!selectedDate) {
      return todayKey
        ? `Today, ${new Date(todayKey + "T00:00:00").toLocaleDateString([], {
            month: "short",
            day: "numeric",
          })}`
        : "Today";
    }
    const label = new Date(selectedDate + "T00:00:00").toLocaleDateString([], {
      month: "short",
      day: "numeric",
    });
    return selectedDate === todayKey ? `Today, ${label}` : label;
  }, [selectedDate, todayKey]);

  const shiftSelectedDate = (days: number) => {
    const base = selectedDate ? new Date(selectedDate + "T00:00:00") : new Date();
    base.setDate(base.getDate() + days);
    setSelectedDate(toDateKey(base));
  };

  const handleNewMeeting = async (opts = { video: true, muted: false }) => {
    setCreating(true);
    try {
      const m = await meetingsApi.instant(`${user?.name || "My"}'s Instant Meeting`);
      markHostedMeeting(m.meeting_code);
      router.push(
        `/meeting/${m.meeting_code}?name=${encodeURIComponent(
          user?.name || "Host"
        )}&joined=1&video=${opts.video ? "1" : "0"}&muted=${opts.muted ? "1" : "0"}`
      );
    } finally {
      setCreating(false);
    }
  };

  const handleStartOrJoin = async (m: Meeting) => {
    if (m.status === "scheduled") {
      await meetingsApi.start(m.meeting_code).catch(() => {});
    }
    if (!user || user.id === m.host_id) {
      markHostedMeeting(m.meeting_code);
    }
    router.push(
      `/meeting/${m.meeting_code}?name=${encodeURIComponent(user?.name || "Host")}&joined=1`
    );
  };

  const handleCopyInvite = async (code: string) => {
    await navigator.clipboard.writeText(getInviteUrl(code));
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleDelete = async (code: string) => {
    await meetingsApi.remove(code);
    setMeetings((prev) => prev.filter((m) => m.meeting_code !== code));
  };

  const formatTimeRange = (iso: string, durationMinutes: number) => {
    const start = new Date(iso);
    const end = new Date(start.getTime() + durationMinutes * 60_000);
    const fmt = (d: Date) =>
      d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    return `${fmt(start)} - ${fmt(end)}`;
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="h-screen overflow-hidden bg-[#ECEFF3] flex flex-col">
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onGoHome={() => setActiveTab("home")}
        onOpenSchedule={() => setScheduleOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onTabChange={(t) => {
            setActiveTab(t);
            if (t === "meetings") setMeetingListTab("upcoming");
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="flex-1 bg-white sm:rounded-tl-2xl border-t border-l border-slate-200/80 overflow-y-auto">
          {activeTab === "home" ? (
            <div className="max-w-3xl mx-auto px-4 sm:px-8 py-5 sm:py-6 flex flex-col items-center gap-5">
              <ClockCard />

              <ActionTiles
                onNewMeeting={handleNewMeeting}
                onOpenJoin={() => setJoinOpen(true)}
                onOpenSchedule={() => setScheduleOpen(true)}
                creating={creating}
              />

              {/* Centered Zoom Workplace Agenda Card */}
              <div className="w-full max-w-[480px] bg-white rounded-2xl border border-slate-200 shadow-xs relative">
                <div className="px-4 py-3 border-b border-slate-100 bg-[#F7F9FC] rounded-t-2xl flex items-center justify-between relative">
                  <button
                    type="button"
                    onClick={() => setScheduleOpen(true)}
                    title="Schedule a meeting"
                    className="p-1 rounded-md text-slate-600 hover:bg-slate-100 transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  {/* Date Header -> Opens Calendar Popover */}
                  <div className="relative" ref={calendarRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarOpen((v) => !v);
                        setMoreMenuOpen(false);
                      }}
                      className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1 hover:text-[#0B5CFF] transition px-2 py-1 rounded-lg hover:bg-slate-50"
                    >
                      {dateHeaderLabel}
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                    </button>

                    {calendarOpen && (
                      <CalendarPopover
                        selectedDate={selectedDate}
                        todayKey={todayKey}
                        meetingDates={meetingDates}
                        onSelectDate={setSelectedDate}
                        onClose={() => setCalendarOpen(false)}
                      />
                    )}
                  </div>

                  {/* Three-dots Filter & View Menu */}
                  <div className="relative" ref={moreMenuRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen((v) => !v);
                        setCalendarOpen(false);
                      }}
                      title="Filter & options"
                      className="p-1 rounded-md text-slate-500 hover:bg-slate-100 transition"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {moreMenuOpen && (
                      <div className="absolute right-0 top-8 z-30 w-60 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl text-xs">
                        <div className="px-3 py-1 text-[11px] font-medium text-slate-400">
                          View
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDate(todayKey || null);
                            setMoreMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center justify-between"
                        >
                          <span>Today only</span>
                          {selectedDate === todayKey && <Check className="w-3.5 h-3.5 text-slate-700" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDate(null);
                            setMoreMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center justify-between"
                        >
                          <span>All dates (Agenda)</span>
                          {!selectedDate && <Check className="w-3.5 h-3.5 text-slate-700" />}
                        </button>

                        <div className="my-1 border-t border-slate-100" />
                        <div className="px-3 py-1 text-[11px] font-medium text-slate-400">
                          Filter by
                        </div>
                        <button
                          type="button"
                          onClick={() => setOnlyMine((v) => !v)}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center justify-between"
                        >
                          <span>Hosted by you</span>
                          {onlyMine && <Check className="w-3.5 h-3.5 text-[#0B5CFF]" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLive((v) => !v)}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center justify-between"
                        >
                          <span>Show live instant meetings</span>
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border ${
                              showLive
                                ? "bg-[#0B5CFF] border-[#0B5CFF] text-white"
                                : "border-slate-300"
                            }`}
                          >
                            {showLive && <Check className="w-3 h-3" />}
                          </span>
                        </button>

                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          onClick={() => {
                            loadMeetings(searchQuery.trim() || undefined);
                            setMoreMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                          Refresh
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMeetingListTab("upcoming")}
                      className={`px-2.5 py-1 rounded-lg border font-medium inline-flex items-center gap-1.5 transition ${
                        meetingListTab === "upcoming"
                          ? "border-slate-300 bg-white text-slate-800 shadow-2xs"
                          : "border-transparent text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Upcoming ({upcomingMeetings.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMeetingListTab("recent")}
                      className={`px-2.5 py-1 rounded-lg border font-medium inline-flex items-center gap-1.5 transition ${
                        meetingListTab === "recent"
                          ? "border-slate-300 bg-white text-slate-800 shadow-2xs"
                          : "border-transparent text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Recent ({recentMeetings.length})
                    </button>
                  </div>

                  <div className="flex items-center gap-1 text-slate-500">
                    <button
                      type="button"
                      onClick={() => shiftSelectedDate(-1)}
                      title="Previous day"
                      className="p-1 rounded hover:bg-slate-100"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftSelectedDate(1)}
                      title="Next day"
                      className="p-1 rounded hover:bg-slate-100"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-3 space-y-2 max-h-[250px] overflow-y-auto">
                  {loading ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      Loading meetings...
                    </div>
                  ) : visibleMeetings.length === 0 ? (
                    <div className="py-6 px-6 flex flex-col items-center text-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                        <Umbrella className="w-6 h-6" />
                      </div>
                      <p className="text-sm text-slate-600 font-medium">
                        {selectedDate
                          ? `No meetings on ${dateHeaderLabel}.`
                          : meetingListTab === "upcoming"
                          ? "No meetings scheduled."
                          : "No recent meetings."}
                      </p>
                      <div className="flex items-center gap-3">
                        {selectedDate && (
                          <button
                            type="button"
                            onClick={() => setSelectedDate(null)}
                            className="text-xs font-medium text-slate-500 hover:underline"
                          >
                            Show all dates
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setScheduleOpen(true)}
                          className="text-xs font-semibold text-[#0B5CFF] hover:underline inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Schedule a meeting
                        </button>
                      </div>
                    </div>
                  ) : (
                    visibleMeetings.map((m) => (
                      <div
                        key={m.id}
                        className="p-3.5 rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-2xs transition flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Video className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {m.title}
                            </p>
                            {m.status === "live" && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-semibold">
                                LIVE
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 pl-5">
                            {new Date(m.scheduled_at).toLocaleDateString([], {
                              month: "short",
                              day: "numeric",
                            })}{" "}
                            · {formatTimeRange(m.scheduled_at, m.duration_minutes)}
                          </p>
                          <p className="text-xs text-slate-500 pl-5">
                            Host: {m.host_name} · ID{" "}
                            <span className="font-mono">{formatMeetingCode(m.meeting_code)}</span>
                          </p>
                        </div>

                        <div className="flex flex-col items-end justify-between gap-2 shrink-0 self-stretch">
                          {m.status !== "ended" ? (
                            <button
                              type="button"
                              onClick={() => handleStartOrJoin(m)}
                              className="px-3 py-1 rounded-lg bg-[#0B5CFF] hover:bg-[#004EEB] text-white text-xs font-semibold transition"
                            >
                              {m.status === "live" ? "Join" : "Start"}
                            </button>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[11px] font-medium">
                              Ended
                            </span>
                          )}

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenCardCode((prev) =>
                                  prev === m.meeting_code ? null : m.meeting_code
                                )
                              }
                              title="Meeting actions"
                              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>

                            {openCardCode === m.meeting_code && (
                              <div
                                onMouseLeave={() => setOpenCardCode(null)}
                                className="absolute right-0 bottom-7 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl text-xs"
                              >
                                {m.status !== "ended" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleCopyInvite(m.meeting_code);
                                      setOpenCardCode(null);
                                    }}
                                    className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    {copiedCode === m.meeting_code ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                                    )}
                                    {copiedCode === m.meeting_code ? "Copied!" : "Copy Invite Link"}
                                  </button>
                                )}
                                {user?.id === m.host_id && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenCardCode(null);
                                      handleDelete(m.meeting_code);
                                    }}
                                    className="w-full px-3 py-2 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete Meeting
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setMeetingListTab((prev) =>
                        prev === "upcoming" ? "recent" : "upcoming"
                      )
                    }
                    className="text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1"
                  >
                    {meetingListTab === "upcoming" ? "View recent meetings" : "View upcoming meetings"}
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-slate-400">{user?.name || "Alex Morgan"}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold text-slate-900">Meetings</h1>
                  <p className="text-xs text-slate-500">
                    Manage your upcoming and recent meetings
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduleOpen(true)}
                    className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    Schedule
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNewMeeting()}
                    className="px-3 py-2 rounded-lg bg-[#0B5CFF] hover:bg-[#004EEB] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Video className="w-3.5 h-3.5" />
                    New Meeting
                  </button>
                </div>
              </div>

              <div className="flex gap-2 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setMeetingListTab("upcoming")}
                  className={`px-3 py-2 text-sm font-semibold border-b-2 transition ${
                    meetingListTab === "upcoming"
                      ? "border-[#0B5CFF] text-[#0B5CFF]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Upcoming ({upcomingMeetings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMeetingListTab("recent")}
                  className={`px-3 py-2 text-sm font-semibold border-b-2 transition ${
                    meetingListTab === "recent"
                      ? "border-[#0B5CFF] text-[#0B5CFF]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Recent ({recentMeetings.length})
                </button>
              </div>

              <div className="space-y-2.5">
                {visibleMeetings.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{m.title}</h3>
                        {m.status === "live" && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-semibold">
                            LIVE
                          </span>
                        )}
                      </div>
                      {m.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{m.description}</p>
                      )}
                      <p className="text-xs text-slate-500 mt-1">
                        {formatTime(m.scheduled_at)} · {m.duration_minutes} min · ID{" "}
                        <span className="font-mono">{formatMeetingCode(m.meeting_code)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {m.status !== "ended" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartOrJoin(m)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#0B5CFF] hover:bg-[#004EEB] text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Play className="w-3.5 h-3.5" />
                            {m.status === "live" ? "Join" : "Start"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyInvite(m.meeting_code)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            {copiedCode === m.meeting_code ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Invite
                              </>
                            )}
                          </button>
                        </>
                      )}
                      {user?.id === m.host_id && (
                        <button
                          type="button"
                          onClick={() => handleDelete(m.meeting_code)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="sm:hidden bg-white border-t border-slate-200 px-4 py-1.5 flex items-center justify-around">
        <button
          type="button"
          onClick={() => setActiveTab("home")}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium ${
            activeTab === "home" ? "text-[#0B5CFF] bg-[#0B5CFF]/5" : "text-slate-600"
          }`}
        >
          <Home className="w-4 h-4" />
          Home
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("meetings")}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium ${
            activeTab === "meetings" ? "text-[#0B5CFF] bg-[#0B5CFF]/5" : "text-slate-600"
          }`}
        >
          <Video className="w-4 h-4" />
          Meetings
        </button>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium text-slate-600"
        >
          <Settings className="w-4 h-4" />
          Settings
        </button>
      </nav>

      <JoinModal open={joinOpen} onClose={() => setJoinOpen(false)} />
      <ScheduleModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onScheduled={(m) => setMeetings((prev) => [m, ...prev])}
      />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
