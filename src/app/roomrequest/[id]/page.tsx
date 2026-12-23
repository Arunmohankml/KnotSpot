"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { getCached, setCached } from "@/lib/swr-cache";

interface RoomRequestDetail {
  id: number;
  title: string;
  campus: string;
  campus_display: string;
  looking_near: string;
  min_rent: number;
  max_rent: number;
  preferred_room_type: string;
  sharing_preference: string;
  needed_amenities: string[];
  move_in_date: string;
  extra_note: string;
  is_owner: boolean;
  can_edit: boolean;
  requester: {
    user_id: number;
    name: string;
    profile_pic: string;
    campus_display: string;
    is_face_verified: boolean;
    mother_tongues: string[];
    languages: string[];
    native_place: string;
  };
}

export default function RoomRequestDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { authenticated, showToast, showConfirm } = useApp();
  const cacheKey = `room_req_${params.id}`;

  const [reqItem, setReqItem] = useState<RoomRequestDetail | null>(() =>
    getCached<RoomRequestDetail>(cacheKey, 5 * 60 * 1000)
  );
  const [loading, setLoading] = useState(() => !getCached<RoomRequestDetail>(cacheKey, 5 * 60 * 1000));
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editNear, setEditNear] = useState("");
  const [editMaxRent, setEditMaxRent] = useState("");
  const [editNote, setEditNote] = useState("");

  const syncEdit = (item: RoomRequestDetail) => {
    setEditTitle(item.title || "");
    setEditNear(item.looking_near || "");
    setEditMaxRent(String(item.max_rent || ""));
    setEditNote(item.extra_note || "");
  };

  const loadReq = useCallback(async () => {
    try {
      const res = await fetch(`/api/roomrequests/${params.id}/get`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.request) {
        setReqItem(data.request);
        setCached(cacheKey, data.request);
        syncEdit(data.request);
      }
    } finally {
      setLoading(false);
    }
  }, [params.id, cacheKey]);

  useEffect(() => {
    if (reqItem) syncEdit(reqItem);
    void loadReq();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadReq]);

  const handleChat = async () => {
    if (!reqItem) return;
    if (!authenticated) {
      router.push(`/login?next=/roomrequest/${reqItem.id}`);
      return;
    }
    const res = await fetch("/api/chat/get-or-create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_user_id: reqItem.requester.user_id }),
    });
    const data = await res.json();
    if (data.success) {
      router.push(`/chat/${reqItem.requester.user_id}`);
    } else {
      showToast(data.error || "Could not open chat", "error");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqItem) return;
    const res = await fetch(`/api/roomrequests/${reqItem.id}/edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        looking_near: editNear,
        max_rent: Number(editMaxRent),
        extra_note: editNote,
      }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Request updated!", "success");
      setEditOpen(false);
      void loadReq();
    } else {
      showToast(data.error || "Update failed", "error");
    }
  };

  const handleDelete = async () => {
    if (!reqItem) return;
    const ok = await showConfirm(
      "Remove this roommate request?",
      "Delete Request?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch(`/api/roomrequests/${reqItem.id}/delete`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      showToast("Request deleted.");
      router.push("/roomfinder");
    } else {
      showToast(data.error || "Delete failed");
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[740px] pb-28 sm:pb-16 pt-1">
        {/* Icon-only back button */}
        <header className="mb-3 px-3 sm:px-0 flex items-center justify-between gap-2">
          <Link
            href="/roomfinder?tab=requests"
            aria-label="Back to RoomFinder"
            className="ks-tap flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(19,21,18,0.12)] bg-white text-[#131512] no-underline hover:bg-[#eff4e4]"
          >
            <FilledIcon name="arrow_back" size={20} />
          </Link>
          {reqItem?.can_edit && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                aria-label="Edit request"
                className="ks-tap flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(19,21,18,0.12)] bg-white text-[#131512] cursor-pointer"
              >
                <FilledIcon name="edit" size={18} />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Delete request"
                className="ks-tap flex h-10 w-10 items-center justify-center rounded-full border border-[#fecaca] bg-[#fef2f2] text-[#dc2626] cursor-pointer"
              >
                <FilledIcon name="delete" size={18} />
              </button>
            </div>
          )}
        </header>

        {loading ? (
          <div className="bg-white border-y sm:border border-[rgba(19,21,18,0.09)] sm:rounded-[26px] p-5 sm:p-7 space-y-5">
            <div className="flex justify-between gap-3">
              <div className="space-y-2 flex-1">
                <div className="h-5 w-24 rounded-full ks-shimmer" />
                <div className="h-7 w-4/5 rounded-full ks-shimmer" />
                <div className="h-3.5 w-1/2 rounded-full ks-shimmer" />
              </div>
              <div className="h-14 w-28 rounded-2xl ks-shimmer shrink-0" />
            </div>
            <div className="h-16 w-full rounded-2xl ks-shimmer" />
            <div className="h-16 w-full rounded-2xl ks-shimmer" />
          </div>
        ) : !reqItem ? (
          <div className="ks-card p-10 text-center">
            <FilledIcon name="person_search" size={40} className="mx-auto text-[#7a8272] mb-2" />
            <h2 className="text-lg font-extrabold text-[#131512]">Room request not found</h2>
          </div>
        ) : (
          <div className="bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[26px] overflow-hidden animate-fade-in">
            {/* Clean Top Requester + Budget Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(19,21,18,0.08)] bg-[#f7f9f2] px-4 py-4 sm:px-7 sm:py-5">
              <Link
                href={`/profile/${reqItem.requester.user_id}`}
                className="flex items-center gap-3 min-w-0 no-underline group"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={reqItem.requester.profile_pic}
                  alt={reqItem.requester.name}
                  className="h-12 w-12 rounded-full border border-[rgba(19,21,18,0.14)] object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-[15px] font-extrabold text-[#131512] group-hover:text-[#466109] truncate">
                    {reqItem.requester.name}
                    {reqItem.requester.is_face_verified && (
                      <FilledIcon name="verified" size={15} className="text-[#466109] shrink-0" />
                    )}
                  </p>
                  <p className="text-[12px] font-semibold text-[#555d4e] truncate">
                    {reqItem.campus_display || reqItem.campus} · View profile
                  </p>
                </div>
              </Link>

              <div className="shrink-0 rounded-2xl bg-[#131512] px-4 py-2 text-right">
                <p className="text-[15px] sm:text-[17px] font-black leading-none text-[#c5eb52]">
                  ₹{reqItem.min_rent.toLocaleString("en-IN")} – ₹{reqItem.max_rent.toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-[9.5px] font-bold uppercase tracking-wider text-white/70">
                  Monthly Budget
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-7 space-y-5">
              <div>
                <h1 className="text-[20px] sm:text-[24px] font-extrabold leading-snug tracking-tight text-[#131512]">
                  {reqItem.title}
                </h1>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold text-[#555d4e]">
                  <span className="inline-flex items-center gap-1">
                    <FilledIcon name="location_on" size={15} className="text-[#466109]" />
                    Near {reqItem.looking_near}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <FilledIcon name="calendar_month" size={15} className="text-[#466109]" />
                    Move-in{" "}
                    {new Date(reqItem.move_in_date).toString() !== "Invalid Date"
                      ? new Date(reqItem.move_in_date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : reqItem.move_in_date}
                  </span>
                </p>
              </div>

              {/* Structured Spec Table */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[rgba(19,21,18,0.08)] rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2]">
                <div className="px-3.5 py-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#7a8272]">
                    Room Type
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-extrabold capitalize text-[#131512] truncate">
                    {reqItem.preferred_room_type}
                  </p>
                </div>
                <div className="px-3.5 py-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#7a8272]">
                    Sharing
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-extrabold capitalize text-[#131512] truncate">
                    {reqItem.sharing_preference || "Any"}
                  </p>
                </div>
                <div className="px-3.5 py-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#7a8272]">
                    Hometown
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-extrabold text-[#131512] truncate">
                    {reqItem.requester.native_place || "Not specified"}
                  </p>
                </div>
                <div className="px-3.5 py-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#7a8272]">
                    Languages
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-extrabold text-[#131512] truncate">
                    {reqItem.requester.mother_tongues.length > 0
                      ? reqItem.requester.mother_tongues.join(", ")
                      : "Any"}
                  </p>
                </div>
              </div>

              {reqItem.needed_amenities.length > 0 && (
                <div className="border-t border-[rgba(19,21,18,0.08)] pt-4">
                  <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#7a8272]">
                    Must-Have Amenities
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-2 gap-x-4">
                    {reqItem.needed_amenities.map((a) => (
                      <div key={a} className="flex items-center gap-1.5 text-[13px] font-bold text-[#131512]">
                        <FilledIcon name="check_circle" size={16} className="text-[#466109] shrink-0" />
                        <span className="truncate">{a}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {reqItem.extra_note && (
                <div className="border-t border-[rgba(19,21,18,0.08)] pt-4">
                  <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-[#7a8272]">
                    Note
                  </p>
                  <p className="text-[14px] font-medium leading-relaxed text-[#2b2e29]">
                    {reqItem.extra_note}
                  </p>
                </div>
              )}

              {!reqItem.is_owner && (
                <div className="hidden sm:flex justify-end border-t border-[rgba(19,21,18,0.08)] pt-4">
                  <button
                    type="button"
                    onClick={handleChat}
                    className="ks-btn-primary inline-flex items-center gap-2 px-6 py-3 text-[13.5px]"
                  >
                    <FilledIcon name="chat" size={18} />
                    Message {reqItem.requester.name.split(" ")[0]}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Sticky Bottom CTA */}
      {reqItem && !reqItem.is_owner && (
        <div className="fixed bottom-[76px] inset-x-3 z-30 sm:hidden">
          <button
            type="button"
            onClick={handleChat}
            className="ks-btn-primary w-full py-3.5 text-[14.5px] flex items-center justify-center gap-2 shadow-lg"
          >
            <FilledIcon name="chat" size={19} />
            Message {reqItem.requester.name.split(" ")[0]}
          </button>
        </div>
      )}

      {editOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[26px] sm:rounded-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 space-y-3.5 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#131512]">Edit Room Request</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                Headline
              </label>
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="e.g. Looking for 2BHK near Estancia"
                className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                Preferred Locality / Gate
              </label>
              <input
                value={editNear}
                onChange={(e) => setEditNear(e.target.value)}
                placeholder="e.g. Potheri / Main Gate"
                className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                Max Budget (₹ / month)
              </label>
              <input
                type="number"
                value={editMaxRent}
                onChange={(e) => setEditMaxRent(e.target.value)}
                placeholder="e.g. 9000"
                className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                Short Note
              </label>
              <textarea
                rows={2}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Any preference or detail..."
                className="w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-sm font-medium text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>
            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="flex-1 rounded-full bg-[#eff4e4] py-3 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ks-btn-primary flex-1 py-3 text-xs font-extrabold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
