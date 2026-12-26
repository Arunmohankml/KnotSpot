"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { getCached, setCached } from "@/lib/swr-cache";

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
  const cacheKey = `room_detail_${params.id}`;

  const [listing, setListing] = useState<RoomListingDetail | null>(() =>
    getCached<RoomListingDetail>(cacheKey, 5 * 60 * 1000)
  );
  const [loading, setLoading] = useState(() => !getCached<RoomListingDetail>(cacheKey, 5 * 60 * 1000));
  const [slide, setSlide] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editRent, setEditRent] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editContact, setEditContact] = useState("");
  const [editNote, setEditNote] = useState("");

  const syncEditFields = (item: RoomListingDetail) => {
    setEditRent(String(item.rent || ""));
    setEditLocation(item.location || "");
    setEditContact(item.contact_info || "");
    setEditNote(item.custom_note || "");
  };

  const loadListing = useCallback(async () => {
    try {
      const res = await fetch(`/api/roomfinder/${params.id}/get`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.listing) {
        setListing(data.listing);
        setCached(cacheKey, data.listing);
        syncEditFields(data.listing);
      }
    } finally {
      setLoading(false);
    }
  }, [params.id, cacheKey]);

  useEffect(() => {
    if (listing) syncEditFields(listing);
    void loadListing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadListing]);

  const handleSaveToggle = async () => {
    if (!listing) return;
    if (!authenticated) {
      router.push(`/login?next=/roomfinder/${listing.id}`);
      return;
    }
    const nextSaved = !listing.is_saved;
    setListing({ ...listing, is_saved: nextSaved });
    const res = await fetch(`/api/roomfinder/${listing.id}/save`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      const updated = { ...listing, is_saved: Boolean(data.is_saved) };
      setListing(updated);
      setCached(cacheKey, updated);
      showToast(data.is_saved ? "Listing saved!" : "Removed from saved.", "info");
    } else {
      setListing(listing);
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
      <div className="mx-auto w-full max-w-[820px] pb-36 sm:pb-16 pt-1">
        {/* Top Action Bar (Icon-only back button) */}
        <header className="mb-3 px-3 sm:px-0 flex items-center justify-between gap-2">
          <Link
            href="/roomfinder"
            aria-label="Back to RoomFinder"
            className="ks-tap flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(19,21,18,0.12)] bg-white text-[#131512] no-underline hover:bg-[#eff4e4]"
          >
            <FilledIcon name="arrow_back" size={20} />
          </Link>

          <div className="flex items-center gap-2">
            {listing && (
              <button
                type="button"
                onClick={handleSaveToggle}
                aria-label={listing.is_saved ? "Unsave listing" : "Save listing"}
                className={`ks-tap flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer ${
                  listing.is_saved
                    ? "border-[#9dc236] bg-[#c5eb52] text-[#131512]"
                    : "border-[rgba(19,21,18,0.12)] bg-white text-[#131512]"
                }`}
              >
                <FilledIcon name={listing.is_saved ? "bookmark" : "bookmark_border"} size={19} />
              </button>
            )}
            {listing?.can_edit && (
              <>
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  aria-label="Edit listing"
                  className="ks-tap flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(19,21,18,0.12)] bg-white text-[#131512] cursor-pointer"
                >
                  <FilledIcon name="edit" size={18} />
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete listing"
                  className="ks-tap flex h-10 w-10 items-center justify-center rounded-full border border-[#fecaca] bg-[#fef2f2] text-[#dc2626] cursor-pointer"
                >
                  <FilledIcon name="delete" size={18} />
                </button>
              </>
            )}
          </div>
        </header>

        {loading ? (
          <div className="overflow-hidden border-y sm:border border-[rgba(19,21,18,0.09)] bg-white sm:rounded-[26px]">
            <div className="aspect-[16/10] w-full ks-shimmer" />
            <div className="p-5 space-y-4">
              <div className="flex justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-5 w-24 rounded-full ks-shimmer" />
                  <div className="h-7 w-3/4 rounded-full ks-shimmer" />
                  <div className="h-3.5 w-1/2 rounded-full ks-shimmer" />
                </div>
                <div className="h-14 w-28 rounded-2xl ks-shimmer shrink-0" />
              </div>
              <div className="h-16 w-full rounded-2xl ks-shimmer" />
              <div className="h-20 w-full rounded-2xl ks-shimmer" />
            </div>
          </div>
        ) : !listing ? (
          <div className="ks-card p-10 text-center">
            <FilledIcon name="apartment" size={40} className="mx-auto text-[#7a8272] mb-2" />
            <h2 className="text-lg font-extrabold text-[#131512]">Room listing not found</h2>
          </div>
        ) : (
          <div className="overflow-hidden border-y border-x-0 sm:border sm:rounded-[26px] border-[rgba(19,21,18,0.1)] bg-white animate-fade-in">
            {/* Gallery Carousel */}
            <div className="relative aspect-[16/10] max-h-[420px] w-full bg-[#eff4e4]">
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
                        aria-label="Previous photo"
                        className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#131512]/75 text-white backdrop-blur-sm cursor-pointer"
                      >
                        <FilledIcon name="chevron_left" size={22} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlide((s) => (s + 1) % listing.images.length)}
                        aria-label="Next photo"
                        className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#131512]/75 text-white backdrop-blur-sm cursor-pointer"
                      >
                        <FilledIcon name="chevron_right" size={22} />
                      </button>
                      <span className="absolute bottom-3 right-3 rounded-full bg-[#131512]/75 px-2.5 py-1 text-[11px] font-extrabold text-white backdrop-blur-sm">
                        {slide + 1} / {listing.images.length}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-[#7a8272]">
                  <FilledIcon name="apartment" size={56} />
                </div>
              )}
              <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-extrabold text-[#131512] shadow-sm backdrop-blur-sm">
                {listing.campus_display || listing.campus}
              </span>
            </div>

            {/* Core Info */}
            <div className="p-4 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-[22px] sm:text-[26px] font-extrabold leading-tight tracking-tight text-[#131512]">
                    {listing.location}
                  </h1>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold text-[#555d4e]">
                    <span className="inline-flex items-center gap-1">
                      <FilledIcon name="near_me" size={14} className="text-[#131512]" />
                      {listing.distance_from_campus || "Near campus"}
                    </span>
                    <span>•</span>
                    <span>
                      {listing.available_from_date
                        ? `From ${listing.available_from_date}`
                        : "Available now"}
                    </span>
                  </p>
                </div>

                <div className="shrink-0 rounded-[18px] bg-[#131512] px-4 py-2.5 text-right text-white">
                  <p className="text-[20px] sm:text-[22px] font-extrabold leading-none text-[#c5eb52]">
                    ₹{listing.rent.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/75">
                    per month
                  </p>
                  {listing.advance > 0 && (
                    <p className="mt-1 text-[10.5px] font-extrabold text-[#e8f0d6] border-t border-white/15 pt-1">
                      + ₹{listing.advance.toLocaleString("en-IN")} deposit
                    </p>
                  )}
                </div>
              </div>

              {/* Sleek 2x2 (4-col desktop) Room Spec Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { title: "Room Type", label: listing.room_type, icon: "bed" },
                  { title: "Furnishing", label: `${listing.furnished_status} furnished`, icon: "chair" },
                  { title: "Vacancy", label: `${listing.needed_occupants} spot(s) left`, icon: "group" },
                  { title: "Preference", label: `For ${listing.gender_preference}`, icon: "wc" },
                ].map((spec) => (
                  <div
                    key={spec.title}
                    className="flex items-center gap-2.5 rounded-2xl border border-[rgba(19,21,18,0.08)] bg-[#f7f9f2] px-3 py-2.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#e8f0d6] text-[#131512]">
                      <FilledIcon name={spec.icon} size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#555d4e]">
                        {spec.title}
                      </p>
                      <p className="truncate text-[12.5px] font-extrabold capitalize text-[#131512]">
                        {spec.label}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Extra Metadata Pills (Food, Lifestyle, Languages) */}
              {(listing.food_preference ||
                listing.smoking_drinking_preference ||
                listing.languages_preferred) && (
                <div className="flex flex-wrap gap-2">
                  {listing.food_preference && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] px-3 py-1 text-[12px] font-bold text-[#131512] capitalize">
                      <FilledIcon name="restaurant" size={14} className="text-[#131512]" />
                      {listing.food_preference}
                    </span>
                  )}
                  {listing.smoking_drinking_preference && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] px-3 py-1 text-[12px] font-bold text-[#131512] capitalize">
                      <FilledIcon name="smoke_free" size={14} className="text-[#131512]" />
                      {listing.smoking_drinking_preference}
                    </span>
                  )}
                  {listing.languages_preferred && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] px-3 py-1 text-[12px] font-bold text-[#131512]">
                      <FilledIcon name="translate" size={14} className="text-[#131512]" />
                      {listing.languages_preferred}
                    </span>
                  )}
                </div>
              )}

              {/* Notes */}
              {listing.custom_note && (
                <div className="border-t border-[rgba(19,21,18,0.08)] pt-4">
                  <p className="whitespace-pre-wrap text-[14px] font-medium leading-relaxed text-[#2b2e29]">
                    {listing.custom_note}
                  </p>
                </div>
              )}

              {/* Poster Card + Desktop Call & Chat CTAs */}
              {(() => {
                const rawContact = (listing.contact_info || "").trim();
                const digits = rawContact.replace(/[\s\-()]/g, "");
                const isPhone = /^\+?\d{7,15}$/.test(digits);
                const igHandle = rawContact
                  .replace(/^@/, "")
                  .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
                  .replace(/\/$/, "");

                return (
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(19,21,18,0.08)] pt-4">
                    <Link
                      href={`/profile/${listing.poster.user_id}`}
                      className="flex items-center gap-3 no-underline group"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={listing.poster.profile_pic}
                        alt={listing.poster.name}
                        className="h-11 w-11 rounded-full border border-[rgba(19,21,18,0.12)] object-cover"
                      />
                      <div>
                        <p className="flex items-center gap-1 text-[14.5px] font-extrabold text-[#131512] group-hover:text-[#131512]">
                          {listing.poster.name}
                          {listing.poster.is_face_verified && (
                            <FilledIcon name="verified" size={16} className="text-[#131512]" />
                          )}
                        </p>
                        <p className="text-[12px] font-semibold text-[#555d4e]">
                          {listing.poster.campus_display} • View profile
                        </p>
                      </div>
                    </Link>

                    <div className="hidden sm:flex items-center gap-2.5">
                      {rawContact &&
                        (isPhone ? (
                          <a
                            href={`tel:${digits}`}
                            className="inline-flex items-center gap-2 rounded-full border border-[rgba(19,21,18,0.14)] bg-[#eff4e4] px-5 py-3 text-[13.5px] font-extrabold text-[#131512] no-underline hover:bg-[#e8f0d6] transition-colors"
                          >
                            <FilledIcon name="call" size={17} className="text-[#131512]" />
                            <span>Call {rawContact}</span>
                          </a>
                        ) : (
                          <a
                            href={`https://instagram.com/${igHandle}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-full border border-[rgba(19,21,18,0.14)] bg-[#eff4e4] px-5 py-3 text-[13.5px] font-extrabold text-[#131512] no-underline hover:bg-[#e8f0d6] transition-colors"
                          >
                            <FilledIcon name="alternate_email" size={17} className="text-[#131512]" />
                            <span>@{igHandle}</span>
                          </a>
                        ))}

                      {!listing.is_owner && (
                        <button
                          type="button"
                          onClick={handleStartChat}
                          className="ks-btn-primary inline-flex items-center gap-2 px-6 py-3 text-[13.5px]"
                        >
                          <FilledIcon name="chat" size={18} />
                          Chat with Poster
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Sticky Bottom CTA (Call + Chat side-by-side) */}
      {listing && (!listing.is_owner || listing.contact_info) && (() => {
        const rawContact = (listing.contact_info || "").trim();
        const digits = rawContact.replace(/[\s\-()]/g, "");
        const isPhone = /^\+?\d{7,15}$/.test(digits);
        const igHandle = rawContact
          .replace(/^@/, "")
          .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
          .replace(/\/$/, "");

        return (
          <div className="fixed bottom-[76px] inset-x-3 z-30 sm:hidden">
            <div className="flex items-center gap-2.5 rounded-full bg-white/95 p-1.5 shadow-[0_12px_32px_rgba(19,21,18,0.16)] border border-[rgba(19,21,18,0.1)] backdrop-blur-md">
              {rawContact &&
                (isPhone ? (
                  <a
                    href={`tel:${digits}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#131512] py-3 px-4 text-[13.5px] font-extrabold text-[#c5eb52] no-underline active:scale-[0.98] transition"
                  >
                    <FilledIcon name="call" size={17} />
                    <span>Call</span>
                  </a>
                ) : (
                  <a
                    href={`https://instagram.com/${igHandle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#131512] py-3 px-4 text-[13px] font-extrabold text-[#c5eb52] no-underline active:scale-[0.98] transition"
                  >
                    <FilledIcon name="alternate_email" size={16} />
                    <span className="truncate">Instagram</span>
                  </a>
                ))}

              {!listing.is_owner && (
                <button
                  type="button"
                  onClick={handleStartChat}
                  className="ks-btn-primary flex-[1.4] py-3 px-4 text-[13.5px] flex items-center justify-center gap-2"
                >
                  <FilledIcon name="chat" size={18} />
                  <span className="truncate">Chat with {listing.poster.name.split(" ")[0]}</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Edit Listing Modal (Labeled Inputs) */}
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
              <h3 className="text-lg font-extrabold text-[#131512]">Edit Room Listing</h3>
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
                Location / Building
              </label>
              <input
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                placeholder="e.g. Estancia Tower 2"
                className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                Monthly Rent (₹)
              </label>
              <input
                type="number"
                value={editRent}
                onChange={(e) => setEditRent(e.target.value)}
                placeholder="e.g. 8500"
                className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                Contact Info (Optional)
              </label>
              <input
                value={editContact}
                onChange={(e) => setEditContact(e.target.value)}
                placeholder="Phone number or @instagram"
                className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                Notes &amp; House Rules
              </label>
              <textarea
                rows={3}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="AC, WiFi, flat rules, sharing details..."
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

      {lightbox && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Room photo" className="max-h-[90vh] max-w-full rounded-2xl" />
        </div>
      )}
    </AppShell>
  );
}
