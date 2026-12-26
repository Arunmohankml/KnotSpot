"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { useApp } from "@/components/providers/AppProvider";
import { getCached, setCached } from "@/lib/swr-cache";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { AppFooter } from "@/components/ui/AppFooter";
import {
  CAMPUS_CHOICES,
  FURNISHED_CHOICES,
  LANGUAGE_OPTIONS,
  ROOM_AMENITIES,
  ROOM_TYPES,
} from "@/lib/campus-config";

interface RoomListingItem {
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
  available_from_date: string | null;
  custom_note: string;
  images: string[];
  is_saved: boolean;
  is_owner: boolean;
  poster: {
    user_id: number;
    name: string;
    profile_pic: string;
    is_face_verified: boolean;
  };
}

interface RoomRequestItem {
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
  requester: {
    user_id: number;
    name: string;
    profile_pic: string;
    is_face_verified: boolean;
    mother_tongues: string[];
    languages: string[];
    native_place: string;
  };
}

function EditableValuePill({
  displayValue,
  rawValue,
  onCommit,
  dark = false,
  numeric = true,
  placeholder = "0",
}: {
  displayValue: string;
  rawValue: string;
  onCommit: (next: string) => void;
  dark?: boolean;
  numeric?: boolean;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(rawValue);

  const commit = () => {
    setEditing(false);
    if (numeric) {
      const cleaned = draft.replace(/[^0-9]/g, "");
      onCommit(cleaned === "" ? "0" : String(Math.max(0, parseInt(cleaned, 10))));
    } else {
      const trimmed = draft.trim();
      if (!trimmed) return;
      onCommit(/^\d+(\.\d+)?$/.test(trimmed) ? `${trimmed} km` : trimmed);
    }
  };

  if (editing) {
    return (
      <input
        autoFocus
        type="text"
        inputMode={numeric ? "numeric" : "text"}
        value={draft}
        placeholder={placeholder}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            setEditing(false);
          }
        }}
        className={`w-24 rounded-full px-2.5 py-0.5 text-right text-xs font-black outline-none ring-2 ${
          dark
            ? "bg-[#131512] text-[#c5eb52] ring-[#c5eb52]"
            : "bg-white text-[#131512] ring-[#131512]"
        }`}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(numeric ? rawValue : rawValue.replace(/\s*km$/i, ""));
        setEditing(true);
      }}
      title="Tap to type exact value"
      className={`rounded-full px-2.5 py-0.5 text-xs font-black cursor-text transition hover:scale-105 active:scale-95 ${
        dark
          ? "bg-[#131512] text-[#c5eb52]"
          : "bg-white border border-[rgba(19,21,18,0.12)] text-[#131512]"
      }`}
    >
      {displayValue}
    </button>
  );
}

const FILTER_KEY = "knotspot_roomfinder_filters_v1";

const ROOM_DETAIL_OPTIONS = [
  "AC",
  "WiFi",
  "Maid",
  "Washing Machine",
  "Fridge",
  "Geyser",
  "Attached Washroom",
  "Balcony",
  "Power Backup",
  "Parking",
  "Veg Only",
  "Non-Veg Allowed",
  "Chill / No Curfew",
  "No Smoking",
  "Study Friendly",
] as const;

