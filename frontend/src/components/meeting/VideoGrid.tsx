"use client";

import React, { useEffect, useRef, useState } from "react";
import { MicOff, Monitor, Shield } from "lucide-react";
import { RoomPeer } from "@/lib/types";

interface VideoGridProps {
  localName: string;
  localStream: MediaStream | null;
  localMuted: boolean;
  localVideoOn: boolean;
  isLocalHost: boolean;
  isLocalScreenSharing?: boolean;
  peers: RoomPeer[];
  remoteStreams: Record<string, MediaStream>;
  viewMode: "gallery" | "speaker";
}

interface TileData {
  id: string;
  name: string;
  stream: MediaStream | null;
  isMuted: boolean;
  isVideoOn: boolean;
  isHost: boolean;
  isLocal: boolean;
  isScreenSharing?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function VideoTile({
  tile,
  compact = false,
}: {
  tile: TileData;
  compact?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasFrame, setHasFrame] = useState(false);

  const hasLiveVideo =
    !!tile.stream &&
    (tile.isVideoOn || !!tile.isScreenSharing) &&
    tile.stream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled);

  const trackCount = tile.stream?.getTracks().length ?? 0;

  useEffect(() => {
    if (!hasLiveVideo) {
      setHasFrame(false);
    }
  }, [hasLiveVideo]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !tile.stream) return;
    if (el.srcObject !== tile.stream) {
      el.srcObject = tile.stream;
    }
    el.play().catch(() => {});
  }, [tile.stream, hasLiveVideo, trackCount]);

  const showVideo = hasLiveVideo && hasFrame;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-xl bg-[#141518] border border-white/10 ${
        compact ? "h-28 w-44 shrink-0 sm:h-32 sm:w-52" : "h-full w-full min-h-[160px]"
      }`}
    >
      {tile.stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={tile.isLocal}
          onLoadedData={() => {
            if (videoRef.current && videoRef.current.videoWidth > 0) {
              setHasFrame(true);
            }
          }}
          onPlaying={() => {
            if (videoRef.current && videoRef.current.videoWidth > 0) {
              setHasFrame(true);
            }
          }}
          className={`h-full w-full ${
            tile.isScreenSharing ? "object-contain bg-black" : "object-cover"
          } ${tile.isLocal && !tile.isScreenSharing ? "-scale-x-100" : ""} ${
            showVideo ? "block" : "hidden"
          }`}
        />
      )}

      {!showVideo && (
        <div
          className={`flex items-center justify-center rounded-full bg-[#0B5CFF]/20 border border-[#0B5CFF]/40 font-semibold text-white select-none ${
            compact ? "h-12 w-12 text-base" : "h-20 w-20 text-2xl"
          }`}
        >
          {getInitials(tile.name)}
        </div>
      )}

      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 rounded-md bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm max-w-full truncate">
          {tile.isMuted && (
            <MicOff className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
          )}
          {tile.isScreenSharing && (
            <Monitor className="h-3.5 w-3.5 shrink-0 text-[#0B5CFF]" />
          )}
          <span className="truncate">
            {tile.name}
            {tile.isLocal ? " (You)" : ""}
          </span>
          {tile.isHost && (
            <span className="inline-flex items-center gap-0.5 rounded bg-[#0B5CFF] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white shrink-0">
              <Shield className="h-2.5 w-2.5" />
              Host
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function galleryGridClass(count: number): string {
  if (count <= 1) return "grid-cols-1 max-w-4xl mx-auto";
  if (count === 2) return "grid-cols-1 sm:grid-cols-2";
  if (count <= 4) return "grid-cols-1 sm:grid-cols-2";
  if (count <= 6) return "grid-cols-2 lg:grid-cols-3";
  return "grid-cols-2 md:grid-cols-3 xl:grid-cols-4";
}

export default function VideoGrid({
  localName,
  localStream,
  localMuted,
  localVideoOn,
  isLocalHost,
  isLocalScreenSharing = false,
  peers,
  remoteStreams,
  viewMode,
}: VideoGridProps) {
  const tiles: TileData[] = [
    {
      id: "local",
      name: localName,
      stream: localStream,
      isMuted: localMuted,
      isVideoOn: localVideoOn,
      isHost: isLocalHost,
      isLocal: true,
      isScreenSharing: isLocalScreenSharing,
    },
    ...peers.map((p) => ({
      id: p.peer_id,
      name: p.display_name,
      stream: remoteStreams[p.peer_id] ?? null,
      isMuted: p.is_muted,
      isVideoOn: p.is_video_on,
      isHost: p.is_host,
      isLocal: false,
      isScreenSharing: p.is_screen_sharing,
    })),
  ];

  const sharingTile = tiles.find((t) => t.isScreenSharing);

  if (sharingTile || (viewMode === "speaker" && tiles.length > 1)) {
    const mainTile =
      sharingTile ||
      tiles.find((t) => !t.isLocal && !t.isMuted) ||
      tiles.find((t) => !t.isLocal) ||
      tiles[0];
    const stripTiles = tiles.filter((t) => t.id !== mainTile.id);

    return (
      <div className="flex h-full w-full flex-col gap-3 p-3 sm:p-4 overflow-hidden">
        <div className="flex-1 min-h-0">
          <VideoTile tile={mainTile} />
        </div>
        {stripTiles.length > 0 && (
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {stripTiles.map((tile) => (
              <VideoTile key={tile.id} tile={tile} compact />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="h-full w-full p-3 sm:p-4 overflow-y-auto">
      <div
        className={`grid h-full w-full gap-3 auto-rows-fr ${galleryGridClass(
          tiles.length
        )}`}
      >
        {tiles.map((tile) => (
          <VideoTile key={tile.id} tile={tile} />
        ))}
      </div>
    </div>
  );
}
