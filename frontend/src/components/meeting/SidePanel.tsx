"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Send,
  Shield,
  UserX,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { ChatMessage, RoomPeer } from "@/lib/types";

interface SidePanelProps {
  activeTab: "participants" | "chat";
  onTabChange: (tab: "participants" | "chat") => void;
  onClose: () => void;
  localName: string;
  localMuted: boolean;
  localVideoOn: boolean;
  isLocalHost: boolean;
  peers: RoomPeer[];
  messages: ChatMessage[];
  onSendChat: (content: string) => void;
  onCopyInvite: () => void;
  onMuteAll: () => void;
  onMutePeer: (peerId: string) => void;
  onRemovePeer: (peerId: string) => void;
}

export default function SidePanel({
  activeTab,
  onTabChange,
  onClose,
  localName,
  localMuted,
  localVideoOn,
  isLocalHost,
  peers,
  messages,
  onSendChat,
  onCopyInvite,
  onMuteAll,
  onMutePeer,
  onRemovePeer,
}: SidePanelProps) {
  const [draft, setDraft] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTab === "chat") {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, activeTab]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setDraft("");
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-30 flex w-full flex-col border-l border-white/10 bg-[#16171A] sm:static sm:w-80 lg:w-96 shrink-0">
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
        <div className="flex items-center gap-1 rounded-lg bg-[#0E0F12] p-1">
          <button
            type="button"
            onClick={() => onTabChange("participants")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "participants"
                ? "bg-[#0B5CFF] text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Participants ({peers.length + 1})
          </button>
          <button
            type="button"
            onClick={() => onTabChange("chat")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "chat"
                ? "bg-[#0B5CFF] text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Chat
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Close panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Participants Tab */}
      {activeTab === "participants" && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {/* Local User */}
            <div className="flex items-center justify-between rounded-lg px-2.5 py-2 hover:bg-white/5 transition">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-7 w-7 rounded-lg bg-[#0B5CFF]/25 border border-[#0B5CFF]/40 flex items-center justify-center text-[11px] font-semibold text-white shrink-0">
                  {(localName || "Y")[0]?.toUpperCase()}
                </div>
                <span className="truncate text-xs sm:text-sm font-medium text-zinc-100">
                  {localName} ({isLocalHost ? "Host, me" : "me"})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {localMuted ? (
                  <MicOff className="h-4 w-4 text-[#EF4444]" />
                ) : (
                  <Mic className="h-4 w-4 text-zinc-400" />
                )}
                {localVideoOn ? (
                  <Video className="h-4 w-4 text-zinc-400" />
                ) : (
                  <VideoOff className="h-4 w-4 text-[#EF4444]" />
                )}
              </div>
            </div>

            {/* Remote Peers */}
            {peers.map((peer) => (
              <div
                key={peer.peer_id}
                className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-white/5 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-7 w-7 rounded-lg bg-zinc-800 border border-white/10 flex items-center justify-center text-[11px] font-semibold text-zinc-200 shrink-0">
                    {(peer.display_name || "G")[0]?.toUpperCase()}
                  </div>
                  <span className="truncate text-xs sm:text-sm text-zinc-100">
                    {peer.display_name}
                    {peer.is_host ? " (Host)" : ""}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isLocalHost && !peer.is_muted && (
                    <button
                      type="button"
                      onClick={() => onMutePeer(peer.peer_id)}
                      className="rounded-md px-2 py-1 text-[11px] font-medium bg-white/10 text-zinc-200 hover:bg-white/20"
                    >
                      Mute
                    </button>
                  )}
                  {isLocalHost && (
                    <button
                      type="button"
                      onClick={() => onRemovePeer(peer.peer_id)}
                      className="rounded-md p-1 text-zinc-400 hover:bg-[#EF4444]/20 hover:text-[#EF4444]"
                      title="Remove participant"
                    >
                      <UserX className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {peer.is_muted ? (
                    <MicOff className="h-4 w-4 text-[#EF4444]" />
                  ) : (
                    <Mic className="h-4 w-4 text-zinc-400" />
                  )}
                  {peer.is_video_on ? (
                    <Video className="h-4 w-4 text-zinc-400" />
                  ) : (
                    <VideoOff className="h-4 w-4 text-[#EF4444]" />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-white/10 p-3 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onCopyInvite();
                setInviteCopied(true);
                setTimeout(() => setInviteCopied(false), 2000);
              }}
              className="rounded-full bg-[#24262B] hover:bg-[#2E3138] px-5 py-2 text-xs font-medium text-white transition"
            >
              {inviteCopied ? "Copied!" : "Invite"}
            </button>
            {isLocalHost && (
              <button
                type="button"
                onClick={onMuteAll}
                className="rounded-full bg-[#24262B] hover:bg-[#2E3138] px-5 py-2 text-xs font-medium text-white transition"
              >
                Mute all
              </button>
            )}
          </div>
        </div>
      )}

      {/* Chat Tab */}
      {activeTab === "chat" && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">
                No messages yet. Say hello!
              </p>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0B5CFF]">
                      {msg.sender_name}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      {new Date(msg.sent_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="rounded-lg bg-[#1A1A1A] px-3 py-2 text-sm text-zinc-100 break-words">
                    {msg.content}
                  </p>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/10 p-3"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 rounded-lg border border-white/10 bg-[#1A1A1A] px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-[#0B5CFF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="rounded-lg bg-[#0B5CFF] p-2 text-white transition hover:bg-blue-600 disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </aside>
  );
}