export default function RoomFinderPage() {
  const router = useRouter();
  const { authenticated, user, showToast } = useApp();

  const [tab, setTab] = useState<"rooms" | "requests">("rooms");
  const [listings, setListings] = useState<RoomListingItem[]>([]);
  const [requests, setRequests] = useState<RoomRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [slideIdx, setSlideIdx] = useState<Record<number, number>>({});

  // Persisted filters
  const [search, setSearch] = useState("");
  const [campus, setCampus] = useState("");
  const [gender, setGender] = useState("");
  const [roomType, setRoomType] = useState("");
  const [furnished, setFurnished] = useState("");
  const [minRent, setMinRent] = useState("");
  const [maxRent, setMaxRent] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [amenity, setAmenity] = useState("");
  const [motherTongue, setMotherTongue] = useState("");
  const [filterModalOpen, setFilterModalOpen] = useState(false);

  // Create modals
  const [createRoomOpen, setCreateRoomOpen] = useState(false);
  const [createReqOpen, setCreateReqOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Room Form
  const [rfCampus, setRfCampus] = useState("");
  const [rfLocation, setRfLocation] = useState("");
  const [rfDistance, setRfDistance] = useState("1 km");
  const [rfRent, setRfRent] = useState("8500");
  const [rfAdvance, setRfAdvance] = useState("15000");
  const [rfType, setRfType] = useState("shared");
  const [rfFurnished, setRfFurnished] = useState("semi");
  const [rfCurrOcc, setRfCurrOcc] = useState("1");
  const [rfNeedOcc, setRfNeedOcc] = useState("1");
  const [rfGender, setRfGender] = useState("any");
  const [rfAvailDate, setRfAvailDate] = useState("");
  const [rfContact, setRfContact] = useState("");
  const [rfDetailTags, setRfDetailTags] = useState<string[]>([]);
  const [rfDetailsOpen, setRfDetailsOpen] = useState(false);
  const [rfNote, setRfNote] = useState("");
  const [rfFiles, setRfFiles] = useState<File[]>([]);
  const [rfPreviewUrls, setRfPreviewUrls] = useState<string[]>([]);

  useEffect(() => {
    const urls = rfFiles.map((f) => URL.createObjectURL(f));
    setRfPreviewUrls(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [rfFiles]);

  // Request Form
  const [rqTitle, setRqTitle] = useState("");
  const [rqCampus, setRqCampus] = useState("");
  const [rqNear, setRqNear] = useState("");
  const [rqMinRent, setRqMinRent] = useState("4000");
  const [rqMaxRent, setRqMaxRent] = useState("10000");
  const [rqType, setRqType] = useState("shared");
  const [rqShare, setRqShare] = useState("any");
  const [rqAmenities, setRqAmenities] = useState<string[]>([]);
  const [rqMoveIn, setRqMoveIn] = useState("");
  const [rqNote, setRqNote] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FILTER_KEY);
      if (saved) {
        const f = JSON.parse(saved);
        if (f.campus) setCampus(f.campus);
        if (f.gender) setGender(f.gender);
        if (f.roomType) setRoomType(f.roomType);
        if (f.furnished) setFurnished(f.furnished);
        if (f.minRent) setMinRent(f.minRent);
        if (f.maxRent) setMaxRent(f.maxRent);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (user?.profile?.campus) {
      if (!rfCampus) setRfCampus(user.profile.campus);
      if (!rqCampus) setRqCampus(user.profile.campus);
    }
  }, [user?.profile?.campus, rfCampus, rqCampus]);

  useEffect(() => {
    try {
      localStorage.setItem(
        FILTER_KEY,
        JSON.stringify({ campus, gender, roomType, furnished, minRent, maxRent })
      );
    } catch {
      // ignore
    }
  }, [campus, gender, roomType, furnished, minRent, maxRent]);

  const loadData = useCallback(async (silent = false) => {
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (campus) qs.set("campus", campus);
    if (gender) qs.set("gender", gender);
    if (roomType) qs.set("room_type", roomType);
    if (minRent) qs.set("min_rent", minRent);
    if (maxRent) qs.set("max_rent", maxRent);

    if (tab === "rooms") {
      if (furnished) qs.set("furnished", furnished);
      if (savedOnly) qs.set("saved_only", "true");
    } else {
      if (amenity) qs.set("amenity", amenity);
      if (motherTongue) qs.set("mother_tongue", motherTongue);
    }

    const cacheKey = `rf_${tab}_${qs.toString()}`;
    const cached = getCached<RoomListingItem[] | RoomRequestItem[]>(cacheKey, 15 * 60 * 1000);
    if (cached && !silent) {
      if (tab === "rooms") setListings(cached as RoomListingItem[]);
      else setRequests(cached as RoomRequestItem[]);
      setLoading(false);
    } else if (!silent) {
      setLoading(true);
    }

    try {
      if (tab === "rooms") {
        const res = await fetch(`/api/roomfinder/list?${qs.toString()}`, { cache: "no-store" });
        const data = await res.json();
        if (data.success) {
          const list = data.listings || [];
          setListings(list);
          setCached(cacheKey, list);
        }
      } else {
        const res = await fetch(`/api/roomrequests/list?${qs.toString()}`, { cache: "no-store" });
        const data = await res.json();
        if (data.success) {
          const list = data.requests || [];
          setRequests(list);
          setCached(cacheKey, list);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [
    tab,
    search,
    campus,
    gender,
    roomType,
    furnished,
    minRent,
    maxRent,
    savedOnly,
    amenity,
    motherTongue,
  ]);

  useEffect(() => {
    const t = setTimeout(() => void loadData(), 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const toggleSave = async (listingId: number) => {
    if (!authenticated) {
      router.push("/login?next=/roomfinder");
      return;
    }
    const res = await fetch(`/api/roomfinder/${listingId}/save`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      setListings((prev) =>
        prev.map((l) => (l.id === listingId ? { ...l, is_saved: Boolean(data.is_saved) } : l))
      );
      showToast(data.is_saved ? "Saved listing!" : "Removed from saved.");
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfCampus || !rfLocation.trim() || Number(rfRent) <= 0) {
      showToast("Campus, location, and valid rent are required.");
      return;
    }
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("campus", rfCampus);
      form.append("location", rfLocation.trim());
      form.append("distance_from_campus", rfDistance.trim());
      form.append("rent", rfRent);
      form.append("advance", rfAdvance || "0");
      form.append("room_type", rfType);
      form.append("furnished_status", rfFurnished);
      form.append("current_occupants", rfCurrOcc);
      form.append("needed_occupants", rfNeedOcc);
      form.append("gender_preference", rfGender);
      if (rfAvailDate) form.append("available_from_date", rfAvailDate);
      form.append("contact_info", rfContact.trim());
      const combinedNote = [
        rfDetailTags.length > 0 ? rfDetailTags.join(" • ") : "",
        rfNote.trim(),
      ]
        .filter(Boolean)
        .join("\n\n");
      form.append("custom_note", combinedNote);
      rfFiles.slice(0, 5).forEach((f) => form.append("images", f));

      const res = await fetch("/api/roomfinder/create", { method: "POST", body: form });
      const data = await res.json();
      if (data.success) {
        showToast("Room listing published!");
        setCreateRoomOpen(false);
        setRfDetailTags([]);
        setRfDetailsOpen(false);
        setRfNote("");
        setRfFiles([]);
        void loadData(true);
      } else {
        showToast(data.error || "Could not create listing");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/roomrequests/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: rqTitle.trim(),
          campus: rqCampus,
          looking_near: rqNear.trim(),
          min_rent: Number(rqMinRent),
          max_rent: Number(rqMaxRent),
          preferred_room_type: rqType,
          sharing_preference: rqShare,
          needed_amenities: rqAmenities,
          move_in_date: rqMoveIn,
          extra_note: rqNote.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Room request posted!");
        setCreateReqOpen(false);
        setTab("requests");
        void loadData(true);
      } else if (data.error === "profile_incomplete") {
        showToast(data.message);
        router.push("/edit-profile");
      } else {
        showToast(data.error || "Could not post room request");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const campusOptions = [
    { value: "", label: "All Campuses" },
    ...CAMPUS_CHOICES.map((c) => ({ value: c, label: c })),
  ];

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1220px] pb-16 pt-0 sm:pt-1">
        <MobilePageHeader title="RoomFinder" />

        {/* Header */}
        <div className="hidden lg:flex mb-4 flex-wrap items-center justify-between gap-3">
          <div className="hidden lg:block">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#131512] sm:text-3xl">
              Room &amp; Roommate Finder
            </h1>
            <p className="text-xs font-semibold text-[#555d4e] mt-0.5">
              Zero-broker student flats, PGs &amp; shared rooms
            </p>
          </div>

          <div className="hidden lg:flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (!authenticated) {
                  router.push("/login?next=/roomfinder");
                  return;
                }
                setCreateReqOpen(true);
              }}
              className="ks-tap inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2.5 text-xs font-extrabold text-[#131512] hover:border-[#131512]/40 cursor-pointer"
            >
              <FilledIcon name="person_search" size={17} className="text-[#131512]" />
              Post Request
            </button>
            <button
              type="button"
              onClick={() => {
                if (!authenticated) {
                  router.push("/login?next=/roomfinder");
                  return;
                }
                setCreateRoomOpen(true);
              }}
              className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-extrabold"
            >
              <FilledIcon name="add_home" size={17} />
              List a Room
            </button>
          </div>
        </div>

        {/* Segmented Tabs & Search Controls */}
        <div className="sticky top-[52px] z-20 mb-2 bg-[#f7f9f2]/95 px-2.5 py-2 backdrop-blur-md lg:static lg:mb-3 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <SegmentedTabs
            activeId={tab}
            onChange={setTab}
            rounded="2xl"
            className="w-full sm:w-[340px] shrink-0"
            items={[
              { id: "rooms", label: "Available Rooms", icon: "bed" },
              { id: "requests", label: "Room Requests", icon: "search" },
            ]}
          />

          <div className="flex flex-1 items-center gap-2 sm:justify-end">
            <div className="relative min-w-[150px] flex-1 sm:max-w-xs">
              <FilledIcon
                name="search"
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7a8272]"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search locality, flat, campus..."
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-white pl-9 pr-3 text-xs font-semibold text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512]"
              />
            </div>

            {tab === "rooms" && authenticated && (
              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                aria-label="Saved rooms"
                title="Saved"
                className={`ks-tap inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold cursor-pointer shrink-0 sm:px-3.5 ${
                  savedOnly
                    ? "border-[#c5eb52] bg-[#c5eb52] text-[#131512]"
                    : "border-[rgba(19,21,18,0.14)] bg-white text-[#131512] hover:border-[#131512]/40"
                }`}
              >
                <FilledIcon name="bookmark" size={17} />
                <span className="hidden sm:inline">Saved</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setFilterModalOpen(true)}
              aria-label="Filters"
              title="Filters"
              className="ks-tap inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-2.5 text-xs font-extrabold text-[#131512] hover:border-[#131512]/40 cursor-pointer shrink-0 sm:px-3.5"
            >
              <FilledIcon name="tune" size={18} className="text-[#131512]" />
              <span className="hidden sm:inline">Filters</span>
            </button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-52 animate-pulse rounded-[18px] border border-[rgba(19,21,18,0.08)] bg-white"
              />
            ))}
          </div>
        ) : tab === "rooms" ? (
          listings.length === 0 ? (
            <div className="ks-card p-10 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#131512]">
                <FilledIcon name="home" size={28} />
              </div>
              <h2 className="text-lg font-extrabold text-[#131512]">
                No rooms match right now
              </h2>
              <p className="mt-1 text-sm text-[#555d4e]">
                Adjust filters or post a Room Request so roommates find you.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 px-2 sm:px-0 sm:gap-4 lg:grid-cols-2">
              {listings.map((item) => {
                const idx = slideIdx[item.id] ?? 0;
                const imgs = item.images;
                const currentImg = imgs[idx];
                return (
                  <article
                    key={item.id}
                    className="flex flex-col sm:flex-row overflow-hidden rounded-[18px] sm:rounded-[20px] bg-white border border-[rgba(19,21,18,0.11)] transition-colors hover:border-[rgba(19,21,18,0.28)]"
                  >
                    {/* Left Property Image */}
                    <div className="relative aspect-[16/10] sm:aspect-auto sm:w-[215px] shrink-0 bg-[#eff4e4]">
                      {currentImg ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={currentImg}
                          alt={item.location}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full min-h-[160px] items-center justify-center text-[#7a8272]">
                          <FilledIcon name="apartment" size={44} />
                        </div>
                      )}

                      {imgs.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setSlideIdx((prev) => ({
                                ...prev,
                                [item.id]: (idx - 1 + imgs.length) % imgs.length,
                              }))
                            }
                            className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#131512]/80 text-white cursor-pointer"
                          >
                            <FilledIcon name="chevron_left" size={18} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSlideIdx((prev) => ({
                                ...prev,
                                [item.id]: (idx + 1) % imgs.length,
                              }))
                            }
                            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#131512]/80 text-white cursor-pointer"
                          >
                            <FilledIcon name="chevron_right" size={18} />
                          </button>
                        </>
                      )}

                      <span className="absolute left-2.5 top-2.5 rounded-md bg-[#131512]/90 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#c5eb52]">
                        {item.campus_display || item.campus}
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleSave(item.id)}
                        className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full cursor-pointer transition-colors ${
                          item.is_saved
                            ? "bg-[#c5eb52] text-[#131512]"
                            : "bg-white/95 text-[#131512] hover:bg-[#e8f0d6]"
                        }`}
                        title="Save listing"
                      >
                        <FilledIcon name="bookmark" size={17} />
                      </button>
                    </div>

                    {/* Right Structured NoBroker Spec Column */}
                    <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4 min-w-0">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/roomfinder/${item.id}`}
                            className="line-clamp-1 text-[16px] font-extrabold text-[#131512] hover:text-[#131512] no-underline"
                          >
                            {item.location}
                          </Link>
                          <span className="shrink-0 text-[11px] font-bold text-[#131512] capitalize">
                            Need {item.needed_occupants} · {item.gender_preference}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11.5px] font-semibold text-[#555d4e] truncate">
                          {item.distance_from_campus || "Near campus"}
                          {item.available_from_date
                            ? ` · Available ${item.available_from_date}`
                            : " · Ready to move"}
                        </p>

                        {/* 3-Column Structured Metric Grid (NoBroker Style) */}
                        <div className="mt-3 grid grid-cols-3 divide-x divide-[rgba(19,21,18,0.1)] rounded-[12px] border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2]">
                          <div className="px-2.5 py-2">
                            <div className="text-[10px] font-bold uppercase text-[#555d4e]">
                              Rent
                            </div>
                            <div className="text-[13.5px] font-extrabold text-[#131512] truncate">
                              ₹{item.rent.toLocaleString("en-IN")}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[10px] font-bold uppercase text-[#555d4e]">
                              Type
                            </div>
                            <div className="text-[12.5px] font-extrabold text-[#131512] capitalize truncate">
                              {item.room_type}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[10px] font-bold uppercase text-[#555d4e]">
                              Furnished
                            </div>
                            <div className="text-[12.5px] font-extrabold text-[#131512] capitalize truncate">
                              {item.furnished_status}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between border-t border-[rgba(19,21,18,0.08)] pt-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.poster.profile_pic}
                            alt={item.poster.name}
                            className="h-7 w-7 rounded-full border border-[rgba(19,21,18,0.14)] object-cover shrink-0"
                          />
                          <span className="text-xs font-bold text-[#131512] truncate">
                            {item.poster.name}
                          </span>
                        </div>
                        <Link
                          href={`/roomfinder/${item.id}`}
                          className="ks-tap inline-flex items-center gap-1 rounded-full bg-[#c5eb52] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] no-underline hover:bg-[#b5df3c] shrink-0"
                        >
                          View Details
                          <FilledIcon name="chevron_right" size={15} />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : requests.length === 0 ? (
          <div className="ks-card p-10 text-center">
            <h2 className="text-lg font-extrabold text-[#131512]">
              No room requests found
            </h2>
            <p className="mt-1 text-sm text-[#555d4e]">
              Students looking for roommates near your campus will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 px-2 sm:px-0 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {requests.map((req) => {
              const fmtShort = (n: number) =>
                n >= 1000 ? `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k` : String(n);
              const moveLabel =
                new Date(req.move_in_date).toString() !== "Invalid Date"
                  ? new Date(req.move_in_date).toLocaleDateString("en-IN", {
                      month: "short",
                      year: "2-digit",
                    })
                  : req.move_in_date;
              return (
                <article
                  key={req.id}
                  className="flex flex-col rounded-[18px] sm:rounded-[20px] bg-white p-4 border border-[rgba(19,21,18,0.1)] transition hover:border-[rgba(19,21,18,0.28)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={req.requester.profile_pic}
                        alt={req.requester.name}
                        className="h-9 w-9 rounded-full border border-[rgba(19,21,18,0.14)] object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[13px] font-extrabold text-[#131512] truncate">
                          {req.requester.name}
                        </p>
                        <p className="text-[11px] font-semibold text-[#555d4e] truncate">
                          {req.campus_display || req.campus}
                        </p>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/roomrequest/${req.id}`}
                    className="mt-3 line-clamp-1 text-[15.5px] font-extrabold text-[#131512] hover:text-[#131512] no-underline"
                  >
                    {req.title}
                  </Link>
                  <p className="mt-0.5 text-xs font-semibold text-[#555d4e] truncate">
                    Near {req.looking_near}
                  </p>

                  {/* 3-Column Structured Metric Grid */}
                  <div className="mt-3 grid grid-cols-3 divide-x divide-[rgba(19,21,18,0.08)] rounded-[12px] border border-[rgba(19,21,18,0.09)] bg-[#f7f9f2]">
                    <div className="px-2.5 py-2">
                      <div className="text-[9.5px] font-extrabold uppercase text-[#7a8272]">
                        Budget
                      </div>
                      <div className="text-[12.5px] font-black text-[#131512] truncate">
                        ₹{fmtShort(req.min_rent)}–{fmtShort(req.max_rent)}
                      </div>
                    </div>
                    <div className="px-2.5 py-2">
                      <div className="text-[9.5px] font-extrabold uppercase text-[#7a8272]">
                        Room
                      </div>
                      <div className="text-[12.5px] font-extrabold text-[#131512] capitalize truncate">
                        {req.preferred_room_type}
                      </div>
                    </div>
                    <div className="px-2.5 py-2">
                      <div className="text-[9.5px] font-extrabold uppercase text-[#7a8272]">
                        Move-in
                      </div>
                      <div className="text-[12.5px] font-extrabold text-[#131512] truncate">
                        {moveLabel}
                      </div>
                    </div>
                  </div>

                  <p className="mt-2.5 text-[11.5px] font-semibold text-[#555d4e] truncate">
                    {req.needed_amenities.length > 0
                      ? req.needed_amenities.slice(0, 4).join(" · ")
                      : "Flexible amenities"}
                  </p>

                  <div className="mt-auto pt-3 flex items-center justify-end border-t border-[rgba(19,21,18,0.08)]">
                    <Link
                      href={`/roomrequest/${req.id}`}
                      className="ks-tap inline-flex items-center gap-1 rounded-full bg-[#c5eb52] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] hover:bg-[#b5df3c] no-underline transition-colors"
                    >
                      View Request
                      <FilledIcon name="chevron_right" size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <AppFooter />
      </div>

      {/* Filter Modal */}
      {filterModalOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          onClick={() => setFilterModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 sm:rounded-[24px]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#131512]">
                RoomFinder Filters
              </h3>
              <button
                type="button"
                onClick={() => setFilterModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <CustomSelect
                value={campus}
                onChange={setCampus}
                options={campusOptions}
                placeholder="All Campuses"
              />
              <CustomSelect
                value={gender}
                onChange={setGender}
                options={[
                  { value: "", label: "Any Gender" },
                  { value: "boys", label: "Boys" },
                  { value: "girls", label: "Girls" },
                ]}
                placeholder="Gender Preference"
              />
              <CustomSelect
                value={roomType}
                onChange={setRoomType}
                options={[
                  { value: "", label: "Any Room Type" },
                  ...ROOM_TYPES.map((r) => ({ value: r.value, label: r.label })),
                ]}
                placeholder="Room Type"
              />
              {tab === "rooms" ? (
                <CustomSelect
                  value={furnished}
                  onChange={setFurnished}
                  options={[
                    { value: "", label: "Any Furnishing" },
                    ...FURNISHED_CHOICES.map((f) => ({ value: f.value, label: f.label })),
                  ]}
                  placeholder="Furnishing"
                />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <CustomSelect
                    value={amenity}
                    onChange={setAmenity}
                    options={[
                      { value: "", label: "Any Amenity" },
                      ...ROOM_AMENITIES.map((a) => ({ value: a, label: a })),
                    ]}
                    placeholder="Amenity"
                  />
                  <CustomSelect
                    value={motherTongue}
                    onChange={setMotherTongue}
                    options={[
                      { value: "", label: "Any Language" },
                      ...LANGUAGE_OPTIONS.map((l) => ({ value: l, label: l })),
                    ]}
                    placeholder="Mother tongue"
                  />
                </div>
              )}

              {/* Dual-Thumb Rent Range Slider */}
              {(() => {
                const minBound = 2000;
                const maxBound = 30000;
                const safeMin = Math.max(minBound, Math.min(maxBound, Number(minRent) || minBound));
                const safeMax = Math.max(safeMin, Math.min(maxBound, Number(maxRent) || maxBound));
                const span = maxBound - minBound;
                const leftPct = ((safeMin - minBound) / span) * 100;
                const rightPct = ((safeMax - minBound) / span) * 100;
                return (
                  <div className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] px-3.5 py-3">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                        Monthly Rent
                      </span>
                      <span className="rounded-full bg-[#e8f0d6] px-2.5 py-0.5 text-xs font-extrabold text-[#131512]">
                        ₹{safeMin.toLocaleString("en-IN")} – ₹{safeMax.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="relative flex h-6 items-center">
                      <div className="h-2 w-full rounded-full bg-[#e8f0d6]" />
                      <div
                        className="absolute h-2 rounded-full bg-[#131512]"
                        style={{
                          left: `${leftPct}%`,
                          width: `${Math.max(0, rightPct - leftPct)}%`,
                        }}
                      />
                      <input
                        type="range"
                        min={minBound}
                        max={maxBound}
                        step={500}
                        value={safeMin}
                        aria-label="Minimum monthly rent"
                        onChange={(e) => {
                          const val = Math.min(Number(e.target.value), safeMax);
                          setMinRent(String(val));
                        }}
                        style={{ zIndex: safeMin > maxBound - 3000 ? 5 : 3 }}
                        className="dual-range-input absolute inset-0 h-full w-full"
                      />
                      <input
                        type="range"
                        min={minBound}
                        max={maxBound}
                        step={500}
                        value={safeMax}
                        aria-label="Maximum monthly rent"
                        onChange={(e) => {
                          const val = Math.max(Number(e.target.value), safeMin);
                          setMaxRent(String(val));
                        }}
                        style={{ zIndex: 4 }}
                        className="dual-range-input absolute inset-0 h-full w-full"
                      />
                    </div>
                    <div className="mt-1 flex justify-between text-[10px] font-bold text-[#555d4e]">
                      <span>₹2k</span>
                      <span>₹10k</span>
                      <span>₹20k</span>
                      <span>₹30k</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setCampus("");
                  setGender("");
                  setRoomType("");
                  setFurnished("");
                  setMinRent("");
                  setMaxRent("");
                  setAmenity("");
                  setMotherTongue("");
                  setFilterModalOpen(false);
                }}
                className="flex-1 rounded-full bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setFilterModalOpen(false)}
                className="flex-1 rounded-full bg-[#c5eb52] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Room Listing Modal */}
      {createRoomOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCreateRoomOpen(false)}
        >
          <form
            onSubmit={handleCreateRoom}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[26px] bg-white border border-[rgba(19,21,18,0.12)] sm:rounded-[24px] animate-slide-up"
          >
            <div className="shrink-0 flex items-center justify-between border-b border-[rgba(19,21,18,0.08)] px-5 py-4">
              <div>
                <h3 className="text-[18px] font-extrabold text-[#131512]">
                  List Available Room
                </h3>
                <p className="text-[11.5px] font-semibold text-[#555d4e]">
                  Help students find a flat, PG or shared bed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateRoomOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <div className="scrollbar-hide flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* Location */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Campus *
                  </label>
                  <CustomSelect
                    value={rfCampus}
                    onChange={setRfCampus}
                    options={CAMPUS_CHOICES.map((c) => ({ value: c, label: c }))}
                    placeholder="Select your campus"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Building / Society / Area *
                  </label>
                  <input
                    required
                    value={rfLocation}
                    onChange={(e) => setRfLocation(e.target.value)}
                    placeholder="e.g. Estancia, Abode Valley, Potheri"
                    className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512]"
                  />
                </div>
              </div>

              {/* Rent & Deposit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                      Monthly Rent *
                    </label>
                    <EditableValuePill
                      dark
                      displayValue={`₹${Number(rfRent || 0).toLocaleString("en-IN")}`}
                      rawValue={rfRent}
                      onCommit={setRfRent}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50000}
                    step={500}
                    value={Math.min(50000, Math.max(0, Number(rfRent || 0)))}
                    onChange={(e) => setRfRent(e.target.value)}
                    className="w-full accent-[#131512] cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[10px] font-bold text-[#7a8272]">
                    <span>₹0</span>
                    <span>₹25k</span>
                    <span>₹50,000</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                      Security Deposit
                    </label>
                    <EditableValuePill
                      displayValue={`₹${Number(rfAdvance || 0).toLocaleString("en-IN")}`}
                      rawValue={rfAdvance}
                      onCommit={setRfAdvance}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200000}
                    step={1000}
                    value={Math.min(200000, Math.max(0, Number(rfAdvance || 0)))}
                    onChange={(e) => setRfAdvance(e.target.value)}
                    className="w-full accent-[#131512] cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[10px] font-bold text-[#7a8272]">
                    <span>₹0</span>
                    <span>₹1L</span>
                    <span>₹2L</span>
                  </div>
                </div>
              </div>

              {/* Room Setup */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Room Type
                  </label>
                  <CustomSelect
                    value={rfType}
                    onChange={setRfType}
                    options={ROOM_TYPES.map((r) => ({ value: r.value, label: r.label }))}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Furnishing
                  </label>
                  <CustomSelect
                    value={rfFurnished}
                    onChange={setRfFurnished}
                    options={FURNISHED_CHOICES.map((f) => ({ value: f.value, label: f.label }))}
                  />
                </div>
              </div>

              {/* Gender Preference Pill Selector */}
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1.5">
                  Who can stay?
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "any", label: "Anyone" },
                    { value: "boys", label: "Boys" },
                    { value: "girls", label: "Girls" },
                  ].map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => setRfGender(g.value)}
                      className={`rounded-xl border py-2.5 text-xs font-extrabold cursor-pointer transition-colors ${
                        rfGender === g.value
                          ? "border-[#131512] bg-[#c5eb52] text-[#131512]"
                          : "border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] text-[#555d4e]"
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Occupants */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Current Occupants
                  </label>
                  <div className="flex h-11 items-center justify-between rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-2">
                    <button
                      type="button"
                      onClick={() => setRfCurrOcc(String(Math.max(0, (parseInt(rfCurrOcc || "0", 10) || 0) - 1)))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-base font-black text-[#131512] shadow-sm transition active:scale-90 cursor-pointer"
                      aria-label="Decrease current occupants"
                    >
                      −
                    </button>
                    <span className="text-sm font-black text-[#131512]">
                      {parseInt(rfCurrOcc || "0", 10) || 0}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRfCurrOcc(String(Math.min(10, (parseInt(rfCurrOcc || "0", 10) || 0) + 1)))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#131512] text-base font-black text-[#c5eb52] shadow-sm transition active:scale-90 cursor-pointer"
                      aria-label="Increase current occupants"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Roomies Needed *
                  </label>
                  <div className="flex h-11 items-center justify-between rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-2">
                    <button
                      type="button"
                      onClick={() => setRfNeedOcc(String(Math.max(1, (parseInt(rfNeedOcc || "1", 10) || 1) - 1)))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-base font-black text-[#131512] shadow-sm transition active:scale-90 cursor-pointer"
                      aria-label="Decrease spots needed"
                    >
                      −
                    </button>
                    <span className="text-sm font-black text-[#131512]">
                      {parseInt(rfNeedOcc || "1", 10) || 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRfNeedOcc(String(Math.min(10, (parseInt(rfNeedOcc || "1", 10) || 1) + 1)))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#131512] text-base font-black text-[#c5eb52] shadow-sm transition active:scale-90 cursor-pointer"
                      aria-label="Increase spots needed"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Distance & Move-in Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                      Distance to Campus
                    </label>
                    <EditableValuePill
                      numeric={false}
                      displayValue={rfDistance || "1 km"}
                      rawValue={rfDistance || "1 km"}
                      onCommit={setRfDistance}
                      placeholder="1.5 km"
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={0.5}
                    value={Math.min(20, Math.max(0, parseFloat(rfDistance) || 0))}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setRfDistance(v >= 20 ? "20+ km" : `${v} km`);
                    }}
                    className="w-full accent-[#131512] cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[10px] font-bold text-[#7a8272]">
                    <span>0 km</span>
                    <span>10 km</span>
                    <span>20+ km</span>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Available From
                  </label>
                  <input
                    type="date"
                    value={rfAvailDate}
                    onChange={(e) => setRfAvailDate(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs font-semibold text-[#131512] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                  Contact Info (Optional)
                </label>
                <input
                  value={rfContact}
                  onChange={(e) => setRfContact(e.target.value)}
                  placeholder="Phone number or @instagram handle"
                  className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] placeholder-[#7a8272] outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                  Room Details &amp; Rules
                </label>

                <button
                  type="button"
                  onClick={() => setRfDetailsOpen((v) => !v)}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 py-2 text-left transition hover:border-[#131512] cursor-pointer"
                >
                  <span
                    className={`text-xs font-bold truncate ${
                      rfDetailTags.length > 0 ? "text-[#131512]" : "text-[#7a8272]"
                    }`}
                  >
                    {rfDetailTags.length > 0
                      ? `${rfDetailTags.length} selected: ${rfDetailTags.join(", ")}`
                      : "Tap to pick amenities & flat rules..."}
                  </span>
                  <FilledIcon
                    name="expand_more"
                    size={19}
                    className={`shrink-0 text-[#555d4e] transition-transform duration-200 ${
                      rfDetailsOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {rfDetailsOpen && (
                  <div className="animate-pop-in rounded-2xl border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {ROOM_DETAIL_OPTIONS.map((tag) => {
                        const active = rfDetailTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setRfDetailTags((prev) =>
                                prev.includes(tag)
                                  ? prev.filter((t) => t !== tag)
                                  : [...prev, tag]
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition active:scale-95 cursor-pointer ${
                              active
                                ? "bg-[#c5eb52] text-[#131512] ring-1 ring-[#131512]/20"
                                : "bg-white border border-[rgba(19,21,18,0.1)] text-[#555d4e] hover:text-[#131512]"
                            }`}
                          >
                            {active && <FilledIcon name="check" size={13} />}
                            <span>{tag}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <textarea
                  value={rfNote}
                  onChange={(e) => setRfNote(e.target.value)}
                  rows={2}
                  placeholder="Any extra flat rules or details (optional)..."
                  className="w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-sm font-medium text-[#131512] placeholder-[#7a8272] outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                    Photos ({rfFiles.length}/5)
                  </label>
                  {rfFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRfFiles([])}
                      className="text-[11px] font-extrabold text-[#dc2626] hover:underline cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {rfFiles.length === 0 ? (
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[rgba(19,21,18,0.16)] bg-[#f7f9f2] py-5 text-center transition hover:border-[#466109] hover:bg-[#eff4e4]/60">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e8f0d6] text-[#131512]">
                      <FilledIcon name="add_photo_alternate" size={22} />
                    </div>
                    <span className="text-xs font-extrabold text-[#131512]">
                      Tap to upload room photos
                    </span>
                    <span className="text-[11px] font-semibold text-[#7a8272]">
                      Up to 5 photos • First photo is the cover
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={(e) => {
                        const picked = Array.from(e.target.files || []);
                        if (picked.length > 0) {
                          setRfFiles((prev) => [...prev, ...picked].slice(0, 5));
                        }
                        e.currentTarget.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {rfPreviewUrls.map((src, idx) => (
                      <div
                        key={src}
                        className="group relative aspect-square overflow-hidden rounded-2xl border border-[rgba(19,21,18,0.12)] bg-[#eff4e4]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`Room preview ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[#131512]/85 px-2 py-0.5 text-[9.5px] font-black text-[#c5eb52]">
                            Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setRfFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove photo ${idx + 1}`}
                          className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#131512]/80 text-white transition hover:bg-[#dc2626] active:scale-90 cursor-pointer"
                        >
                          <FilledIcon name="close" size={14} />
                        </button>
                      </div>
                    ))}

                    {rfFiles.length < 5 && (
                      <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[rgba(19,21,18,0.18)] bg-[#f7f9f2] text-[#131512] transition hover:border-[#466109] hover:bg-[#eff4e4]">
                        <FilledIcon name="add_photo_alternate" size={22} />
                        <span className="text-[10.5px] font-extrabold text-[#131512]">
                          Add
                        </span>
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          onChange={(e) => {
                            const picked = Array.from(e.target.files || []);
                            if (picked.length > 0) {
                              setRfFiles((prev) => [...prev, ...picked].slice(0, 5));
                            }
                            e.currentTarget.value = "";
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-[rgba(19,21,18,0.08)] px-5 py-3.5 bg-white">
              <button
                type="submit"
                disabled={submitting}
                className="ks-btn-primary w-full py-3.5 text-[14px] font-extrabold disabled:opacity-50"
              >
                {submitting ? "Publishing..." : "Publish Room Listing"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Room Request Modal */}
      {createReqOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCreateReqOpen(false)}
        >
          <form
            onSubmit={handleCreateRequest}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[26px] bg-white border border-[rgba(19,21,18,0.12)] sm:rounded-[24px] animate-slide-up"
          >
            <div className="shrink-0 flex items-center justify-between border-b border-[rgba(19,21,18,0.08)] px-5 py-4">
              <div>
                <h3 className="text-[18px] font-extrabold text-[#131512]">
                  Post Roommate Request
                </h3>
                <p className="text-[11.5px] font-semibold text-[#555d4e]">
                  Tell people your budget, area and vibe
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateReqOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <div className="scrollbar-hide flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                  Headline *
                </label>
                <input
                  required
                  maxLength={70}
                  value={rqTitle}
                  onChange={(e) => setRqTitle(e.target.value)}
                  placeholder="e.g. Looking for 2BHK near Estancia"
                  className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                  Campus *
                </label>
                <CustomSelect
                  value={rqCampus}
                  onChange={setRqCampus}
                  options={CAMPUS_CHOICES.map((c) => ({ value: c, label: c }))}
                  placeholder="Select your campus"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                  Preferred Locality / Gate *
                </label>
                <input
                  required
                  value={rqNear}
                  onChange={(e) => setRqNear(e.target.value)}
                  placeholder="e.g. Potheri / Main Gate / Guduvanchery"
                  className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                      Min Budget *
                    </label>
                    <EditableValuePill
                      displayValue={`₹${Number(rqMinRent || 0).toLocaleString("en-IN")}`}
                      rawValue={rqMinRent}
                      onCommit={setRqMinRent}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50000}
                    step={500}
                    value={Math.min(50000, Math.max(0, Number(rqMinRent || 0)))}
                    onChange={(e) => setRqMinRent(e.target.value)}
                    className="w-full accent-[#131512] cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[10px] font-bold text-[#7a8272]">
                    <span>₹0</span>
                    <span>₹25k</span>
                    <span>₹50k</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                      Max Budget *
                    </label>
                    <EditableValuePill
                      dark
                      displayValue={`₹${Number(rqMaxRent || 0).toLocaleString("en-IN")}`}
                      rawValue={rqMaxRent}
                      onCommit={setRqMaxRent}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50000}
                    step={500}
                    value={Math.min(50000, Math.max(0, Number(rqMaxRent || 0)))}
                    onChange={(e) => setRqMaxRent(e.target.value)}
                    className="w-full accent-[#131512] cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[10px] font-bold text-[#7a8272]">
                    <span>₹0</span>
                    <span>₹25k</span>
                    <span>₹50k</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Room Type
                  </label>
                  <CustomSelect
                    value={rqType}
                    onChange={setRqType}
                    options={ROOM_TYPES.map((r) => ({ value: r.value, label: r.label }))}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                    Move-in Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={rqMoveIn}
                    onChange={(e) => setRqMoveIn(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs font-semibold text-[#131512] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                  Sharing Preference
                </label>
                <input
                  value={rqShare}
                  onChange={(e) => setRqShare(e.target.value)}
                  placeholder="e.g. Private room, 2-sharing, 3-sharing"
                  className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] placeholder-[#7a8272] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1.5">
                  Needed Amenities
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ROOM_AMENITIES.map((am) => {
                    const active = rqAmenities.includes(am);
                    return (
                      <button
                        key={am}
                        type="button"
                        onClick={() =>
                          setRqAmenities((prev) =>
                            active ? prev.filter((x) => x !== am) : [...prev, am]
                          )
                        }
                        className={`rounded-full px-3.5 py-1.5 text-[11.5px] font-bold cursor-pointer transition-colors ${
                          active
                            ? "bg-[#c5eb52] text-[#131512]"
                            : "bg-[#eff4e4] text-[#131512]"
                        }`}
                      >
                        {am}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e] mb-1">
                  Short Note (max 110 chars)
                </label>
                <input
                  maxLength={110}
                  value={rqNote}
                  onChange={(e) => setRqNote(e.target.value)}
                  placeholder="e.g. Veg, non-smoker, quiet study vibes"
                  className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] placeholder-[#7a8272] outline-none"
                />
              </div>
            </div>

            <div className="shrink-0 border-t border-[rgba(19,21,18,0.08)] px-5 py-3.5 bg-white">
              <button
                type="submit"
                disabled={submitting}
                className="ks-btn-primary w-full py-3.5 text-[14px] font-extrabold disabled:opacity-50"
              >
                {submitting ? "Posting..." : "Post Room Request"}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Mobile Bottom-Right Icon-Only Create FAB */}
      <button
        type="button"
        onClick={() => {
          if (!authenticated) {
            router.push("/login?next=/roomfinder");
            return;
          }
          if (tab === "requests") {
            setCreateReqOpen(true);
          } else {
            setCreateRoomOpen(true);
          }
        }}
        title={tab === "requests" ? "Post Request" : "List a Room"}
        aria-label={tab === "requests" ? "Post Request" : "List a Room"}
        className="fixed bottom-[78px] right-4 z-40 flex h-13 w-13 items-center justify-center rounded-full border border-[#9dc236] bg-[#c5eb52] text-[#131512] shadow-lg transition hover:scale-105 active:scale-95 lg:hidden cursor-pointer"
      >
        <FilledIcon name="add" size={26} />
      </button>
    </AppShell>
  );
}
