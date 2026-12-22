"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface RoomListingDetail {
  id: number;
  campus: string;
  campus_display: string;
  location: string;
  distance_from_campus: string;
  rent: number;
  advance: number;
  room_type: string;
  furnished_status: string;
  current_occupants: number;
  needed_occupants: number;
  gender_preference: string;
  food_preference: string;
  smoking_drinking_preference: string;
  languages_preferred: string;
  available_from_date: string | null;
  custom_note: string;
  contact_info: string;
  images: Array<{ id: number; url: string }>;
  is_saved: boolean;
  is_owner: boolean;
  can_edit: boolean;
  poster: {
    user_id: number;
    name: string;
    profile_pic: string;
    campus_display: string;
    is_face_verified: boolean;
  };
}

export default function RoomListingDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { authenticated, showToast, showConfirm } = useApp();

  const [listing, setListing] = useState<RoomListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editRent, setEditRent] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editContact, setEditContact] = useState("");
  const [editNote, setEditNote] = useState("");

  const loadListing = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/roomfinder/${params.id}/get`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setListing(data.listing);
        setEditRent(String(data.listing.rent || ""));
        setEditLocation(data.listing.location || "");
        setEditContact(data.listing.contact_info || "");
        setEditNote(data.listing.custom_note || "");
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void loadListing();
  }, [loadListing]);

  const handleSaveToggle = async () => {
    if (!listing) return;
    if (!authenticated) {
      router.push(`/login?next=/roomfinder/${listing.id}`);
      return;
    }
    const res = await fetch(`/api/roomfinder/${listing.id}/save`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      setListing({ ...listing, is_saved: Boolean(data.is_saved) });
      showToast(data.is_saved ? "Listing saved!" : "Removed from saved.", "info");
    }
  };

  const handleStartChat = async () => {
    if (!listing) return;
    if (!authenticated) {
      router.push(`/login?next=/roomfinder/${listing.id}`);
      return;
    }
    const res = await fetch("/api/chat/get-or-create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_user_id: listing.poster.user_id }),
    });
    const data = await res.json();
    if (data.success) {
      router.push(`/chat/${listing.poster.user_id}`);
    } else {
      showToast(data.error || "Could not open chat", "error");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    const res = await fetch(`/api/roomfinder/${listing.id}/edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rent: Number(editRent),
        location: editLocation,
        contact_info: editContact,
        custom_note: editNote,
      }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Listing updated!", "success");
      setEditOpen(false);
      void loadListing();
    } else {
      showToast(data.error || "Could not update listing", "error");
    }
  };

  const handleDelete = async () => {
    if (!listing) return;
    const ok = await showConfirm(
      "Remove this room listing permanently?",
      "Delete Listing?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch(`/api/roomfinder/${listing.id}/delete`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      showToast("Listing deleted.");
      router.push("/roomfinder");
    } else {
      showToast(data.error || "Delete failed");
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[980px] pb-20 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <Link
            href="/roomfinder"
            className="ks-tap inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] no-underline hover:border-[#131512]/40"
          >
            <FilledIcon name="arrow_back" size={17} />
            Back to RoomFinder
          </Link>
          {listing?.can_edit && (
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
          <div className="h-96 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white" />
        ) : !listing ? (
          <div className="ks-card p-10 text-center">
            <h2 className="text-xl font-extrabold text-[#131512]">Room listing not found</h2>
          </div>
        ) : (
          <div className="overflow-hidden border-y border-x-0 sm:border sm:rounded-[24px] border-[rgba(19,21,18,0.11)] bg-white">
            {/* Gallery Carousel */}
            <div className="relative aspect-[16/9] max-h-[420px] w-full bg-[#eff4e4]">
              {listing.images.length > 0 ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={listing.images[slide]?.url}
                    alt={listing.location}
                    onClick={() => setLightbox(listing.images[slide]?.url || null)}
                    className="h-full w-full cursor-zoom-in object-cover"
                  />
                  {listing.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setSlide(
                            (s) => (s - 1 + listing.images.length) % listing.images.length
                          )
                        }
                        className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#131512]/80 text-white cursor-pointer"
                      >
                        <FilledIcon name="chevron_left" size={22} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlide((s) => (s + 1) % listing.images.length)}
                        className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#131512]/80 text-white cursor-pointer"
                      >
                        <FilledIcon name="chevron_right" size={22} />
                      </button>
                    </>
                  )}
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-[#7a8272]">
                  <FilledIcon name="apartment" size={64} />
                </div>
              )}
            </div>

            <div className="p-4 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="rounded-md bg-[#e8f0d6] px-3 py-1 text-xs font-extrabold text-[#131512]">
                    {listing.campus_display || listing.campus}
                  </span>
                  <h1 className="mt-2.5 text-2xl font-extrabold text-[#131512] sm:text-3xl">
                    {listing.location}
                  </h1>
                  <p className="mt-1 text-sm font-semibold text-[#555d4e]">
                    {listing.distance_from_campus || "Near campus"} •{" "}
                    {listing.available_from_date
                      ? `Available ${listing.available_from_date}`
                      : "Available now"}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.1)] px-5 py-3 text-right">
                  <p className="text-[11px] font-extrabold uppercase text-[#555d4e]">Monthly Rent</p>
                  <p className="text-2xl font-extrabold text-[#131512]">
                    ₹{listing.rent.toLocaleString("en-IN")}
                  </p>
                  {listing.advance > 0 && (
                    <p className="text-[11px] font-bold text-[#466109]">
                      Deposit ₹{listing.advance.toLocaleString("en-IN")}
                    </p>
                  )}
                </div>
              </div>

              {/* Specs Grid */}
              <div className="mt-5 grid grid-cols-2 divide-x divide-y sm:divide-y-0 sm:grid-cols-4 divide-[rgba(19,21,18,0.1)] rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] overflow-hidden">
                {[
                  { label: "Room Type", value: listing.room_type, icon: "bed" },
                  { label: "Furnished", value: listing.furnished_status, icon: "chair" },
                  {
                    label: "Needed",
                    value: `${listing.needed_occupants} spot(s)`,
                    icon: "group",
                  },
                  { label: "Preference", value: listing.gender_preference, icon: "wc" },
                ].map((spec) => (
                  <div key={spec.label} className="p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase text-[#555d4e]">
                      <FilledIcon name={spec.icon} size={15} className="text-[#466109]" />
                      {spec.label}
                    </div>
                    <p className="mt-1 text-sm font-extrabold capitalize text-[#131512]">
                      {spec.value}
                    </p>
                  </div>
                ))}
              </div>

              {listing.custom_note && (
                <div className="mt-5 rounded-2xl border border-[rgba(19,21,18,0.09)] bg-[#f7f9f2] p-4">
                  <h2 className="mb-1 text-xs font-extrabold uppercase tracking-wider text-[#466109]">
                    Room &amp; Flatmate Notes
                  </h2>
                  <p className="whitespace-pre-wrap text-sm font-medium text-[#131512]">
                    {listing.custom_note}
                  </p>
                </div>
              )}

              {listing.contact_info && (
                <p className="mt-3 text-xs font-extrabold text-[#555d4e]">
                  Contact Info:{" "}
                  <span className="text-[#131512]">{listing.contact_info}</span>
                </p>
              )}

              {/* Poster + Actions */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(19,21,18,0.1)] pt-5">
                <Link
                  href={`/profile/${listing.poster.user_id}`}
                  className="flex items-center gap-3 no-underline"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={listing.poster.profile_pic}
                    alt={listing.poster.name}
                    className="h-11 w-11 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                  />
                  <div>
                    <p className="flex items-center gap-1 text-sm font-extrabold text-[#131512]">
                      {listing.poster.name}
                      {listing.poster.is_face_verified && (
                        <FilledIcon name="verified" size={16} className="text-[#466109]" />
                      )}
                    </p>
                    <p className="text-xs font-semibold text-[#555d4e]">
                      {listing.poster.campus_display}
                    </p>
                  </div>
                </Link>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleSaveToggle}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-extrabold cursor-pointer ${
                      listing.is_saved
                        ? "border-[#c5eb52] bg-[#c5eb52] text-[#131512]"
                        : "border-[rgba(19,21,18,0.14)] bg-[#eff4e4] text-[#131512]"
                    }`}
                  >
                    <FilledIcon name="bookmark" size={17} />
                    {listing.is_saved ? "Saved" : "Save"}
                  </button>
                  {!listing.is_owner && (
                    <button
                      type="button"
                      onClick={handleStartChat}
                      className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-extrabold"
                    >
                      <FilledIcon name="chat" size={17} />
                      Chat with Poster
                    </button>
                  )}
                </div>
              </div>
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
            <h3 className="mb-4 text-lg font-extrabold text-[#131512]">Edit Room Listing</h3>
            <div className="space-y-3">
              <input
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                placeholder="Location"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
              />
              <input
                type="number"
                value={editRent}
                onChange={(e) => setEditRent(e.target.value)}
                placeholder="Rent ₹"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
              />
              <input
                value={editContact}
                onChange={(e) => setEditContact(e.target.value)}
                placeholder="Contact info"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
              />
              <textarea
                rows={3}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Notes"
                className="w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-sm text-[#131512]"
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

      {lightbox && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Room photo" className="max-h-[90vh] max-w-full rounded-2xl" />
        </div>
      )}
    </AppShell>
  );
}
