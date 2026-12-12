"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

interface CalendarPopoverProps {
  selectedDate: string | null;
  todayKey: string;
  meetingDates: Set<string>;
  onSelectDate: (dateKey: string | null) => void;
  onClose: () => void;
}

function toKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function CalendarPopover({
  selectedDate,
  todayKey,
  meetingDates,
  onSelectDate,
  onClose,
}: CalendarPopoverProps) {
  const initial = selectedDate
    ? new Date(selectedDate + "T00:00:00")
    : todayKey
    ? new Date(todayKey + "T00:00:00")
    : new Date();

  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString([], {
    month: "long",
    year: "numeric",
  });

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = first.getDay();
    const startDate = new Date(viewYear, viewMonth, 1 - startOffset);

    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      return {
        key: toKey(d),
        day: d.getDate(),
        inMonth: d.getMonth() === viewMonth,
      };
    });
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <div className="absolute left-1/2 -translate-x-1/2 top-11 z-30 w-[296px] rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xl select-none">
      {/* Top Caret */}
      <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-white border-l border-t border-slate-200/90" />

      {/* Month & Year Navigation */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-0.5 text-slate-500">
          <button
            type="button"
            onClick={() => setViewYear((y) => y - 1)}
            aria-label="Previous year"
            className="p-1 rounded-md hover:bg-slate-100 hover:text-slate-800"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="p-1 rounded-md hover:bg-slate-100 hover:text-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        <span className="text-sm font-semibold text-slate-900">{monthLabel}</span>

        <div className="flex items-center gap-0.5 text-slate-500">
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="p-1 rounded-md hover:bg-slate-100 hover:text-slate-800"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewYear((y) => y + 1)}
            aria-label="Next year"
            className="p-1 rounded-md hover:bg-slate-100 hover:text-slate-800"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-400 mb-1.5">
        {["S", "M", "T", "W", "T", "F", "S"].map((w, idx) => (
          <div key={idx} className="py-1">
            {w}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {cells.map((c) => {
          const isSelected = selectedDate === c.key;
          const isToday = todayKey === c.key;
          const hasMeeting = meetingDates.has(c.key);

          return (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                onSelectDate(c.key);
                onClose();
              }}
              className="relative flex flex-col items-center justify-center h-9 rounded-full transition"
            >
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition ${
                  isSelected
                    ? "bg-[#0B5CFF] text-white font-semibold"
                    : isToday
                    ? "bg-[#0B5CFF]/10 text-[#0B5CFF] ring-1 ring-[#0B5CFF]/40 font-semibold"
                    : c.inMonth
                    ? "text-slate-800 hover:bg-slate-100"
                    : "text-slate-400 hover:bg-slate-50"
                }`}
              >
                {c.day}
              </span>
              {hasMeeting && !isSelected && (
                <span className="w-1 h-1 rounded-full bg-[#0B5CFF] absolute bottom-0.5" />
              )}
            </button>
          );
        })}
      </div>

      {/* Footer Shortcut */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={() => {
            onSelectDate(todayKey || null);
            onClose();
          }}
          className="font-medium text-slate-600 hover:text-slate-900"
        >
          Jump to Today
        </button>
        <button
          type="button"
          onClick={() => {
            onSelectDate(null);
            onClose();
          }}
          className="font-semibold text-[#0B5CFF] hover:underline"
        >
          Show all dates
        </button>
      </div>
    </div>
  );
}
