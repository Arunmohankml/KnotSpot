"use client";

import React, { useEffect } from "react";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useVoice, type VoiceRoomSummary } from "@/components/providers/VoiceProvider";

export type { VoiceRoomSummary };

export function VoiceLounge({
  initialRooms,
  initialFriendIds,
  initialPendingSentIds,
  initialPendingReceivedIds,
  loading = false,
}: {
  initialRooms: VoiceRoomSummary[];
  initialFriendIds: number[];
  initialPendingSentIds: number[];
  initialPendingReceivedIds: number[];
  me?: { id: number; name: string; profile_pic: string; is_admin: boolean };
  loading?: boolean;
}) {
  const {
    rooms: ctxRooms,
    curRoomId,
    joiningRoomId,
    openRoomSheet,
    joinRoom,
    hydrateHomeVoice,
  } = useVoice();

  useEffect(() => {
    hydrateHomeVoice({
      rooms: initialRooms,
      friend_ids: initialFriendIds,
      pending_sent_ids: initialPendingSentIds,
      pending_received_ids: initialPendingReceivedIds,
    });
  }, [
    initialRooms,
    initialFriendIds,
    initialPendingSentIds,
    initialPendingReceivedIds,
    hydrateHomeVoice,
  ]);

  const rooms = ctxRooms.length > 0 ? ctxRooms : initialRooms;
  const maxRoomCount = Math.max(0, ...rooms.map((r) => r.count));
  const totalListening = rooms.reduce((acc, r) => acc + r.count, 0);

  const getRoomIcon = (slug: string) => {
    if (slug === "study-room") return "menu_book";
    if (slug === "night-owls") return "dark_mode";
    return "forum";
  };

  return (
    <section className="pt-3 border-t border-[rgba(19,21,18,0.09)] lg:border-t-0 lg:ks-card lg:p-5">
      <div className="px-2.5 sm:px-0 flex items-center justify-between gap-2.5 mb-3">
        <h2 className="inline-flex items-center gap-2 text-[17px] font-extrabold tracking-tight text-[#131512]">
          <FilledIcon name="graphic_eq" size={20} className="text-[#466109]" />
          Voice Lounge
        </h2>
        {totalListening > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0d6] px-2.5 py-1 text-[11px] font-extrabold text-[#466109]">
            <span className="h-2 w-2 rounded-full bg-[#22c55e] animate-pulse" />
            {totalListening} live
          </span>
        )}
      </div>

      {loading && rooms.length === 0 ? (
        <div className="divide-y divide-[rgba(19,21,18,0.07)] bg-white border-y border-x-0 sm:border sm:rounded-[18px] border-[rgba(19,21,18,0.1)] overflow-hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between gap-3 px-3.5 py-3.5">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className="w-9 h-9 rounded-[12px] ks-shimmer shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-28 rounded-full ks-shimmer" />
                  <div className="h-2.5 w-24 rounded-full ks-shimmer" />
                </div>
              </div>
              <div className="h-8 w-14 rounded-full ks-shimmer shrink-0" />
            </div>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <p className="px-2.5 sm:px-0 text-[13px] text-[#555d4e] py-3">
          No voice rooms available right now.
        </p>
      ) : (
        <div className="divide-y divide-[rgba(19,21,18,0.07)] bg-white border-y border-x-0 sm:border sm:rounded-[18px] border-[rgba(19,21,18,0.1)] overflow-hidden animate-fade-in">
          {rooms.map((r) => {
            const pct = r.max > 0 ? Math.min(100, Math.round((r.count / r.max) * 100)) : 0;
            const isHot = r.count > 0 && r.count === maxRoomCount;
            const inRoom = curRoomId === r.id;

            return (
              <div
                key={r.id}
                role="button"
                tabIndex={0}
                onClick={() => openRoomSheet(r)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openRoomSheet(r);
                  }
                }}
                className={`group flex items-center justify-between gap-3 px-3.5 py-3.5 transition-colors cursor-pointer ${
                  inRoom
                    ? "bg-[#f5fae9] hover:bg-[#eff7dc]"
                    : "hover:bg-[#f7f9f2]"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-[12px] flex items-center justify-center shrink-0 transition-colors ${
                        inRoom
                          ? "bg-[#c5eb52] text-[#131512]"
                          : "bg-[#eff4e4] text-[#131512] group-hover:bg-[#e8f0d6]"
                      }`}
                    >
                      <FilledIcon name={getRoomIcon(r.slug)} size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[14.5px] font-extrabold text-[#131512] truncate">
                          {r.name}
                        </span>
                        {inRoom ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#131512] text-[#c5eb52] text-[10px] font-extrabold">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] animate-pulse" />
                            Active
                          </span>
                        ) : isHot ? (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#c5eb52] text-[#131512] text-[10px] font-extrabold">
                            <FilledIcon name="local_fire_department" size={11} />
                            Live
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 mt-1">
                        {r.avatars.length > 0 && (
                          <div className="flex -space-x-2">
                            {r.avatars.slice(0, 4).map((a) => (
                              // eslint-disable-next-line @next/next/no-img-element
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
                        <div className="w-16 h-1.5 rounded-full bg-[#eff4e4] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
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
                    </div>
                  </div>

                  {r.friends && r.friends.length > 0 && !inRoom && (
                    <div className="mt-1.5 pl-11 flex items-center gap-1.5 text-[11px] font-bold text-[#466109]">
                      <FilledIcon name="headset_mic" size={13} />
                      <span>{r.friends[0].name} is in here</span>
                    </div>
                  )}
                </div>

                {inRoom ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openRoomSheet(r);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#131512] text-[#c5eb52] text-[12px] font-extrabold cursor-pointer shrink-0"
                  >
                    Controls
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={r.is_full || joiningRoomId === r.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      joinRoom(r.id);
                    }}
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
  );
}
