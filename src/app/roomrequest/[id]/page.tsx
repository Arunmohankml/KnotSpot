"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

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

  const [reqItem, setReqItem] = useState<RoomRequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editNear, setEditNear] = useState("");
  const [editMaxRent, setEditMaxRent] = useState("");
  const [editNote, setEditNote] = useState("");

  const loadReq = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/roomrequests/${params.id}/get`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setReqItem(data.request);
        setEditTitle(data.request.title || "");
        setEditNear(data.request.looking_near || "");
        setEditMaxRent(String(data.request.max_rent || ""));
        setEditNote(data.request.extra_note || "");
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void loadReq();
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
      <div className="mx-auto w-full max-w-[780px] pb-20 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <Link
            href="/roomfinder"
            className="ks-tap inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] no-underline hover:border-[#131512]/40"
          >
            <FilledIcon name="arrow_back" size={17} />
            Back to RoomFinder
          </Link>
          {reqItem?.can_edit && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                <FilledIcon name="edit" size={16} />
                Edit
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1 rounded-full bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2 text-xs font-extrabold text-[#dc2626] cursor-pointer"
              >
                <FilledIcon name="delete" size={16} />
                Delete
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-72 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white" />
        ) : !reqItem ? (
          <div className="ks-card p-10 text-center">
            <h2 className="text-xl font-extrabold text-[#131512]">Room request not found</h2>
          </div>
        ) : (
          <div className="bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] px-3 py-4 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="rounded-md bg-[#e8f0d6] px-3 py-1 text-xs font-extrabold text-[#131512]">
                  {reqItem.campus_display || reqItem.campus}
                </span>
                <h1 className="mt-2.5 text-2xl font-extrabold text-[#131512]">
                  {reqItem.title}
                </h1>
                <p className="mt-1 text-sm font-semibold text-[#555d4e]">
                  Near {reqItem.looking_near} • Move-in {reqItem.move_in_date}
                </p>
              </div>
              <div className="rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.1)] px-4 py-2.5 text-right">
                <p className="text-[10px] font-extrabold uppercase text-[#555d4e]">Budget</p>
                <p className="text-lg font-extrabold text-[#131512]">
                  ₹{reqItem.min_rent}–₹{reqItem.max_rent}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 divide-x divide-y sm:divide-y-0 sm:grid-cols-3 divide-[rgba(19,21,18,0.1)] rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.1)] overflow-hidden">
              <div className="p-3">
                <p className="text-[10px] font-extrabold uppercase text-[#555d4e]">Room Type</p>
                <p className="mt-0.5 text-sm font-extrabold capitalize text-[#131512]">
                  {reqItem.preferred_room_type}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[10px] font-extrabold uppercase text-[#555d4e]">Sharing</p>
                <p className="mt-0.5 text-sm font-extrabold capitalize text-[#131512]">
                  {reqItem.sharing_preference}
                </p>
              </div>
              <div className="p-3 col-span-2 sm:col-span-1">
                <p className="text-[10px] font-extrabold uppercase text-[#555d4e]">
                  Native Place
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-[#131512]">
                  {reqItem.requester.native_place || "Not specified"}
                </p>
              </div>
            </div>

            {reqItem.needed_amenities.length > 0 && (
              <div className="mt-4">
                <p className="mb-1.5 text-xs font-extrabold text-[#466109]">
                  Needed Amenities
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {reqItem.needed_amenities.map((a) => (
                    <span
                      key={a}
                      className="rounded-full bg-[#eff4e4] px-3 py-1 text-xs font-bold text-[#131512]"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {reqItem.extra_note && (
              <p className="mt-4 rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.09)] p-4 text-sm font-medium text-[#131512]">
                {reqItem.extra_note}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(19,21,18,0.1)] pt-5">
              <Link
                href={`/profile/${reqItem.requester.user_id}`}
                className="flex items-center gap-3 no-underline"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={reqItem.requester.profile_pic}
                  alt={reqItem.requester.name}
                  className="h-11 w-11 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                />
                <div>
                  <p className="flex items-center gap-1 text-sm font-extrabold text-[#131512]">
                    {reqItem.requester.name}
                    {reqItem.requester.is_face_verified && (
                      <FilledIcon name="verified" size={16} className="text-[#466109]" />
                    )}
                  </p>
                  <p className="text-xs font-semibold text-[#555d4e]">
                    {reqItem.requester.mother_tongues.join(", ") || reqItem.requester.campus_display}
                  </p>
                </div>
              </Link>

              {!reqItem.is_owner && (
                <button
                  type="button"
                  onClick={handleChat}
                  className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-extrabold"
                >
                  <FilledIcon name="chat" size={17} />
                  Message Requester
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {editOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6"
          >
            <h3 className="mb-4 text-lg font-extrabold text-[#131512]">Edit Room Request</h3>
            <div className="space-y-3">
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Title"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
              />
              <input
                value={editNear}
                onChange={(e) => setEditNear(e.target.value)}
                placeholder="Looking near"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
              />
              <input
                type="number"
                value={editMaxRent}
                onChange={(e) => setEditMaxRent(e.target.value)}
                placeholder="Max rent ₹"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
              />
              <input
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Extra note"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
              />
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="flex-1 rounded-full bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-full bg-[#c5eb52] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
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
