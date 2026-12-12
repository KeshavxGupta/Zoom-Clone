"use client";

import React, { useState } from "react";
import {
  Check,
  ChevronUp,
  Heart,
  LayoutGrid,
  Link2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MoreHorizontal,
  Shield,
  UserSquare2,
  Users,
  Video,
  VideoOff,
  XCircle,
} from "lucide-react";

const REACTIONS = ["👍", "👏", "❤️", "😂", "🎉", "✋"];

interface ControlBarProps {
  isMuted: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
  isHost: boolean;
  participantCount: number;
  unreadChatCount: number;
  activePanel: "participants" | "chat" | null;
  viewMode: "gallery" | "speaker";
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onToggleScreenShare: () => void;
  onTogglePanel: (panel: "participants" | "chat") => void;
  onToggleViewMode: () => void;
  onSendReaction: (emoji: string) => void;
  onCopyInvite: () => void;
  onMuteAll: () => void;
  onLeave: () => void;
  onEndMeeting: () => void;
}

export default function ControlBar({
  isMuted,
  isVideoOn,
  isScreenSharing,
  isHost,
  participantCount,
  unreadChatCount,
  activePanel,
  viewMode,
  onToggleMute,
  onToggleVideo,
  onToggleScreenShare,
  onTogglePanel,
  onToggleViewMode,
  onSendReaction,
  onCopyInvite,
  onMuteAll,
  onLeave,
  onEndMeeting,
}: ControlBarProps) {
  const [showReactions, setShowReactions] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showHostTools, setShowHostTools] = useState(false);
  const [showLeaveMenu, setShowLeaveMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopyInvite();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <footer className="relative z-20 flex items-center justify-between gap-2 bg-black px-3 py-2 sm:px-5 select-none">
      {/* Left: Audio & Video */}
      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
            isMuted
              ? "text-rose-400 hover:bg-white/10"
              : "text-zinc-200 hover:bg-white/10"
          }`}
        >
          <span className="inline-flex items-center gap-0.5">
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            <ChevronUp className="hidden sm:inline h-3 w-3 text-zinc-500" />
          </span>
          <span className="hidden sm:inline">{isMuted ? "Unmute" : "Audio"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleVideo}
          className={`flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
            !isVideoOn
              ? "text-rose-400 hover:bg-white/10"
              : "text-zinc-200 hover:bg-white/10"
          }`}
        >
          <span className="inline-flex items-center gap-0.5">
            {isVideoOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
            <ChevronUp className="hidden sm:inline h-3 w-3 text-zinc-500" />
          </span>
          <span className="hidden sm:inline">{isVideoOn ? "Video" : "Start Video"}</span>
        </button>
      </div>

      {/* Center: Participants, Chat, React, Share, Host tools, More */}
      <div className="flex items-center gap-1 sm:gap-2.5">
        <button
          type="button"
          onClick={() => onTogglePanel("participants")}
          className={`relative flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
            activePanel === "participants"
              ? "bg-white/10 text-white"
              : "text-zinc-200 hover:bg-white/10"
          }`}
        >
          <span className="inline-flex items-center gap-1">
            <Users className="h-5 w-5" />
            <span className="text-[11px] text-zinc-300">{participantCount}</span>
            <ChevronUp className="hidden md:inline h-3 w-3 text-zinc-500" />
          </span>
          <span className="hidden md:inline">Participants</span>
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel("chat")}
          className={`relative flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
            activePanel === "chat"
              ? "bg-white/10 text-white"
              : "text-zinc-200 hover:bg-white/10"
          }`}
        >
          <span className="inline-flex items-center gap-0.5">
            <MessageSquare className="h-5 w-5" />
            <ChevronUp className="hidden md:inline h-3 w-3 text-zinc-500" />
          </span>
          <span className="hidden md:inline">Chat</span>
          {unreadChatCount > 0 && (
            <span className="absolute right-1.5 top-1 rounded-full bg-[#0B5CFF] px-1.5 text-[10px] font-semibold text-white">
              {unreadChatCount}
            </span>
          )}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowReactions((v) => !v);
              setShowMore(false);
              setShowLeaveMenu(false);
            }}
            className="flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/10 transition"
          >
            <span className="inline-flex items-center gap-0.5">
              <Heart className="h-5 w-5" />
              <ChevronUp className="hidden md:inline h-3 w-3 text-zinc-500" />
            </span>
            <span className="hidden md:inline">React</span>
          </button>

          {showReactions && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-xl border border-white/15 bg-[#1C1D21] p-1.5 shadow-xl">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onSendReaction(emoji);
                    setShowReactions(false);
                  }}
                  className="rounded-lg p-1.5 text-lg hover:bg-white/10 transition"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleScreenShare}
          className={`flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
            isScreenSharing
              ? "bg-rose-500/20 text-rose-400 hover:bg-rose-500/30"
              : "text-emerald-400 hover:bg-white/10"
          }`}
        >
          <span className="inline-flex items-center gap-0.5">
            <MonitorUp className="h-5 w-5" />
            <ChevronUp className="hidden md:inline h-3 w-3 text-zinc-500" />
          </span>
          <span className="hidden md:inline">
            {isScreenSharing ? "Stop Share" : "Share"}
          </span>
        </button>

        {isHost && (
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => {
                setShowHostTools((v) => !v);
                setShowReactions(false);
                setShowMore(false);
                setShowLeaveMenu(false);
              }}
              className="flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/10 transition"
            >
              <Shield className="h-5 w-5" />
              <span className="hidden md:inline">Host tools</span>
            </button>

            {showHostTools && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-52 rounded-xl border border-white/15 bg-[#1C1D21] p-1.5 shadow-xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onMuteAll();
                    setShowHostTools(false);
                  }}
                  className="w-full rounded-lg px-3 py-2 text-left font-medium text-zinc-200 hover:bg-white/10 flex items-center gap-2"
                >
                  <MicOff className="h-4 w-4 text-rose-400" />
                  Mute All Participants
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTogglePanel("participants");
                    setShowHostTools(false);
                  }}
                  className="w-full rounded-lg px-3 py-2 text-left font-medium text-zinc-200 hover:bg-white/10 flex items-center gap-2"
                >
                  <Users className="h-4 w-4" />
                  Manage Participants
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCopy();
                    setShowHostTools(false);
                  }}
                  className="w-full rounded-lg px-3 py-2 text-left font-medium text-zinc-200 hover:bg-white/10 flex items-center gap-2"
                >
                  <Link2 className="h-4 w-4" />
                  Copy Invite Link
                </button>
              </div>
            )}
          </div>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowMore((v) => !v);
              setShowReactions(false);
              setShowLeaveMenu(false);
            }}
            className="flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/10 transition"
          >
            <MoreHorizontal className="h-5 w-5" />
            <span className="hidden md:inline">More</span>
          </button>

          {showMore && (
            <div className="absolute bottom-14 right-0 w-48 rounded-xl border border-white/15 bg-[#1C1D21] p-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  onToggleViewMode();
                  setShowMore(false);
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-white/10 flex items-center gap-2"
              >
                {viewMode === "gallery" ? (
                  <>
                    <UserSquare2 className="h-4 w-4" />
                    Speaker View
                  </>
                ) : (
                  <>
                    <LayoutGrid className="h-4 w-4" />
                    Gallery View
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleCopy();
                  setShowMore(false);
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-white/10 flex items-center gap-2"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    Invite Copied
                  </>
                ) : (
                  <>
                    <Link2 className="h-4 w-4" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: End / Leave */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            if (isHost) {
              setShowLeaveMenu((v) => !v);
              setShowReactions(false);
              setShowMore(false);
            } else {
              onLeave();
            }
          }}
          className="flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-medium text-rose-500 hover:bg-white/10 transition"
        >
          <XCircle className="h-5 w-5" />
          <span className="hidden sm:inline">{isHost ? "End" : "Leave"}</span>
        </button>

        {isHost && showLeaveMenu && (
          <div className="absolute bottom-14 right-0 w-48 rounded-xl border border-white/15 bg-[#1C1D21] p-1.5 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setShowLeaveMenu(false);
                onEndMeeting();
              }}
              className="w-full rounded-lg bg-[#EF4444] px-3 py-2 text-left text-xs font-semibold text-white hover:bg-[#DC2626] transition"
            >
              End Meeting for All
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLeaveMenu(false);
                onLeave();
              }}
              className="mt-1 w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
            >
              Leave Meeting
            </button>
          </div>
        )}
      </div>
    </footer>
  );
}
