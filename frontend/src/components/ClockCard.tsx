"use client";

import React, { useEffect, useState } from "react";

export default function ClockCard() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const timeStr = now
    ? now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
    : "--:--";

  const dateStr = now
    ? now.toLocaleDateString([], {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "";

  return (
    <div className="text-center select-none">
      <div className="text-4xl sm:text-[42px] font-semibold tracking-tight text-slate-900 leading-none">
        {timeStr}
      </div>
      <p className="mt-1.5 text-sm text-slate-500 min-h-[20px]">{dateStr}</p>
    </div>
  );
}
