"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Shield,
  SwitchCamera,
  Video,
  VideoOff,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  formatMeetingCode,
  getInviteUrl,
  isHostedMeeting,
  meetingsApi,
  WS_BASE,
} from "@/lib/api";
import { ChatMessage, Meeting, RoomPeer } from "@/lib/types";
import VideoGrid from "@/components/meeting/VideoGrid";
import ControlBar from "@/components/meeting/ControlBar";
import SidePanel from "@/components/meeting/SidePanel";

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  {
    urls: "turn:openrelay.metered.ca:80",
    username: "openrelayproject",
    credential: "openrelayproject",
  },
  {
    urls: "turn:openrelay.metered.ca:443",
    username: "openrelayproject",
    credential: "openrelayproject",
  },
  {
    urls: "turns:openrelay.metered.ca:443",
    username: "openrelayproject",
    credential: "openrelayproject",
  },
];

async function loadIceConfig(): Promise<RTCConfiguration> {
  const turnUrl = process.env.NEXT_PUBLIC_METERED_TURN_URL;
  if (turnUrl) {
    try {
      const res = await fetch(turnUrl);
      if (res.ok) {
        const servers = (await res.json()) as RTCIceServer[];
        if (Array.isArray(servers) && servers.length > 0) {
          return { iceCandidatePoolSize: 4, iceServers: servers };
        }
      }
    } catch {
      // Fall back to default STUN/TURN servers
    }
  }
  return { iceCandidatePoolSize: 4, iceServers: DEFAULT_ICE_SERVERS };
}

interface FloatingReaction {
  id: string;
  displayName: string;
  emoji: string;
}

async function acquireMedia(
  wantAudio: boolean,
  wantVideo: boolean,
  facingMode: "user" | "environment" = "user"
): Promise<{ stream: MediaStream | null; hasAudio: boolean; hasVideo: boolean }> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return { stream: null, hasAudio: false, hasVideo: false };
  }
  if (wantAudio || wantVideo) {
    try {
      const videoConstraint: boolean | MediaTrackConstraints = wantVideo
        ? {
            facingMode,
            width: { ideal: 480 },
            height: { ideal: 360 },
            frameRate: { ideal: 15, max: 20 },
          }
        : false;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: wantAudio,
        video: videoConstraint,
      });
      return {
        stream,
        hasAudio: stream.getAudioTracks().length > 0,
        hasVideo: stream.getVideoTracks().length > 0,
      };
    } catch {
      // Fall through to audio-only fallback
    }
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });
    return { stream, hasAudio: true, hasVideo: false };
  } catch {
    return { stream: null, hasAudio: false, hasVideo: false };
  }
}

