"use client";

import React from "react";
import { Home, Settings, Video } from "lucide-react";

export type NavTab = "home" | "meetings";

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenSettings: () => void;
}

export default function Sidebar({ activeTab, onTabChange, onOpenSettings }: SidebarProps) {
  const items: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "home", label: "Home", icon: <Home className="w-5 h-5" /> },
    { id: "meetings", label: "Meetings", icon: <Video className="w-5 h-5" /> },
  ];

  return (
    <aside className="hidden sm:flex flex-col items-center justify-between w-[84px] bg-[#ECEFF3] py-2.5 px-2 shrink-0 select-none">
      <nav className="flex flex-col items-center gap-1.5 w-full">
        {items.map((item) => {
          const isActive = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`w-full py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition ${
                isActive
                  ? "bg-white text-[#0B5CFF] shadow-xs"
                  : "text-slate-600 hover:bg-black/5"
              }`}
            >
              {item.icon}
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={onOpenSettings}
        className="w-full py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 text-slate-600 hover:bg-black/5 transition"
      >
        <Settings className="w-5 h-5" />
        <span className="text-[11px] font-medium leading-none">Settings</span>
      </button>
    </aside>
  );
}
