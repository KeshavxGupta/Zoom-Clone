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
  const [showMobileSheet, setShowMobileSheet] = useState(false);
  const [showHostTools, setShowHostTools] = useState(false);
  const [showLeaveMenu, setShowLeaveMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopyInvite();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      {/* Mobile 5-Button Zoom Bar */}
      <footer className="relative z-20 flex sm:hidden items-center justify-around bg-black px-2 py-2 border-t border-white/10 select-none">
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex flex-col items-center gap-1 px-2 py-1 text-[11px] font-medium ${
            isMuted ? "text-rose-400" : "text-zinc-200"
          }`}
        >
          {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          <span>{isMuted ? "Unmute" : "Mute"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleVideo}
          className={`flex flex-col items-center gap-1 px-2 py-1 text-[11px] font-medium ${
            !isVideoOn ? "text-rose-400" : "text-zinc-200"
          }`}
        >
          {isVideoOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          <span>{isVideoOn ? "Stop video" : "Start video"}</span>
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel("chat")}
          className={`relative flex flex-col items-center gap-1 px-2 py-1 text-[11px] font-medium ${
            activePanel === "chat" ? "text-[#0B5CFF]" : "text-zinc-200"
          }`}
        >
          <MessageSquare className="h-5 w-5" />
          <span>Chat</span>
          {unreadChatCount > 0 && (
            <span className="absolute right-1 top-0 rounded-full bg-[#0B5CFF] px-1.5 text-[10px] font-semibold text-white">
              {unreadChatCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setShowMobileSheet(true);
            setShowLeaveMenu(false);
          }}
          className="relative flex flex-col items-center gap-1 px-2 py-1 text-[11px] font-medium text-zinc-200"
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>More</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              if (isHost) {
                setShowLeaveMenu((v) => !v);
                setShowMobileSheet(false);
              } else {
                onLeave();
              }
            }}
            className="flex flex-col items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-500"
          >
            <XCircle className="h-5 w-5" />
            <span>{isHost ? "End" : "Leave"}</span>
          </button>

          {isHost && showLeaveMenu && (
            <div className="absolute bottom-14 right-0 w-48 rounded-xl border border-white/15 bg-[#1C1D21] p-1.5 shadow-xl z-40">
              <button
                type="button"
                onClick={() => {
                  setShowLeaveMenu(false);
                  onEndMeeting();
                }}
                className="w-full rounded-lg bg-[#EF4444] px-3 py-2 text-left text-xs font-semibold text-white"
              >
                End Meeting for All
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLeaveMenu(false);
                  onLeave();
                }}
                className="mt-1 w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-white/10"
              >
                Leave Meeting
              </button>
            </div>
          )}
        </div>
      </footer>

      {/* Mobile Zoom Bottom Sheet */}
      {showMobileSheet && (
        <div
          onClick={() => setShowMobileSheet(false)}
          className="fixed inset-0 z-40 flex items-end bg-black/60 sm:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl bg-[#1C1D21] border-t border-white/10 px-4 pt-3 pb-6 space-y-5"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-zinc-600" />

            {/* Raise Hand & Quick Reactions */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onSendReaction("✋");
                  setShowMobileSheet(false);
                }}
                className="flex items-center gap-2 rounded-full bg-[#2A2C32] px-4 py-2 text-xs font-medium text-white"
              >
                <span>✋</span>
                <span>Raise hand</span>
              </button>
              <div className="flex items-center gap-2">
                {["🎉", "👍", "❤️", "😂"].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onSendReaction(emoji);
                      setShowMobileSheet(false);
                    }}
                    className="h-9 w-9 rounded-full bg-[#2A2C32] flex items-center justify-center text-base"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* 3-Column Action Grid */}
            <div className="grid grid-cols-3 gap-4 text-center text-xs text-zinc-200">
              <button
                type="button"
                onClick={() => {
                  onTogglePanel("participants");
                  setShowMobileSheet(false);
                }}
                className="relative flex flex-col items-center gap-1.5 py-2 rounded-xl active:bg-white/10"
              >
                <Users className="h-6 w-6" />
                <span>Participants ({participantCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleScreenShare();
                  setShowMobileSheet(false);
                }}
                className={`flex flex-col items-center gap-1.5 py-2 rounded-xl active:bg-white/10 ${
                  isScreenSharing ? "text-rose-400" : ""
                }`}
              >
                <MonitorUp className="h-6 w-6" />
                <span>{isScreenSharing ? "Stop share" : "Start share"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleViewMode();
                  setShowMobileSheet(false);
                }}
                className="flex flex-col items-center gap-1.5 py-2 rounded-xl active:bg-white/10"
              >
                {viewMode === "gallery" ? (
                  <UserSquare2 className="h-6 w-6" />
                ) : (
                  <LayoutGrid className="h-6 w-6" />
                )}
                <span>{viewMode === "gallery" ? "Speaker view" : "Gallery view"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleCopy();
                  setShowMobileSheet(false);
                }}
                className="flex flex-col items-center gap-1.5 py-2 rounded-xl active:bg-white/10"
              >
                {copied ? <Check className="h-6 w-6 text-emerald-400" /> : <Link2 className="h-6 w-6" />}
                <span>{copied ? "Copied!" : "Copy invite"}</span>
              </button>

              {isHost && (
                <button
                  type="button"
                  onClick={() => {
                    onMuteAll();
                    setShowMobileSheet(false);
                  }}
                  className="flex flex-col items-center gap-1.5 py-2 rounded-xl active:bg-white/10"
                >
                  <Shield className="h-6 w-6 text-rose-400" />
                  <span>Mute all</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Zoom Bar */}
      <footer className="relative z-20 hidden sm:flex items-center justify-between gap-2 bg-black px-3 py-2 sm:px-5 select-none">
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
    </>
  );
}