function MeetingRoomInner() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, token } = useAuth();

  const code = params.code;
  const paramJoined = searchParams.get("joined") === "1";
  const paramName = searchParams.get("name");
  const paramMuted = searchParams.get("muted") === "1";
  const paramVideo = searchParams.get("video") !== "0";

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [inRoom, setInRoom] = useState(paramJoined || Boolean(paramName));
  const [joiningLobby, setJoiningLobby] = useState(false);
  const [displayName, setDisplayName] = useState(paramName || "");
  const [isMuted, setIsMuted] = useState(paramMuted);
  const [isVideoOn, setIsVideoOn] = useState(paramVideo);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const [isHost, setIsHost] = useState(false);
  const [peers, setPeers] = useState<RoomPeer[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadChat, setUnreadChat] = useState(0);
  const [activePanel, setActivePanel] = useState<"participants" | "chat" | null>(null);
  const [viewMode, setViewMode] = useState<"gallery" | "speaker">("gallery");
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [showMeetingInfo, setShowMeetingInfo] = useState(false);
  const [showSoloInvite, setShowSoloInvite] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [lobbyStream, setLobbyStream] = useState<MediaStream | null>(null);
  const lobbyVideoRef = useRef<HTMLVideoElement>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcsRef = useRef<Record<string, RTCPeerConnection>>({});
  const iceConfigRef = useRef<RTCConfiguration>({
    iceCandidatePoolSize: 4,
    iceServers: DEFAULT_ICE_SERVERS,
  });
  const remoteStreamsRef = useRef<Record<string, MediaStream>>({});
  const pendingIceRef = useRef<Record<string, RTCIceCandidateInit[]>>({});
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const activePanelRef = useRef<"participants" | "chat" | null>(null);

  useEffect(() => {
    activePanelRef.current = activePanel;
  }, [activePanel]);

  useEffect(() => {
    if (!inRoom) return;
    setElapsedSec(0);
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [inRoom]);

  useEffect(() => {
    if (!displayName) {
      const remembered =
        typeof window !== "undefined"
          ? localStorage.getItem("zoom_clone_remembered_name")
          : null;
      if (remembered) setDisplayName(remembered);
      else if (user?.name) setDisplayName(user.name);
    }
  }, [user?.name, displayName]);

  // Fetch meeting metadata
  useEffect(() => {
    let active = true;
    setLoading(true);
    meetingsApi
      .get(code)
      .then((data) => {
        if (!active) return;
        if (data.status === "ended") {
          setFatalError("This meeting has ended.");
        } else {
          setMeeting(data);
        }
      })
      .catch(() => {
        if (active) setFatalError("Meeting not found or unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  // Pre-join lobby camera preview
  useEffect(() => {
    if (inRoom || loading || fatalError) return;
    let active = true;
    let streamRef: MediaStream | null = null;

    acquireMedia(true, true).then(({ stream }) => {
      if (!active) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef = stream;
      if (stream) {
        stream.getAudioTracks().forEach((t) => (t.enabled = !isMuted));
        stream.getVideoTracks().forEach((t) => (t.enabled = isVideoOn));
      }
      setLobbyStream(stream);
    });

    return () => {
      active = false;
      streamRef?.getTracks().forEach((t) => t.stop());
      setLobbyStream(null);
    };
    // Only acquire once on lobby mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRoom, loading, fatalError]);

  useEffect(() => {
    if (lobbyVideoRef.current && lobbyStream) {
      lobbyVideoRef.current.srcObject = lobbyStream;
    }
  }, [lobbyStream]);

  useEffect(() => {
    if (!lobbyStream) return;
    lobbyStream.getAudioTracks().forEach((t) => (t.enabled = !isMuted));
    lobbyStream.getVideoTracks().forEach((t) => (t.enabled = isVideoOn));
  }, [lobbyStream, isMuted, isVideoOn]);

  const showBanner = useCallback((text: string) => {
    setBanner(text);
    setTimeout(() => setBanner((prev) => (prev === text ? null : prev)), 3500);
  }, []);

  const closePeerConnection = useCallback((peerId: string) => {
    const pc = pcsRef.current[peerId];
    if (pc) {
      pc.close();
      delete pcsRef.current[peerId];
    }
    delete pendingIceRef.current[peerId];
    delete remoteStreamsRef.current[peerId];
    setRemoteStreams((prev) => {
      if (!(peerId in prev)) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string) => {
      if (pcsRef.current[peerId]) return pcsRef.current[peerId];

      const pc = new RTCPeerConnection(iceConfigRef.current);
      pcsRef.current[peerId] = pc;

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }
      if (!stream || stream.getAudioTracks().length === 0) {
        pc.addTransceiver("audio", { direction: "recvonly" });
      }
      if (!stream || stream.getVideoTracks().length === 0) {
        pc.addTransceiver("video", { direction: "recvonly" });
      }

      // If screen sharing is active, replace the video sender track
      const screenTrack = screenStreamRef.current?.getVideoTracks()[0];
      if (screenTrack) {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (videoSender) {
          videoSender.replaceTrack(screenTrack).catch(() => {});
        } else {
          pc.addTrack(screenTrack, screenStreamRef.current!);
        }
      }

      pc.ontrack = (event) => {
        const existing = remoteStreamsRef.current[peerId] || new MediaStream();
        const incoming = event.streams[0];
        if (incoming) {
          incoming.getTracks().forEach((t) => {
            if (!existing.getTracks().some((e) => e.id === t.id)) {
              existing.addTrack(t);
            }
          });
        } else if (!existing.getTracks().some((e) => e.id === event.track.id)) {
          existing.addTrack(event.track);
        }
        remoteStreamsRef.current[peerId] = existing;
        setRemoteStreams((prev) => ({
          ...prev,
          [peerId]: new MediaStream(existing.getTracks()),
        }));
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: "signal",
              target_id: peerId,
              signal_type: "ice-candidate",
              payload: event.candidate.toJSON(),
            })
          );
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === "failed") {
          pc.restartIce();
        }
      };

      return pc;
    },
    []
  );

  const cleanupRoom = useCallback(() => {
    Object.keys(pcsRef.current).forEach((id) => {
      pcsRef.current[id].close();
      delete pcsRef.current[id];
    });
    pendingIceRef.current = {};
    remoteStreamsRef.current = {};
    setRemoteStreams({});
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  // Main in-room media + WebSocket + WebRTC lifecycle
  useEffect(() => {
    if (!inRoom || !meeting) return;
    let active = true;

    (async () => {
      iceConfigRef.current = await loadIceConfig();
      const { stream, hasAudio, hasVideo } = await acquireMedia(true, true);
      if (!active) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      const initialMuted = hasAudio ? isMuted : true;
      const initialVideo = hasVideo ? isVideoOn : false;

      if (stream) {
        stream.getAudioTracks().forEach((t) => (t.enabled = !initialMuted));
        stream.getVideoTracks().forEach((t) => (t.enabled = initialVideo));
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsMuted(initialMuted);
      setIsVideoOn(initialVideo);

      if (!stream) {
        showBanner("Joined without camera/mic (device unavailable or permission denied).");
      }

      const finalName = displayName.trim() || user?.name || "Guest";
      const qs = new URLSearchParams({
        name: finalName,
        muted: String(initialMuted),
        video: String(initialVideo),
      });
      const canActAsHost =
        Boolean(token) &&
        ((user && user.id !== 1) || isHostedMeeting(meeting.meeting_code));
      if (canActAsHost && token) {
        qs.set("token", token);
      }

      const ws = new WebSocket(`${WS_BASE}/ws/meetings/${code}?${qs.toString()}`);
      wsRef.current = ws;

      ws.onmessage = async (event) => {
        const data = JSON.parse(event.data);

        switch (data.type) {
          case "room_state": {
            setIsHost(Boolean(data.is_host));
            const existingPeers: RoomPeer[] = data.peers || [];
            setPeers(existingPeers);
            setMessages(data.messages || []);

            // Newcomer initiates offers to all existing peers
            for (const p of existingPeers) {
              const pc = createPeerConnection(p.peer_id);
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              ws.send(
                JSON.stringify({
                  type: "signal",
                  target_id: p.peer_id,
                  signal_type: "offer",
                  payload: offer,
                })
              );
            }
            break;
          }

          case "peer_joined": {
            const peer: RoomPeer = data.peer;
            setPeers((prev) =>
              prev.some((p) => p.peer_id === peer.peer_id) ? prev : [...prev, peer]
            );
            showBanner(`${peer.display_name} joined the meeting`);
            createPeerConnection(peer.peer_id);
            break;
          }

          case "peer_left": {
            setPeers((prev) => {
              const leaving = prev.find((p) => p.peer_id === data.peer_id);
              if (leaving) showBanner(`${leaving.display_name} left the meeting`);
              return prev.filter((p) => p.peer_id !== data.peer_id);
            });
            closePeerConnection(data.peer_id);
            break;
          }

          case "peer_updated": {
            const updated: RoomPeer = data.peer;
            setPeers((prev) =>
              prev.map((p) => (p.peer_id === updated.peer_id ? updated : p))
            );
            break;
          }

          case "signal": {
            const fromId: string = data.from_id;
            const pc = createPeerConnection(fromId);

            if (data.signal_type === "offer") {
              await pc.setRemoteDescription(new RTCSessionDescription(data.payload));
              const queued = pendingIceRef.current[fromId] || [];
              for (const cand of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              }
              delete pendingIceRef.current[fromId];

              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              ws.send(
                JSON.stringify({
                  type: "signal",
                  target_id: fromId,
                  signal_type: "answer",
                  payload: answer,
                })
              );
            } else if (data.signal_type === "answer") {
              await pc.setRemoteDescription(new RTCSessionDescription(data.payload));
              const queued = pendingIceRef.current[fromId] || [];
              for (const cand of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              }
              delete pendingIceRef.current[fromId];
            } else if (data.signal_type === "ice-candidate" && data.payload) {
              if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(data.payload)).catch(() => {});
              } else {
                pendingIceRef.current[fromId] = pendingIceRef.current[fromId] || [];
                pendingIceRef.current[fromId].push(data.payload);
              }
            }
            break;
          }

          case "chat_message": {
            setMessages((prev) => [...prev, data.message]);
            if (activePanelRef.current !== "chat") {
              setUnreadChat((c) => c + 1);
            }
            break;
          }

          case "reaction": {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            setReactions((prev) => [
              ...prev,
              { id, displayName: data.display_name, emoji: data.emoji },
            ]);
            setTimeout(() => {
              setReactions((prev) => prev.filter((r) => r.id !== id));
            }, 3000);
            break;
          }

          case "force_mute": {
            localStreamRef.current
              ?.getAudioTracks()
              .forEach((t) => (t.enabled = false));
            setIsMuted(true);
            showBanner("You were muted by the host.");
            break;
          }

          case "kicked": {
            cleanupRoom();
            setFatalError(data.reason || "You were removed from the meeting.");
            break;
          }

          case "meeting_ended": {
            cleanupRoom();
            setFatalError("The host ended this meeting.");
            break;
          }

          case "error": {
            showBanner(data.message || "WebSocket error");
            break;
          }
        }
      };

      ws.onclose = (ev) => {
        if (ev.code === 4004) {
          setFatalError("Meeting not found or has ended.");
        }
      };
    })();

    return () => {
      active = false;
      cleanupRoom();
    };
    // Intentionally only run when entering the room for a loaded meeting
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRoom, meeting?.meeting_code]);

  const sendWs = (payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const handleToggleMute = () => {
    const audioTracks = localStreamRef.current?.getAudioTracks() || [];
    if (audioTracks.length === 0) {
      showBanner("No microphone available.");
      return;
    }
    const nextMuted = !isMuted;
    audioTracks.forEach((t) => (t.enabled = !nextMuted));
    setIsMuted(nextMuted);
    sendWs({ type: "media_state", is_muted: nextMuted });
  };

  const handleToggleVideo = () => {
    const videoTracks = localStreamRef.current?.getVideoTracks() || [];
    if (videoTracks.length === 0) {
      showBanner("No camera available.");
      return;
    }
    const nextVideo = !isVideoOn;
    videoTracks.forEach((t) => (t.enabled = nextVideo));
    setIsVideoOn(nextVideo);
    sendWs({ type: "media_state", is_video_on: nextVideo });
  };

  const handleFlipCamera = async () => {
    const nextMode = facingMode === "user" ? "environment" : "user";
    try {
      const oldTracks = localStreamRef.current?.getVideoTracks() || [];
      oldTracks.forEach((t) => t.stop());

      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: nextMode,
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 15, max: 20 },
        },
      });
      const newTrack = newStream.getVideoTracks()[0];
      if (!newTrack) return;
      newTrack.enabled = isVideoOn;

      const audioTracks = localStreamRef.current?.getAudioTracks() || [];
      const combined = new MediaStream([...audioTracks, newTrack]);
      localStreamRef.current = combined;
      setLocalStream(combined);
      setFacingMode(nextMode);

      Object.values(pcsRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) sender.replaceTrack(newTrack).catch(() => {});
      });
    } catch {
      showBanner("Unable to switch camera on this device.");
    }
  };

  const stopScreenShare = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setIsScreenSharing(false);

    const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
    Object.values(pcsRef.current).forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender) {
        sender.replaceTrack(camTrack).catch(() => {});
      }
    });
    sendWs({ type: "media_state", is_screen_sharing: false });
  }, []);

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      stopScreenShare();
      return;
    }
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      const screenTrack = screenStream.getVideoTracks()[0];
      screenStreamRef.current = screenStream;
      setIsScreenSharing(true);

      screenTrack.onended = () => {
        stopScreenShare();
      };

      Object.values(pcsRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) {
          sender.replaceTrack(screenTrack).catch(() => {});
        } else {
          pc.addTrack(screenTrack, screenStream);
        }
      });

      sendWs({ type: "media_state", is_screen_sharing: true });
    } catch {
      // User cancelled screen share prompt
    }
  };

  const handleTogglePanel = (panel: "participants" | "chat") => {
    setActivePanel((prev) => (prev === panel ? null : panel));
    if (panel === "chat") setUnreadChat(0);
  };

  const handleLeave = () => {
    cleanupRoom();
    router.push("/");
  };

  const handleEndMeeting = async () => {
    sendWs({ type: "end_meeting" });
    if (meeting) {
      await meetingsApi.end(meeting.meeting_code).catch(() => {});
    }
    cleanupRoom();
    router.push("/");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1A1A1A] text-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#0B5CFF]" />
      </div>
    );
  }

  if (fatalError || !meeting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#1A1A1A] px-4 text-center text-white">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EF4444]/15 text-[#EF4444]">
          <AlertCircle className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-semibold">
          {fatalError || "Meeting unavailable"}
        </h1>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-lg bg-[#0B5CFF] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  // Pre-Join Lobby
  if (!inRoom) {
    const hasLobbyVideo =
      Boolean(lobbyStream) &&
      isVideoOn &&
      lobbyStream!.getVideoTracks().some((t) => t.enabled);

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1A1A1A] p-4 text-white">
        <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#222327] p-6 shadow-2xl space-y-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Meeting {formatMeetingCode(meeting.meeting_code)} · Host: {meeting.host_name}
            </p>
            <h1 className="mt-1 text-xl font-semibold">{meeting.title}</h1>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#1A1A1A] border border-white/10 flex items-center justify-center">
            {lobbyStream && (
              <video
                ref={lobbyVideoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover -scale-x-100 ${
                  hasLobbyVideo ? "block" : "hidden"
                }`}
              />
            )}
            {!hasLobbyVideo && (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#0B5CFF]/20 border border-[#0B5CFF]/40 text-2xl font-semibold">
                {(displayName || user?.name || "G").slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="absolute bottom-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition ${
                  isMuted
                    ? "bg-[#EF4444] text-white"
                    : "bg-black/65 text-white hover:bg-black/80"
                }`}
              >
                {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {isMuted ? "Muted" : "Mic On"}
              </button>
              <button
                type="button"
                onClick={() => setIsVideoOn((v) => !v)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition ${
                  !isVideoOn
                    ? "bg-[#EF4444] text-white"
                    : "bg-black/65 text-white hover:bg-black/80"
                }`}
              >
                {isVideoOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                {isVideoOn ? "Cam On" : "Cam Off"}
              </button>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const finalName = displayName.trim();
              if (!finalName || joiningLobby) return;
              setJoiningLobby(true);
              if (typeof window !== "undefined") {
                localStorage.setItem("zoom_clone_remembered_name", finalName);
              }
              lobbyStream?.getTracks().forEach((t) => t.stop());
              setLobbyStream(null);
              await new Promise((r) => setTimeout(r, 150));
              setInRoom(true);
            }}
            className="space-y-3"
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Your Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your display name"
                className="w-full rounded-lg border border-white/10 bg-[#1A1A1A] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#0B5CFF] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => router.push("/")}
                className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0B5CFF] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600"
              >
                Join Meeting
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const effectiveName = displayName.trim() || user?.name || "Guest";
  const displayedLocalStream =
    isScreenSharing && screenStreamRef.current
      ? screenStreamRef.current
      : localStream;
  const remoteSharer = peers.find((p) => p.is_screen_sharing);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-black text-white">
      {/* Top Bar */}
      <header className="flex items-center justify-between bg-black px-4 py-2 select-none">
        <div className="flex items-center gap-3 min-w-0">
          <div className="leading-none shrink-0">
            <div className="text-[9px] font-bold tracking-tight text-zinc-400">zoom</div>
            <div className="text-xs font-semibold text-white -mt-0.5">Workplace</div>
          </div>
          <h1 className="truncate text-xs sm:text-sm font-medium text-zinc-200">
            {meeting.title}
          </h1>
        </div>

        <div className="relative flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-mono text-zinc-400">
            {String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:
            {String(elapsedSec % 60).padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={() => setShowMeetingInfo((v) => !v)}
            title="Meeting info"
            className="inline-flex items-center gap-1 rounded-md p-1 text-emerald-400 hover:bg-white/10 transition"
          >
            <Shield className="h-4 w-4 fill-emerald-500/20" />
          </button>
          <span className="hidden sm:inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-[11px] font-mono text-zinc-200">
            ID: {formatMeetingCode(meeting.meeting_code)}
          </span>

          {showMeetingInfo && (
            <div className="absolute right-0 top-10 z-30 w-80 rounded-xl border border-white/10 bg-[#1F2024] p-4 shadow-2xl text-xs space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Meeting security &amp; info
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">{meeting.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMeetingInfo(false)}
                  className="text-zinc-400 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <div className="border-t border-white/10 pt-2.5 space-y-1.5 text-zinc-300">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Encryption</span>
                  <span className="text-emerald-400 font-medium">WebRTC Encrypted</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Meeting ID</span>
                  <span className="font-mono text-white">
                    {formatMeetingCode(meeting.meeting_code)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Host</span>
                  <span className="text-white">{meeting.host_name}</span>
                </div>
                {meeting.passcode && (
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Passcode</span>
                    <span className="font-mono text-white">{meeting.passcode}</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(getInviteUrl(meeting.meeting_code));
                  showBanner("Invite link copied to clipboard.");
                  setShowMeetingInfo(false);
                }}
                className="w-full rounded-lg bg-[#0B5CFF] hover:bg-[#004EEB] py-2 font-semibold text-white transition"
              >
                Copy Invite Link
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="relative flex flex-1 overflow-hidden">
        <main
          className={`relative flex-1 overflow-hidden ${
            isScreenSharing ? "ring-2 ring-inset ring-emerald-500" : ""
          }`}
        >
          <VideoGrid
            localName={effectiveName}
            localStream={displayedLocalStream}
            localMuted={isMuted}
            localVideoOn={isVideoOn}
            isLocalHost={isHost}
            isLocalScreenSharing={isScreenSharing}
            peers={peers}
            remoteStreams={remoteStreams}
            viewMode={viewMode}
          />

          {/* Floating Reactions */}
          {reactions.length > 0 && (
            <div className="pointer-events-none absolute bottom-4 left-4 flex flex-col gap-2">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-2 rounded-full bg-black/75 px-3 py-1.5 text-sm shadow-lg backdrop-blur-sm animate-bounce"
                >
                  <span className="text-lg">{r.emoji}</span>
                  <span className="text-xs font-medium text-zinc-200">
                    {r.displayName}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Status Banner */}
          {banner && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-lg border border-white/15 bg-[#1C1D21]/95 px-4 py-2 text-xs font-medium text-zinc-100 shadow-lg">
              {banner}
            </div>
          )}

          {/* Zoom Screen Share Floating Bar */}
          {isScreenSharing ? (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center overflow-hidden rounded-lg border border-white/15 bg-[#16171A] text-xs font-medium shadow-2xl">
              <span className="flex items-center gap-2 bg-emerald-600 px-3 py-1.5 text-white">
                <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                You are screen sharing
              </span>
              <button
                type="button"
                onClick={handleToggleScreenShare}
                className="bg-[#EF4444] hover:bg-[#DC2626] px-3 py-1.5 font-semibold text-white transition"
              >
                Stop Share
              </button>
            </div>
          ) : remoteSharer ? (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 rounded-lg border border-white/15 bg-[#16171A]/95 px-3.5 py-1.5 text-xs font-medium text-zinc-200 shadow-xl">
              You are viewing {remoteSharer.display_name}&apos;s screen
            </div>
          ) : null}

          {/* Floating Self-View PiP while Screen Sharing */}
          {isScreenSharing && (
            <div className="hidden sm:flex absolute right-4 top-14 z-20 w-44 aspect-video rounded-xl overflow-hidden border border-white/20 bg-[#141518] shadow-2xl items-center justify-center">
              {localStream && isVideoOn ? (
                <video
                  autoPlay
                  playsInline
                  muted
                  ref={(el) => {
                    if (el && el.srcObject !== localStream) el.srcObject = localStream;
                  }}
                  className="h-full w-full object-cover -scale-x-100"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-[#0B5CFF]/25 border border-[#0B5CFF]/40 flex items-center justify-center text-xs font-semibold text-white">
                  {effectiveName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white truncate max-w-[90%]">
                {effectiveName}
              </span>
            </div>
          )}

          {/* Mobile Front/Back Camera Switch */}
          {isVideoOn && !isScreenSharing && (
            <button
              type="button"
              onClick={handleFlipCamera}
              title="Switch camera"
              className="sm:hidden absolute bottom-4 left-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-sm active:scale-95 transition"
            >
              <SwitchCamera className="h-5 w-5" />
            </button>
          )}

          {/* Solo Host Invite Pill */}
          {isHost && peers.length === 0 && showSoloInvite && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-full border border-white/15 bg-[#16171A]/95 px-4 py-2 text-xs text-zinc-200 shadow-xl backdrop-blur-sm">
              <span className="hidden sm:inline text-zinc-400">
                ID <span className="font-mono text-zinc-200">{formatMeetingCode(meeting.meeting_code)}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(getInviteUrl(meeting.meeting_code));
                  showBanner("Invite link copied to clipboard.");
                }}
                className="rounded-full bg-[#0B5CFF] hover:bg-[#004EEB] px-3 py-1 font-semibold text-white transition"
              >
                Copy Invite Link
              </button>
              <button
                type="button"
                onClick={() => setShowSoloInvite(false)}
                aria-label="Dismiss"
                className="text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>
          )}
        </main>

        {activePanel && (
          <SidePanel
            activeTab={activePanel}
            onTabChange={(tab) => {
              setActivePanel(tab);
              if (tab === "chat") setUnreadChat(0);
            }}
            onClose={() => setActivePanel(null)}
            localName={effectiveName}
            localMuted={isMuted}
            localVideoOn={isVideoOn}
            isLocalHost={isHost}
            peers={peers}
            messages={messages}
            onSendChat={(content) => sendWs({ type: "chat", content })}
            onCopyInvite={() => {
              navigator.clipboard?.writeText(getInviteUrl(meeting.meeting_code));
              showBanner("Invite link copied to clipboard.");
            }}
            onMuteAll={() => sendWs({ type: "mute_all" })}
            onMutePeer={(targetId) =>
              sendWs({ type: "mute_peer", target_id: targetId })
            }
            onRemovePeer={(targetId) =>
              sendWs({ type: "remove_peer", target_id: targetId })
            }
          />
        )}
      </div>

      {/* Bottom Control Bar */}
      <ControlBar
        isMuted={isMuted}
        isVideoOn={isVideoOn}
        isScreenSharing={isScreenSharing}
        isHost={isHost}
        participantCount={peers.length + 1}
        unreadChatCount={unreadChat}
        activePanel={activePanel}
        viewMode={viewMode}
        onToggleMute={handleToggleMute}
        onToggleVideo={handleToggleVideo}
        onToggleScreenShare={handleToggleScreenShare}
        onTogglePanel={handleTogglePanel}
        onToggleViewMode={() =>
          setViewMode((v) => (v === "gallery" ? "speaker" : "gallery"))
        }
        onSendReaction={(emoji) => sendWs({ type: "reaction", emoji })}
        onCopyInvite={() => {
          navigator.clipboard?.writeText(getInviteUrl(meeting.meeting_code));
          showBanner("Invite link copied to clipboard.");
        }}
        onMuteAll={() => {
          sendWs({ type: "mute_all" });
          showBanner("All participants muted.");
        }}
        onLeave={handleLeave}
        onEndMeeting={handleEndMeeting}
      />
    </div>
  );
}

export default function MeetingRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#1A1A1A] text-white">
          <Loader2 className="h-8 w-8 animate-spin text-[#0B5CFF]" />
        </div>
      }
    >
      <MeetingRoomInner />
    </Suspense>
  );
}
