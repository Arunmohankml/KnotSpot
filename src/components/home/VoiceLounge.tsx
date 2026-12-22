"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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

interface VoiceParticipant {
  id: number;
  name: string;
  profile_pic: string;
  session_peer_id: string | null;
  is_muted: boolean;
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

export function VoiceLounge({
  initialRooms,
  initialFriendIds,
  initialPendingSentIds,
  initialPendingReceivedIds,
  me,
}: {
  initialRooms: VoiceRoomSummary[];
  initialFriendIds: number[];
  initialPendingSentIds: number[];
  initialPendingReceivedIds: number[];
  me: { id: number; name: string; profile_pic: string; is_admin: boolean };
}) {
  const router = useRouter();
  const { pusher, showToast, showAlert } = useApp();

  const [rooms, setRooms] = useState<VoiceRoomSummary[]>(initialRooms);
  const [curRoomId, setCurRoomId] = useState<number | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [expandedVolPeer, setExpandedVolPeer] = useState<number | null>(null);
  const [peerVolumes, setPeerVolumes] = useState<Record<number, number>>({});
  const [joiningRoomId, setJoiningRoomId] = useState<number | null>(null);

  const [friendIds, setFriendIds] = useState<number[]>(initialFriendIds);
  const [pendingSentIds, setPendingSentIds] = useState<number[]>(initialPendingSentIds);
  const [pendingReceivedIds, setPendingReceivedIds] = useState<number[]>(
    initialPendingReceivedIds
  );

  // Refs for WebRTC / Audio / PeerJS
  const peerRef = useRef<import("peerjs").default | null>(null);
  const activeCallsRef = useRef<Map<string, import("peerjs").MediaConnection>>(new Map());
  const myStreamRef = useRef<MediaStream | null>(null);
  const rawMicRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const vadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionPeerIdRef = useRef<string>(
    `${me.id}-${Math.random().toString(36).slice(2, 7)}`
  );
  const curRoomIdRef = useRef<number | null>(null);
  curRoomIdRef.current = curRoomId;

  const playCue = (file: string) => {
    try {
      const a = new Audio(`/static/${file}`);
      a.volume = 0.45;
      a.play().catch(() => {});
    } catch {
      // ignore
    }
  };

  const cleanupPeerAudio = useCallback(() => {
    activeCallsRef.current.forEach((c) => {
      try {
        c.close();
      } catch {
        // ignore
      }
    });
    activeCallsRef.current.clear();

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
  }, []);

  const stopVoiceSession = useCallback(() => {
    cleanupPeerAudio();
    setCurRoomId(null);
    setPanelOpen(false);
    setParticipants([]);
  }, [cleanupPeerAudio]);

  // Listen to global voice_counts & personal connection updates
  useEffect(() => {
    if (!pusher) return;
    const vc = pusher.subscribe("voice_counts");
    vc.bind("update", (data: { rooms?: VoiceRoomSummary[] }) => {
      if (data.rooms) setRooms(data.rooms);
    });

    const userCh = pusher.channel(`chat_${me.id}`);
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
  }, [pusher, me.id]);

  // Subscribe to current room Pusher events
  useEffect(() => {
    if (!pusher || !curRoomId) return;
    const chName = `voice_room_${curRoomId}`;
    const ch = pusher.subscribe(chName);

    ch.bind("user_joined", (p: VoiceParticipant) => {
      setParticipants((prev) =>
        prev.some((x) => x.id === p.id) ? prev : [...prev, p]
      );
      if (
        p.id !== me.id &&
        p.session_peer_id &&
        p.session_peer_id < sessionPeerIdRef.current
      ) {
        // Call election: initiate call with retry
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
  }, [pusher, curRoomId, me.id]);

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

  function attachRemoteAudio(peerId: string, stream: MediaStream) {
    if (document.getElementById(`voice-audio-${peerId}`)) return;
    const el = document.createElement("audio");
    el.id = `voice-audio-${peerId}`;
    el.setAttribute("data-voice-peer", peerId);
    el.srcObject = stream;
    el.autoplay = true;
    el.volume = (peerVolumes[Number(peerId)] ?? 100) / 100;
    document.body.appendChild(el);
  }

  function removeRemoteAudio(peerId: string) {
    const el = document.getElementById(`voice-audio-${peerId}`) as HTMLAudioElement | null;
    if (el) {
      el.pause();
      el.srcObject = null;
      el.remove();
    }
  }

  const joinRoom = async (roomId: number) => {
    if (joiningRoomId) return;
    setJoiningRoomId(roomId);

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      rawMicRef.current = micStream;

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

      // Local VAD
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      vadTimerRef.current = setInterval(() => {
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        setSpeaking(avg > 15 && gain.gain.value > 0);
      }, 200);

      // Wake lock
      if ("wakeLock" in navigator) {
        navigator.wakeLock
          .request("screen")
          .then((wl) => {
            wakeLockRef.current = wl;
          })
          .catch(() => {});
      }

      const Peer = (await import("peerjs")).default;
      const peer = new Peer(String(me.id), {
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
      setParticipants(data.participants || []);
      setIsMuted(false);
      setPanelOpen(true);
      playCue("join.mp3");

      // Call existing peers matching election rule
      setTimeout(() => {
        for (const p of (data.participants || []) as VoiceParticipant[]) {
          if (
            p.id !== me.id &&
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

  const maxRoomCount = Math.max(0, ...rooms.map((r) => r.count));
  const currentRoom = rooms.find((r) => r.id === curRoomId);

  const getRoomIcon = (slug: string) => {
    if (slug === "study-room") return "menu_book";
    if (slug === "night-owls") return "dark_mode";
    return "forum";
  };

  return (
    <>
      <section className="pt-3 border-t border-[rgba(19,21,18,0.09)] lg:border-t-0 lg:ks-card lg:p-5">
        <div className="px-2.5 sm:px-0 flex items-center justify-between gap-2.5 mb-2.5">
          <h2 className="inline-flex items-center gap-2 text-[17px] font-extrabold tracking-tight text-[#131512]">
            <FilledIcon name="graphic_eq" size={20} className="text-[#466109]" />
            Voice Lounge
          </h2>
        </div>

        {rooms.length === 0 ? (
          <p className="px-2.5 sm:px-0 text-[13px] text-[#555d4e] py-3">
            No voice rooms available right now.
          </p>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 sm:border sm:rounded-[16px] border-[rgba(19,21,18,0.1)]">
            {rooms.map((r) => {
              const pct = r.max > 0 ? Math.min(100, Math.round((r.count / r.max) * 100)) : 0;
              const isHot = r.count > 0 && r.count === maxRoomCount;
              const inRoom = curRoomId === r.id;
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-7 h-7 rounded-[9px] bg-[#eff4e4] text-[#131512] flex items-center justify-center shrink-0">
                        <FilledIcon name={getRoomIcon(r.slug)} size={16} />
                      </div>
                      <span className="text-[14px] font-extrabold text-[#131512] truncate">
                        {r.name}
                      </span>
                      {isHot && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#c5eb52] text-[#131512] text-[10px] font-extrabold">
                          <FilledIcon name="local_fire_department" size={11} />
                          Live
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-1">
                      {r.avatars.length > 0 && (
                        <div className="flex -space-x-2">
                          {r.avatars.map((a) => (
                            <img
                              key={a.user_id}
                              src={a.pic}
                              alt={a.name}
                              className="w-5 h-5 rounded-full object-cover ring-2 ring-white"
                            />
                          ))}
                        </div>
                      )}
                      <span className="text-[11.5px] font-bold text-[#555d4e]">
                        <span className={r.is_full ? "text-[#d9383a]" : "text-[#131512]"}>
                          {r.count}
                        </span>
                        /{r.max}
                      </span>
                      <div className="w-14 h-1.5 rounded-full bg-[#eff4e4] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 100
                              ? "bg-[#d9383a]"
                              : pct >= 75
                              ? "bg-[#9dc236]"
                              : "bg-[#131512]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {r.is_full && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#d9383a]">
                          <FilledIcon name="block" size={12} />
                          Full
                        </span>
                      )}
                    </div>

                    {r.friends && r.friends.length > 0 && !inRoom && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#466109]">
                        <FilledIcon name="headset_mic" size={13} />
                        <span>{r.friends[0].name} is in here</span>
                      </div>
                    )}
                  </div>

                  {inRoom ? (
                    <button
                      type="button"
                      onClick={() => setPanelOpen(true)}
                      className="px-3.5 py-1.5 rounded-full bg-[#e8f0d6] text-[#131512] border border-[#9dc236] text-[12.5px] font-extrabold cursor-pointer shrink-0"
                    >
                      In Room
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={r.is_full || joiningRoomId === r.id}
                      onClick={() => joinRoom(r.id)}
                      className="ks-btn-primary px-4 py-1.5 text-[12.5px] shrink-0"
                    >
                      {joiningRoomId === r.id ? "Joining..." : "Join"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Voice Room Panel Bottom Sheet / Modal */}
      {panelOpen && currentRoom && (
        <div className="fixed inset-0 bg-black/50 z-[9600] flex items-end md:items-center justify-center p-0 md:p-5 animate-fade-in">
          <div className="bg-white border border-[rgba(19,21,18,0.14)] w-full max-w-[460px] rounded-t-[24px] md:rounded-[24px] p-6 animate-slide-up max-h-[88vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-[19px] font-extrabold text-[#131512]">
                  {currentRoom.name}
                </h3>
                <p className="text-[12px] font-semibold text-[#555d4e]">
                  {participants.length}/{currentRoom.max} listening
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="w-8 h-8 rounded-full bg-[#eff4e4] flex items-center justify-center text-[#131512] cursor-pointer"
              >
                <FilledIcon name="expand_more" size={20} />
              </button>
            </div>

            {reconnecting && (
              <div className="mb-3 px-3 py-2 rounded-[12px] bg-[#e8f0d6] text-[#131512] text-[12px] font-bold flex items-center gap-2 border border-[#9dc236]">
                <FilledIcon name="wifi_tethering" size={16} />
                Reconnecting audio...
              </div>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-[rgba(19,21,18,0.08)] my-2">
              {participants.map((p) => {
                const isMe = p.id === me.id;
                const isFriend = friendIds.includes(p.id);
                const isSent = pendingSentIds.includes(p.id);
                const isRecv = pendingReceivedIds.includes(p.id);
                const vol = peerVolumes[p.id] ?? 100;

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
                          className={`relative rounded-full ${
                            isMe && speaking ? "ring-[3px] ring-[#c5eb52]" : ""
                          }`}
                        >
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
                        </div>
                      </div>

                      {!isMe && (
                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {isFriend ? (
                            me.is_admin ? (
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
                              onClick={() => router.push("/connections")}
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
              })}
            </div>

            <div className="flex gap-3 pt-3 border-t border-[rgba(19,21,18,0.1)]">
              <button
                type="button"
                onClick={toggleMute}
                className={`flex-1 py-3 rounded-full font-extrabold text-[14px] flex items-center justify-center gap-2 cursor-pointer ${
                  isMuted
                    ? "bg-[#fdecec] text-[#d9383a]"
                    : "bg-[#eff4e4] text-[#131512]"
                }`}
              >
                <FilledIcon name={isMuted ? "mic_off" : "mic"} size={20} />
                {isMuted ? "Mic Off" : "Mic On"}
              </button>
              <button
                type="button"
                onClick={leaveRoom}
                className="flex-1 py-3 rounded-full bg-[#d9383a] text-white font-extrabold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <FilledIcon name="logout" size={20} />
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
