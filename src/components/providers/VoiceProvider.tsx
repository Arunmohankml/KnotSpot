"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";

export interface VoiceRoomSummary {
  id: number;
  name: string;
  slug: string;
  count: number;
  max: number;
  is_full: boolean;
  avatars: Array<{
    user_id: number;
    name: string;
    pic: string;
    is_muted: boolean;
    is_friend?: boolean;
  }>;
  friends?: Array<{ id: number; name: string }>;
}

export interface VoiceParticipant {
  id: number;
  name: string;
  profile_pic: string;
  session_peer_id: string | null;
  is_muted: boolean;
}

interface ActiveSpeaker {
  id: number;
  name: string;
  profile_pic: string;
}

interface VoiceContextValue {
  rooms: VoiceRoomSummary[];
  curRoomId: number | null;
  joiningRoomId: number | null;
  isMuted: boolean;
  isDeafened: boolean;
  speaking: boolean;
  activeSpeaker: ActiveSpeaker | null;
  openRoomSheet: (room: VoiceRoomSummary) => void;
  joinRoom: (roomId: number) => Promise<void>;
  leaveRoom: () => Promise<void>;
  toggleMute: () => Promise<void>;
  hydrateHomeVoice: (data: {
    rooms: VoiceRoomSummary[];
    friend_ids: number[];
    pending_sent_ids: number[];
    pending_received_ids: number[];
  }) => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error("useVoice must be used inside VoiceProvider");
  return ctx;
}

const ICE_SERVERS = [
  { urls: "stun:stun.relay.metered.ca:80" },
  {
    urls: "turn:global.relay.metered.ca:80",
    username: "42c77072861dbb07cf20ec03",
    credential: "CnxHreDWSoBxZUev",
  },
  {
    urls: "turn:global.relay.metered.ca:80?transport=tcp",
    username: "42c77072861dbb07cf20ec03",
    credential: "CnxHreDWSoBxZUev",
  },
  {
    urls: "turn:global.relay.metered.ca:443",
    username: "42c77072861dbb07cf20ec03",
    credential: "CnxHreDWSoBxZUev",
  },
  {
    urls: "turns:global.relay.metered.ca:443?transport=tcp",
    username: "42c77072861dbb07cf20ec03",
    credential: "CnxHreDWSoBxZUev",
  },
];

export function VoiceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, pusher, showToast, showAlert } = useApp();

  const meId = user?.id ?? 0;
  const meName = user?.profile?.display_name || user?.username || "You";
  const mePic =
    user?.profile?.profile_pic_thumb ||
    user?.profile?.profile_pic_url ||
    "/static/favicon.png";
  const meIsAdmin = Boolean(user?.is_admin);

  const [rooms, setRooms] = useState<VoiceRoomSummary[]>([]);
  const [curRoomId, setCurRoomId] = useState<number | null>(null);
  const [previewRoomId, setPreviewRoomId] = useState<number | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakingPeerIds, setSpeakingPeerIds] = useState<Record<number, boolean>>({});
  const [activeSpeaker, setActiveSpeaker] = useState<ActiveSpeaker | null>(null);
  const [expandedVolPeer, setExpandedVolPeer] = useState<number | null>(null);
  const [peerVolumes, setPeerVolumes] = useState<Record<number, number>>({});
  const [joiningRoomId, setJoiningRoomId] = useState<number | null>(null);

  // Mic device switching
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>("");
  const [micMenuOpen, setMicMenuOpen] = useState(false);

  const [friendIds, setFriendIds] = useState<number[]>([]);
  const [pendingSentIds, setPendingSentIds] = useState<number[]>([]);
  const [pendingReceivedIds, setPendingReceivedIds] = useState<number[]>([]);

  // Floating movable bubble position
  const [bubblePos, setBubblePos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  // WebRTC / Audio / PeerJS refs
  const peerRef = useRef<import("peerjs").default | null>(null);
  const activeCallsRef = useRef<Map<string, import("peerjs").MediaConnection>>(new Map());
  const myStreamRef = useRef<MediaStream | null>(null);
  const rawMicRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const localAnalyserRef = useRef<AnalyserNode | null>(null);
  const remoteAnalysersRef = useRef<Map<number, AnalyserNode>>(new Map());
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const vadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionPeerIdRef = useRef<string>(
    `${meId || "u"}-${Math.random().toString(36).slice(2, 7)}`
  );
  const curRoomIdRef = useRef<number | null>(null);
  curRoomIdRef.current = curRoomId;
  const participantsRef = useRef<VoiceParticipant[]>([]);
  participantsRef.current = participants;
  const isDeafenedRef = useRef(false);
  isDeafenedRef.current = isDeafened;
  const peerVolumesRef = useRef<Record<number, number>>({});
  peerVolumesRef.current = peerVolumes;

  useEffect(() => {
    if (meId) {
      sessionPeerIdRef.current = `${meId}-${Math.random().toString(36).slice(2, 7)}`;
    }
  }, [meId]);

  const hydrateHomeVoice = useCallback(
    (data: {
      rooms: VoiceRoomSummary[];
      friend_ids: number[];
      pending_sent_ids: number[];
      pending_received_ids: number[];
    }) => {
      setRooms(data.rooms || []);
      setFriendIds(data.friend_ids || []);
      setPendingSentIds(data.pending_sent_ids || []);
      setPendingReceivedIds(data.pending_received_ids || []);
    },
    []
  );

  const playCue = (file: string) => {
    try {
      const a = new Audio(`/static/${file}`);
      a.volume = 0.45;
      a.play().catch(() => {});
    } catch {
      // ignore
    }
  };

  const refreshMicDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list.filter((d) => d.kind === "audioinput");
      setMicDevices(inputs);
    } catch {
      // ignore
    }
  }, []);

  const removeRemoteAudio = useCallback((peerId: string) => {
    remoteAnalysersRef.current.delete(Number(peerId));
    const el = document.getElementById(`voice-audio-${peerId}`) as HTMLAudioElement | null;
    if (el) {
      el.pause();
      el.srcObject = null;
      el.remove();
    }
  }, []);

  const attachRemoteAudio = useCallback((peerId: string, stream: MediaStream) => {
    if (!document.getElementById(`voice-audio-${peerId}`)) {
      const el = document.createElement("audio");
      el.id = `voice-audio-${peerId}`;
      el.setAttribute("data-voice-peer", peerId);
      el.srcObject = stream;
      el.autoplay = true;
      el.muted = isDeafenedRef.current;
      el.volume = (peerVolumesRef.current[Number(peerId)] ?? 100) / 100;
      document.body.appendChild(el);
    }

    // Attach remote analyser for speaking indicator
    try {
      if (audioCtxRef.current && !remoteAnalysersRef.current.has(Number(peerId))) {
        const src = audioCtxRef.current.createMediaStreamSource(stream);
        const analyser = audioCtxRef.current.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        remoteAnalysersRef.current.set(Number(peerId), analyser);
      }
    } catch {
      // ignore
    }
  }, []);

  const cleanupPeerAudio = useCallback(() => {
    activeCallsRef.current.forEach((c) => {
      try {
        c.close();
      } catch {
        // ignore
      }
    });
    activeCallsRef.current.clear();
    remoteAnalysersRef.current.clear();
    localAnalyserRef.current = null;

    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
    }
    if (vadTimerRef.current) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (heartbeatTimerRef.current) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    if (rawMicRef.current) {
      rawMicRef.current.getTracks().forEach((t) => t.stop());
      rawMicRef.current = null;
    }
    myStreamRef.current = null;
    gainNodeRef.current = null;

    document.querySelectorAll<HTMLAudioElement>("audio[data-voice-peer]").forEach((el) => {
      el.pause();
      el.srcObject = null;
      el.remove();
    });

    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
    setSpeaking(false);
    setSpeakingPeerIds({});
    setActiveSpeaker(null);
    setIsDeafened(false);
    setMicMenuOpen(false);
  }, []);

  const stopVoiceSession = useCallback(() => {
    cleanupPeerAudio();
    setCurRoomId(null);
    setPanelOpen(false);
    setParticipants([]);
  }, [cleanupPeerAudio]);

  // Listen to global voice_counts & personal connection updates
  useEffect(() => {
    if (!pusher || !meId) return;
    const vc = pusher.subscribe("voice_counts");
    vc.bind("update", (data: { rooms?: VoiceRoomSummary[] }) => {
      if (data.rooms) setRooms(data.rooms);
    });

    const userCh = pusher.channel(`chat_${meId}`);
    if (userCh) {
      userCh.bind("new_connection", (data: { sender_id?: number }) => {
        if (data.sender_id) {
          setPendingReceivedIds((prev) =>
            prev.includes(data.sender_id!) ? prev : [...prev, data.sender_id!]
          );
        }
      });
      userCh.bind("connection_accepted", (data: { receiver_id?: number }) => {
        if (data.receiver_id) {
          const rid = data.receiver_id;
          setFriendIds((prev) => (prev.includes(rid) ? prev : [...prev, rid]));
          setPendingSentIds((prev) => prev.filter((id) => id !== rid));
          setPendingReceivedIds((prev) => prev.filter((id) => id !== rid));
        }
      });
      userCh.bind("connection_removed", (data: { user_id?: number }) => {
        if (data.user_id) {
          setFriendIds((prev) => prev.filter((id) => id !== data.user_id));
        }
      });
    }

    return () => {
      pusher.unsubscribe("voice_counts");
    };
  }, [pusher, meId]);

  // Subscribe to current room Pusher events
  useEffect(() => {
    if (!pusher || !curRoomId || !meId) return;
    const chName = `voice_room_${curRoomId}`;
    const ch = pusher.subscribe(chName);

    ch.bind("user_joined", (p: VoiceParticipant) => {
      setParticipants((prev) =>
        prev.some((x) => x.id === p.id) ? prev : [...prev, p]
      );
      if (
        p.id !== meId &&
        p.session_peer_id &&
        p.session_peer_id < sessionPeerIdRef.current
      ) {
        let attempts = 0;
        const tryCall = () => {
          if (!peerRef.current || !myStreamRef.current) return;
          const pid = String(p.id);
          if (activeCallsRef.current.has(pid)) return;
          try {
            const call = peerRef.current.call(pid, myStreamRef.current);
            if (!call) return;
            activeCallsRef.current.set(pid, call);
            call.on("stream", (remoteStream) => {
              attachRemoteAudio(pid, remoteStream);
            });
            call.on("close", () => {
              activeCallsRef.current.delete(pid);
              removeRemoteAudio(pid);
            });
            call.on("error", () => {
              activeCallsRef.current.delete(pid);
              removeRemoteAudio(pid);
            });
          } catch {
            if (attempts++ < 15) setTimeout(tryCall, 500);
          }
        };
        setTimeout(tryCall, 1200);
      }
    });

    ch.bind("user_left", (data: { user_id: number }) => {
      setParticipants((prev) => prev.filter((x) => x.id !== data.user_id));
      const pid = String(data.user_id);
      const c = activeCallsRef.current.get(pid);
      if (c) {
        try {
          c.close();
        } catch {
          // ignore
        }
        activeCallsRef.current.delete(pid);
      }
      removeRemoteAudio(pid);
    });

    ch.bind("user_muted", (data: { user_id: number; is_muted: boolean }) => {
      setParticipants((prev) =>
        prev.map((x) =>
          x.id === data.user_id ? { ...x, is_muted: data.is_muted } : x
        )
      );
    });

    ch.bind("participant_list", (data: { participants?: VoiceParticipant[] }) => {
      if (data.participants) setParticipants(data.participants);
    });

    return () => {
      pusher.unsubscribe(chName);
    };
  }, [pusher, curRoomId, meId, attachRemoteAudio, removeRemoteAudio]);

  // Page unload / visibility lifecycle
  useEffect(() => {
    const onUnload = () => {
      if (curRoomIdRef.current) {
        navigator.sendBeacon("/api/voice/leave", JSON.stringify({}));
      }
      if (rawMicRef.current) {
        rawMicRef.current.getTracks().forEach((t) => t.stop());
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible" && curRoomIdRef.current) {
        fetch("/api/voice/heartbeat", { method: "POST" })
          .then((r) => r.json())
          .then((d) => {
            if (d.in_room === null) stopVoiceSession();
          })
          .catch(() => {});
      }
    };

    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("pagehide", onUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("pagehide", onUnload);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [stopVoiceSession]);

  const startVadLoop = useCallback(
    (ctx: AudioContext, localAnalyser: AnalyserNode) => {
      if (vadTimerRef.current) clearInterval(vadTimerRef.current);
      const localBuf = new Uint8Array(localAnalyser.frequencyBinCount);

      vadTimerRef.current = setInterval(() => {
        const gainVal = gainNodeRef.current?.gain.value ?? 1;
        localAnalyser.getByteFrequencyData(localBuf);
        const localAvg = localBuf.reduce((a, b) => a + b, 0) / localBuf.length;
        const meTalking = localAvg > 15 && gainVal > 0;
        setSpeaking(meTalking);

        const nextSpeakingMap: Record<number, boolean> = {};
        if (meTalking && meId) nextSpeakingMap[meId] = true;

        let loudestId: number | null = meTalking && meId ? meId : null;
        let loudestScore = meTalking ? localAvg : 0;

        remoteAnalysersRef.current.forEach((analyser, uid) => {
          const p = participantsRef.current.find((x) => x.id === uid);
          if (p?.is_muted) return;
          const buf = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(buf);
          const avg = buf.reduce((a, b) => a + b, 0) / buf.length;
          if (avg > 14) {
            nextSpeakingMap[uid] = true;
            if (avg > loudestScore) {
              loudestScore = avg;
              loudestId = uid;
            }
          }
        });

        setSpeakingPeerIds(nextSpeakingMap);

        if (loudestId !== null) {
          if (loudestId === meId) {
            setActiveSpeaker({ id: meId, name: meName, profile_pic: mePic });
          } else {
            const sp = participantsRef.current.find((x) => x.id === loudestId);
            if (sp) {
              setActiveSpeaker({
                id: sp.id,
                name: sp.name,
                profile_pic: sp.profile_pic,
              });
            }
          }
        } else {
          setActiveSpeaker(null);
        }

        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
      }, 200);
    },
    [meId, meName, mePic]
  );

  const joinRoom = async (roomId: number) => {
    if (!meId) {
      router.push("/login");
      return;
    }
    if (joiningRoomId) return;
    if (curRoomId === roomId) {
      setPreviewRoomId(null);
      setPanelOpen(true);
      return;
    }
    if (curRoomId && curRoomId !== roomId) {
      await fetch("/api/voice/leave", { method: "POST" }).catch(() => {});
      cleanupPeerAudio();
      setCurRoomId(null);
      setParticipants([]);
    }

    setJoiningRoomId(roomId);
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true,
      });
      rawMicRef.current = micStream;
      const trackSettings = micStream.getAudioTracks()[0]?.getSettings();
      if (trackSettings?.deviceId) setSelectedMicId(trackSettings.deviceId);
      void refreshMicDevices();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(micStream);
      const gain = ctx.createGain();
      gain.gain.value = 1;
      gainNodeRef.current = gain;
      const dest = ctx.createMediaStreamDestination();
      src.connect(gain);
      gain.connect(dest);
      myStreamRef.current = dest.stream;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      localAnalyserRef.current = analyser;
      startVadLoop(ctx, analyser);

      if ("wakeLock" in navigator) {
        navigator.wakeLock
          .request("screen")
          .then((wl) => {
            wakeLockRef.current = wl;
          })
          .catch(() => {});
      }

      const Peer = (await import("peerjs")).default;
      const peer = new Peer(String(meId), {
        config: { iceServers: ICE_SERVERS },
      });
      peerRef.current = peer;

      peer.on("disconnected", () => setReconnecting(true));
      peer.on("open", () => setReconnecting(false));

      peer.on("call", (call) => {
        const pid = call.peer;
        if (activeCallsRef.current.has(pid)) {
          call.close();
          return;
        }
        activeCallsRef.current.set(pid, call);
        if (myStreamRef.current) call.answer(myStreamRef.current);
        call.on("stream", (remoteStream) => attachRemoteAudio(pid, remoteStream));
        call.on("close", () => {
          activeCallsRef.current.delete(pid);
          removeRemoteAudio(pid);
        });
        call.on("error", () => {
          activeCallsRef.current.delete(pid);
          removeRemoteAudio(pid);
        });
      });

      const res = await fetch("/api/voice/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: roomId,
          join_muted: false,
          session_peer_id: sessionPeerIdRef.current,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        cleanupPeerAudio();
        showAlert(data.error || "Could not join room.");
        return;
      }

      setCurRoomId(roomId);
      setPreviewRoomId(null);
      setParticipants(data.participants || []);
      setIsMuted(false);
      setPanelOpen(true);
      playCue("join.mp3");

      setTimeout(() => {
        for (const p of (data.participants || []) as VoiceParticipant[]) {
          if (
            p.id !== meId &&
            p.session_peer_id &&
            p.session_peer_id < sessionPeerIdRef.current &&
            peerRef.current &&
            myStreamRef.current
          ) {
            const pid = String(p.id);
            if (activeCallsRef.current.has(pid)) continue;
            const call = peerRef.current.call(pid, myStreamRef.current);
            if (call) {
              activeCallsRef.current.set(pid, call);
              call.on("stream", (s) => attachRemoteAudio(pid, s));
              call.on("close", () => {
                activeCallsRef.current.delete(pid);
                removeRemoteAudio(pid);
              });
            }
          }
        }
      }, 1500);

      heartbeatTimerRef.current = setInterval(() => {
        fetch("/api/voice/heartbeat", { method: "POST" })
          .then((r) => r.json())
          .then((d) => {
            if (d.in_room === null) stopVoiceSession();
          })
          .catch(() => {});
      }, 10000);
    } catch {
      cleanupPeerAudio();
      showAlert("Microphone permission is required to join a voice room.");
    } finally {
      setJoiningRoomId(null);
    }
  };

  const switchMicrophone = async (deviceId: string) => {
    setSelectedMicId(deviceId);
    setMicMenuOpen(false);
    if (!curRoomId || !audioCtxRef.current || !gainNodeRef.current) return;

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: { exact: deviceId } },
      });
      if (rawMicRef.current) {
        rawMicRef.current.getTracks().forEach((t) => t.stop());
      }
      rawMicRef.current = newStream;

      const ctx = audioCtxRef.current;
      const src = ctx.createMediaStreamSource(newStream);
      const dest = ctx.createMediaStreamDestination();
      src.connect(gainNodeRef.current);
      gainNodeRef.current.connect(dest);

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      localAnalyserRef.current = analyser;
      startVadLoop(ctx, analyser);

      const newTrack = dest.stream.getAudioTracks()[0];
      myStreamRef.current = dest.stream;

      if (newTrack) {
        activeCallsRef.current.forEach((call) => {
          const pc = call.peerConnection;
          if (!pc) return;
          const sender = pc.getSenders().find((s) => s.track?.kind === "audio");
          if (sender) {
            sender.replaceTrack(newTrack).catch(() => {});
          }
        });
      }
      showToast("Microphone switched");
    } catch {
      showAlert("Could not switch to that microphone.");
    }
  };

  const leaveRoom = async () => {
    playCue("leave.mp3");
    await fetch("/api/voice/leave", { method: "POST" }).catch(() => {});
    stopVoiceSession();
  };

  const toggleMute = async () => {
    const next = !isMuted;
    setIsMuted(next);
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = next ? 0 : 1;
    }
    playCue(next ? "mute.mp3" : "unmute.mp3");
    await fetch("/api/voice/mute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_muted: next }),
    }).catch(() => {});
  };

  const toggleDeafen = () => {
    const next = !isDeafened;
    setIsDeafened(next);
    document.querySelectorAll<HTMLAudioElement>("audio[data-voice-peer]").forEach((el) => {
      el.muted = next;
    });
    showToast(next ? "Audio deafened" : "Audio restored");
  };

  const handleConnect = async (targetId: number) => {
    const res = await fetch(`/api/match/send/${targetId}`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      if (data.mutual) {
        setFriendIds((prev) => [...prev, targetId]);
        showToast("It's a Match!");
      } else {
        setPendingSentIds((prev) => [...prev, targetId]);
        showToast("Connection request sent!");
      }
    } else {
      showAlert(data.error || "Could not send request.");
    }
  };

  const handleAdminDisconnect = async (targetId: number) => {
    const res = await fetch(`/api/match/admin-disconnect/${targetId}`, {
      method: "POST",
    });
    const data = await res.json();
    if (data.success) {
      setFriendIds((prev) => prev.filter((id) => id !== targetId));
      showToast("Disconnected");
    }
  };

  const openRoomSheet = (room: VoiceRoomSummary) => {
    setPreviewRoomId(room.id);
    setPanelOpen(true);
    void refreshMicDevices();
  };

  const activeRoom = rooms.find((r) => r.id === curRoomId) || null;
  const sheetRoomId = previewRoomId ?? curRoomId;
  const sheetRoom = rooms.find((r) => r.id === sheetRoomId) || activeRoom;
  const isViewingCurrentRoom = Boolean(sheetRoom && curRoomId === sheetRoom.id);

  // Floating bubble pointer dragging
  const onBubblePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: bubblePos?.x ?? rect.left,
      origY: bubblePos?.y ?? rect.top,
    };
  };

  const onBubblePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const maxX = window.innerWidth - 68;
    const maxY = window.innerHeight - 68;
    const nextX = Math.max(10, Math.min(maxX, dragRef.current.origX + dx));
    const nextY = Math.max(10, Math.min(maxY, dragRef.current.origY + dy));
    setBubblePos({ x: nextX, y: nextY });
  };

  const onBubblePointerUp = () => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (!wasMoved && activeRoom) {
      setPreviewRoomId(activeRoom.id);
      setPanelOpen(true);
      void refreshMicDevices();
    }
  };

  const bubbleAvatar = activeSpeaker ? activeSpeaker.profile_pic : mePic;
  const someoneTalking = Boolean(activeSpeaker);

  return (
    <VoiceContext.Provider
      value={{
        rooms,
        curRoomId,
        joiningRoomId,
        isMuted,
        isDeafened,
        speaking,
        activeSpeaker,
        openRoomSheet,
        joinRoom,
        leaveRoom,
        toggleMute,
        hydrateHomeVoice,
      }}
    >
      {children}

      {/* Floating Movable Voice Control Bubble (persists across all pages!) */}
      {curRoomId && activeRoom && (
        <div
          onPointerDown={onBubblePointerDown}
          onPointerMove={onBubblePointerMove}
          onPointerUp={onBubblePointerUp}
          style={
            bubblePos
              ? { left: `${bubblePos.x}px`, top: `${bubblePos.y}px`, touchAction: "none" }
              : { right: "16px", bottom: "96px", touchAction: "none" }
          }
          title={
            activeSpeaker
              ? `${activeSpeaker.name} is speaking — tap to open ${activeRoom.name}`
              : `${activeRoom.name} — tap to open voice controls`
          }
          className="fixed z-[9500] flex items-center gap-1.5 rounded-full bg-[#131512]/90 p-1.5 shadow-2xl backdrop-blur-md border border-white/15 cursor-grab active:cursor-grabbing select-none animate-pop-in"
        >
          <div
            className={`relative h-12 w-12 rounded-full transition-all duration-150 ${
              someoneTalking
                ? "ring-[3px] ring-[#22c55e] shadow-[0_0_16px_rgba(34,197,94,0.65)]"
                : "ring-2 ring-white/25"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bubbleAvatar}
              alt={activeSpeaker?.name || meName}
              draggable={false}
              className="h-full w-full rounded-full object-cover"
            />
            {someoneTalking && (
              <span className="absolute -inset-1 rounded-full border-2 border-[#22c55e] animate-ping opacity-35 pointer-events-none" />
            )}
            <span
              className={`absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#131512] ${
                isMuted ? "bg-[#d9383a] text-white" : "bg-[#c5eb52] text-[#131512]"
              }`}
            >
              <FilledIcon name={isMuted ? "mic_off" : "graphic_eq"} size={11} />
            </span>
          </div>
        </div>
      )}

      {/* Voice Room Bottom Sheet / Modal */}
      {panelOpen && sheetRoom && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9600] flex items-end md:items-center justify-center p-0 md:p-5 animate-fade-in"
          onClick={() => {
            setPanelOpen(false);
            setMicMenuOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[rgba(19,21,18,0.14)] w-full max-w-[460px] rounded-t-[26px] md:rounded-[24px] p-5 sm:p-6 animate-slide-up max-h-[86vh] flex flex-col shadow-2xl"
          >
            {/* Mobile drag handle */}
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[rgba(19,21,18,0.16)] md:hidden" />

            <div className="flex items-center justify-between mb-3">
              <div className="min-w-0">
                <h3 className="text-[19px] font-extrabold text-[#131512] truncate">
                  {sheetRoom.name}
                </h3>
                <p className="text-[12px] font-semibold text-[#555d4e]">
                  {isViewingCurrentRoom
                    ? `${participants.length}/${sheetRoom.max} listening`
                    : `${sheetRoom.count}/${sheetRoom.max} listening`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPanelOpen(false);
                  setMicMenuOpen(false);
                }}
                className="w-8 h-8 rounded-full bg-[#eff4e4] flex items-center justify-center text-[#131512] cursor-pointer shrink-0"
              >
                <FilledIcon name="expand_more" size={20} />
              </button>
            </div>

            {isViewingCurrentRoom && reconnecting && (
              <div className="mb-3 px-3 py-2 rounded-[12px] bg-[#e8f0d6] text-[#131512] text-[12px] font-bold flex items-center gap-2 border border-[#9dc236]">
                <FilledIcon name="wifi_tethering" size={16} />
                Reconnecting audio...
              </div>
            )}

            {/* Participants list (live if in room, or preview avatars if not joined yet) */}
            <div className="flex-1 overflow-y-auto scrollbar-hide divide-y divide-[rgba(19,21,18,0.08)] my-1">
              {isViewingCurrentRoom ? (
                participants.map((p) => {
                  const isMe = p.id === meId;
                  const isFriend = friendIds.includes(p.id);
                  const isSent = pendingSentIds.includes(p.id);
                  const isRecv = pendingReceivedIds.includes(p.id);
                  const vol = peerVolumes[p.id] ?? 100;
                  const isPeerTalking = Boolean(speakingPeerIds[p.id]);

                  return (
                    <div
                      key={p.id}
                      onClick={() =>
                        !isMe && setExpandedVolPeer((prev) => (prev === p.id ? null : p.id))
                      }
                      className={`py-3 ${!isMe ? "cursor-pointer" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`relative rounded-full transition-all ${
                              isPeerTalking
                                ? "ring-[3px] ring-[#22c55e] shadow-[0_0_10px_rgba(34,197,94,0.45)]"
                                : ""
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.profile_pic}
                              alt={p.name}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                            {p.is_muted && (
                              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#d9383a] text-white flex items-center justify-center">
                                <FilledIcon name="mic_off" size={11} />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[14px] font-bold text-[#131512] truncate">
                              {p.name}{" "}
                              {isMe && (
                                <span className="text-[11px] font-semibold text-[#555d4e]">
                                  (you)
                                </span>
                              )}
                            </div>
                            {isPeerTalking && (
                              <span className="text-[10.5px] font-extrabold text-[#16a34a]">
                                Speaking...
                              </span>
                            )}
                          </div>
                        </div>

                        {!isMe && (
                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isFriend ? (
                              meIsAdmin ? (
                                <button
                                  type="button"
                                  onClick={() => handleAdminDisconnect(p.id)}
                                  className="px-3 py-1 rounded-full bg-[#e8f0d6] text-[#131512] text-[12px] font-bold cursor-pointer"
                                >
                                  Connected ✕
                                </button>
                              ) : (
                                <span className="px-3 py-1 rounded-full bg-[#e8f0d6] text-[#131512] text-[12px] font-bold">
                                  Connected
                                </span>
                              )
                            ) : isSent ? (
                              <span className="px-3 py-1 rounded-full bg-[#f7f9f2] text-[#555d4e] text-[12px] font-bold">
                                Pending
                              </span>
                            ) : isRecv ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setPanelOpen(false);
                                  router.push("/connections");
                                }}
                                className="px-3 py-1 rounded-full bg-[#c5eb52] text-[#131512] text-[12px] font-extrabold cursor-pointer"
                              >
                                Accept
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleConnect(p.id)}
                                className="px-3 py-1 rounded-full bg-[#c5eb52] text-[#131512] text-[12px] font-extrabold cursor-pointer"
                              >
                                Connect
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {!isMe && expandedVolPeer === p.id && (
                        <div
                          className="mt-2.5 pt-2 flex items-center gap-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FilledIcon name="volume_up" size={18} className="text-[#466109]" />
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={vol}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setPeerVolumes((prev) => ({ ...prev, [p.id]: v }));
                              const el = document.getElementById(
                                `voice-audio-${p.id}`
                              ) as HTMLAudioElement | null;
                              if (el) el.volume = v / 100;
                            }}
                            className="flex-1 accent-[#131512]"
                          />
                          <span className="text-[12px] font-bold text-[#555d4e] w-9 text-right">
                            {vol}%
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : sheetRoom.avatars.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eff4e4] text-[#466109]">
                    <FilledIcon name="graphic_eq" size={24} />
                  </div>
                  <p className="text-[14px] font-extrabold text-[#131512]">
                    Room is quiet right now
                  </p>
                  <p className="text-[12px] text-[#555d4e] mt-0.5">
                    Be the first to hop in and start talking!
                  </p>
                </div>
              ) : (
                sheetRoom.avatars.map((a) => (
                  <div key={a.user_id} className="py-3 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={a.pic}
                        alt={a.name}
                        className="w-10 h-10 rounded-full object-cover border border-[rgba(19,21,18,0.1)]"
                      />
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-[#131512] truncate">
                          {a.name}
                        </div>
                        <div className="text-[11px] font-semibold text-[#555d4e]">
                          {a.is_muted ? "Muted" : "Listening"}
                        </div>
                      </div>
                    </div>
                    {a.is_friend && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#e8f0d6] text-[#466109] text-[11px] font-extrabold">
                        Friend
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Bottom Controls */}
            {isViewingCurrentRoom ? (
              <div className="relative pt-3 border-t border-[rgba(19,21,18,0.1)]">
                {micMenuOpen && (
                  <div className="mb-3 rounded-2xl border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] p-2.5 shadow-lg animate-slide-up">
                    <div className="flex items-center gap-2 px-1.5 pb-2 mb-1.5 border-b border-[rgba(19,21,18,0.08)]">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e8f0d6] text-[#466109]">
                        <FilledIcon name="settings_voice" size={16} />
                      </span>
                      <span className="text-xs font-extrabold text-[#131512]">
                        Mic Settings
                      </span>
                    </div>
                    <div className="space-y-1 max-h-40 overflow-y-auto scrollbar-hide">
                      {micDevices.length === 0 ? (
                        <p className="px-2 py-1.5 text-xs text-[#555d4e]">
                          Default microphone active
                        </p>
                      ) : (
                        micDevices.map((d, i) => (
                          <button
                            key={d.deviceId || i}
                            type="button"
                            onClick={() => switchMicrophone(d.deviceId)}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-bold cursor-pointer ${
                              selectedMicId === d.deviceId
                                ? "bg-[#c5eb52] text-[#131512]"
                                : "bg-white text-[#131512] hover:bg-[#eff4e4]"
                            }`}
                          >
                            <span className="truncate">
                              {d.label || `Microphone ${i + 1}`}
                            </span>
                            {selectedMicId === d.deviceId && (
                              <FilledIcon name="check" size={15} />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    title={isMuted ? "Unmute mic" : "Mute mic"}
                    aria-label={isMuted ? "Unmute mic" : "Mute mic"}
                    className={`h-12 w-12 rounded-full flex items-center justify-center cursor-pointer shrink-0 border transition-colors ${
                      isMuted
                        ? "bg-[#fdecec] text-[#d9383a] border-[#fca5a5]"
                        : "bg-[#dcfce7] text-[#15803d] border-[#86efac]"
                    }`}
                  >
                    <FilledIcon name={isMuted ? "mic_off" : "mic"} size={21} />
                  </button>

                  <button
                    type="button"
                    onClick={toggleDeafen}
                    title={isDeafened ? "Undeafen audio" : "Deafen audio"}
                    aria-label="Toggle deafen"
                    className={`h-12 w-12 rounded-full flex items-center justify-center cursor-pointer shrink-0 border transition-colors ${
                      isDeafened
                        ? "bg-[#fdecec] text-[#d9383a] border-[#fca5a5]"
                        : "bg-[#dcfce7] text-[#15803d] border-[#86efac]"
                    }`}
                  >
                    <FilledIcon name={isDeafened ? "volume_off" : "headphones"} size={21} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void refreshMicDevices();
                      setMicMenuOpen((v) => !v);
                    }}
                    title="Voice & Mic settings"
                    aria-label="Voice & Mic settings"
                    className={`h-12 w-12 rounded-full flex items-center justify-center cursor-pointer shrink-0 border transition-colors ${
                      micMenuOpen
                        ? "bg-[#131512] text-[#c5eb52] border-[#131512]"
                        : "bg-[#eff4e4] text-[#131512] border-[rgba(19,21,18,0.12)]"
                    }`}
                  >
                    <FilledIcon
                      name={micMenuOpen ? "keyboard_arrow_down" : "keyboard_arrow_up"}
                      size={22}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={leaveRoom}
                    className="flex-1 h-12 rounded-full bg-[#d9383a] text-white font-extrabold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FilledIcon name="logout" size={19} />
                    Leave
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-[rgba(19,21,18,0.1)]">
                <button
                  type="button"
                  disabled={sheetRoom.is_full || joiningRoomId === sheetRoom.id}
                  onClick={() => joinRoom(sheetRoom.id)}
                  className="ks-btn-primary w-full py-3 text-[14px] flex items-center justify-center gap-2"
                >
                  <FilledIcon name="headset_mic" size={19} />
                  {joiningRoomId === sheetRoom.id
                    ? "Joining..."
                    : sheetRoom.is_full
                    ? "Room Full"
                    : curRoomId
                    ? `Switch to ${sheetRoom.name}`
                    : `Join ${sheetRoom.name}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </VoiceContext.Provider>
  );
}
