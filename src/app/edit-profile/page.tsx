"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { CustomSelect } from "@/components/ui/CustomSelect";
import {
  CAMPUS_CHOICES,
  COURSE_CHOICES,
  INTEREST_OPTIONS,
  LANGUAGE_OPTIONS,
  LOCATION_CHOICES,
  LOOKING_FOR_CHOICES,
  PREF_GENDER_CHOICES,
  getOrgGroups,
} from "@/lib/campus-config";
import {
  LOOKING_FOR_CARDS,
  PROMPT_CATEGORIES,
  SHOW_ME_CARDS,
  getCourseImage,
  getInterestImage,
  type ProfilePromptItem,
} from "@/lib/profile-visuals";

type TabId = "basic" | "gallery" | "academy" | "prefs";

interface MovieItem {
  id: number;
  title: string;
  poster_url: string | null;
  release_year: string;
}

interface SongItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  artwork_url: string | null;
}

const INTEREST_ICONS: Record<string, string> = {
  Music: "music_note",
  Movies: "movie",
  Gaming: "sports_esports",
  Coding: "code",
  Photography: "photo_camera",
  Travel: "flight",
  Fitness: "fitness_center",
  Gym: "exercise",
  Anime: "tv",
  Reading: "menu_book",
  Art: "palette",
  Cooking: "skillet",
  Dance: "music_video",
  Football: "sports_soccer",
  Cricket: "sports_cricket",
  Basketball: "sports_basketball",
  Badminton: "sports_tennis",
  F1: "speed",
  Startups: "rocket_launch",
  "AI & Tech": "smart_toy",
  Design: "brush",
  Fashion: "checkroom",
  Coffee: "coffee",
  "Night Walks": "nights_stay",
  Concerts: "confirmation_number",
  Podcasts: "podcasts",
  Writing: "edit_note",
  "Standup Comedy": "theater_comedy",
  "Board Games": "casino",
  Cycling: "directions_bike",
};

const LANG_CODES: Record<string, string> = {
  English: "EN",
  Hindi: "HI",
  Tamil: "TA",
  Malayalam: "ML",
  Telugu: "TE",
  Kannada: "KN",
  Bengali: "BN",
  Marathi: "MR",
  Gujarati: "GU",
  Punjabi: "PA",
  Odia: "OR",
  Urdu: "UR",
  Assamese: "AS",
  Konkani: "KOK",
  Tulu: "TCY",
  Spanish: "ES",
  French: "FR",
  German: "DE",
  Japanese: "JA",
  Korean: "KO",
};

function getCourseIcon(c: string): string {
  const low = c.toLowerCase();
  if (low.includes("cse") || low.includes("ai") || low.includes("data") || low.includes("it") || low.includes("bca") || low.includes("mca")) return "computer";
  if (low.includes("ece") || low.includes("eee")) return "memory";
  if (low.includes("mech")) return "precision_manufacturing";
  if (low.includes("civil") || low.includes("arch")) return "architecture";
  if (low.includes("bio")) return "biotech";
  if (low.includes("bba") || low.includes("mba") || low.includes("com")) return "business_center";
  if (low.includes("des")) return "palette";
  if (low.includes("mbbs")) return "medical_services";
  if (low.includes("llb")) return "gavel";
  if (low.includes("sc")) return "science";
  return "school";
}

function VisualInterestPicker({
  tags,
  onChange,
  maxTags = 10,
}: {
  tags: string[];
  onChange: (next: string[]) => void;
  maxTags?: number;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const allItems = Array.from(new Set([...tags, ...INTEREST_OPTIONS]));
  const query = filter.trim().toLowerCase();
  const modalVisible = query
    ? allItems.filter((i) => i.toLowerCase().includes(query))
    : allItems;

  const toggle = (item: string) => {
    const exists = tags.some((t) => t.toLowerCase() === item.toLowerCase());
    if (exists) {
      onChange(tags.filter((t) => t.toLowerCase() !== item.toLowerCase()));
    } else if (tags.length < maxTags) {
      onChange([...tags, item]);
    }
  };

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
          Interests ({tags.length}/{maxTags})
        </label>
        <button
          type="button"
          onClick={() => {
            setFilter("");
            setModalOpen(true);
          }}
          aria-label="Add Interests"
          title="Add Interests"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c5eb52] border border-[#9dc236] text-[#131512] hover:bg-[#b5df3c] cursor-pointer"
        >
          <FilledIcon name="add" size={20} />
        </button>
      </div>

      {tags.length === 0 ? (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-[rgba(19,21,18,0.22)] bg-transparent py-5 text-xs font-bold text-[var(--muted)] hover:border-[#131512]/50 cursor-pointer transition-colors"
        >
          <FilledIcon name="interests" size={18} className="text-[#131512]" />
          Tap to search &amp; pick your hobbies
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {tags.map((item) => (
            <div
              key={item}
              className="group relative h-24 lg:h-36 overflow-hidden rounded-2xl border-2 border-[#c5eb52]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getInterestImage(item)}
                alt={item}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-[#131512]/45" />
              <button
                type="button"
                onClick={() => toggle(item)}
                aria-label={`Remove ${item}`}
                className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#131512]/80 text-white hover:bg-[#dc2626] cursor-pointer"
              >
                <FilledIcon name="close" size={14} />
              </button>
              <div className="absolute inset-x-2.5 bottom-2 flex items-center gap-1.5 text-white">
                <FilledIcon
                  name={INTEREST_ICONS[item] || "star"}
                  size={15}
                  className="shrink-0 text-[#c5eb52]"
                />
                <span className="truncate text-xs font-extrabold">{item}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Hobbies Search Modal Window */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-[26px] border border-[rgba(19,21,18,0.12)] bg-white p-4 sm:rounded-[26px] sm:p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#131512]">
                Choose Hobbies ({tags.length}/{maxTags})
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full bg-[#c5eb52] px-4 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Done
              </button>
            </div>

            <div className="relative mb-3">
              <FilledIcon
                name="search"
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7a8272]"
              />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                autoFocus
                placeholder="Search hobbies (Music, F1, Coffee, Anime...)"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] pl-9 pr-3 text-xs font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto pr-0.5 sm:grid-cols-3">
              {modalVisible.map((item) => {
                const active = tags.some((t) => t.toLowerCase() === item.toLowerCase());
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggle(item)}
                    className={`group relative h-22 overflow-hidden rounded-2xl border-2 text-left transition active:scale-[0.97] cursor-pointer ${
                      active
                        ? "border-[#c5eb52] ring-2 ring-[#c5eb52]/40"
                        : "border-transparent hover:border-[#131512]/30"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getInterestImage(item)}
                      alt={item}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div
                      className={`absolute inset-0 ${
                        active ? "bg-[#131512]/40" : "bg-[#131512]/55"
                      }`}
                    />
                    {active && (
                      <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#c5eb52] text-[#131512]">
                        <FilledIcon name="check" size={13} />
                      </span>
                    )}
                    <div className="absolute inset-x-2 bottom-2 flex items-center gap-1.5 text-white">
                      <FilledIcon
                        name={INTEREST_ICONS[item] || "star"}
                        size={14}
                        className={active ? "shrink-0 text-[#c5eb52]" : "shrink-0 text-white/90"}
                      />
                      <span className="truncate text-xs font-extrabold">{item}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CourseCardPicker({
  course,
  onSelect,
}: {
  course: string;
  onSelect: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const allCourses = Array.from(new Set([...(course ? [course] : []), ...COURSE_CHOICES]));
  const filtered = query.trim()
    ? allCourses.filter((c) => c.toLowerCase().includes(query.trim().toLowerCase()))
    : allCourses;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
          Course / Branch
        </label>
      </div>

      {/* Selected Course Preview Card */}
      {course ? (
        <div
          onClick={() => {
            setQuery("");
            setOpen(true);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && setOpen(true)}
          className="group relative h-28 lg:h-44 w-full overflow-hidden rounded-2xl border-2 border-[#c5eb52] cursor-pointer"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getCourseImage(course)}
            alt={course}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-[#131512]/55" />
          <div className="absolute inset-x-4 bottom-3 flex items-center justify-between text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#c5eb52] text-[#131512]">
                <FilledIcon name={getCourseIcon(course)} size={20} />
              </span>
              <div>
                <p className="text-sm font-black">{course}</p>
                <p className="text-[11px] font-semibold text-white/80">Tap to switch branch</p>
              </div>
            </div>
            <FilledIcon name="edit" size={18} className="text-[#c5eb52]" />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            setOpen(true);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-[rgba(19,21,18,0.22)] bg-transparent py-5 text-xs font-bold text-[var(--muted)] hover:border-[#131512]/50 cursor-pointer transition-colors"
        >
          <FilledIcon name="school" size={18} className="text-[#131512]" />
          Tap to search &amp; choose your branch
        </button>
      )}

      {/* Course Search Modal Window */}
      {open && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-[26px] border border-[rgba(19,21,18,0.12)] bg-white p-4 sm:rounded-[26px] sm:p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#131512]">
                Choose Course / Branch
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-[#eff4e4] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="relative mb-3">
              <FilledIcon
                name="search"
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7a8272]"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
                placeholder="Search branch (e.g. CSE, MBA, Design...)"
                className="h-10 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] pl-9 pr-3 text-xs font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto pr-0.5 sm:grid-cols-3">
              {filtered.map((c) => {
                const active = course === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      onSelect(c);
                      setQuery("");
                      setOpen(false);
                    }}
                    className={`group relative h-22 overflow-hidden rounded-2xl border-2 text-left transition active:scale-[0.97] cursor-pointer ${
                      active
                        ? "border-[#c5eb52] ring-2 ring-[#c5eb52]/40"
                        : "border-transparent hover:border-[#131512]/30"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getCourseImage(c)}
                      alt={c}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className={`absolute inset-0 ${active ? "bg-[#131512]/45" : "bg-[#131512]/65"}`} />
                    {active && (
                      <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#c5eb52] text-[#131512]">
                        <FilledIcon name="check" size={13} />
                      </span>
                    )}
                    <div className="absolute inset-x-2.5 bottom-2 flex items-center gap-1.5 text-white">
                      <FilledIcon
                        name={getCourseIcon(c)}
                        size={15}
                        className={active ? "shrink-0 text-[#c5eb52]" : "shrink-0 text-white/85"}
                      />
                      <span className="truncate text-xs font-extrabold">{c}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function VisualLanguagePicker({
  label,
  tags,
  onChange,
  locked,
  maxTags = 10,
  allowAny = false,
}: {
  label: string;
  tags: string[];
  onChange: (next: string[]) => void;
  locked?: boolean;
  maxTags?: number;
  allowAny?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const ANY_LABEL = "Any Languages";
  const allChoices = allowAny ? [ANY_LABEL, ...LANGUAGE_OPTIONS] : LANGUAGE_OPTIONS;

  const unselected = allChoices.filter(
    (lang) =>
      !tags.some((t) => t.toLowerCase() === lang.toLowerCase()) &&
      (!query.trim() || lang.toLowerCase().includes(query.trim().toLowerCase()))
  );

  const addLang = (lang: string) => {
    if (locked) return;
    if (allowAny && lang.toLowerCase() === ANY_LABEL.toLowerCase()) {
      onChange([ANY_LABEL]);
      setQuery("");
      setOpen(false);
      return;
    }
    const baseTags = allowAny
      ? tags.filter((t) => t.toLowerCase() !== ANY_LABEL.toLowerCase())
      : tags;
    if (baseTags.length >= maxTags) return;
    if (!baseTags.some((t) => t.toLowerCase() === lang.toLowerCase())) {
      onChange([...baseTags, lang]);
    }
    setQuery("");
    setOpen(false);
  };

  const removeLang = (lang: string) => {
    if (locked) return;
    onChange(tags.filter((t) => t.toLowerCase() !== lang.toLowerCase()));
  };

  return (
    <div className="relative">
      <div className="mb-2 flex items-center justify-between">
        <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
          {label} ({tags.length})
        </label>
        {locked && (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-700">
            <FilledIcon name="lock" size={12} />
            Locked
          </span>
        )}
      </div>

      {tags.length > 0 && (
        <div className={`mb-2.5 flex flex-wrap gap-2 ${locked ? "opacity-80" : ""}`}>
          {tags.map((lang) => (
            <span
              key={lang}
              className="inline-flex items-center gap-2 rounded-full border border-[#9dc236] bg-[#c5eb52] px-3.5 py-1.5 text-[13px] sm:text-sm font-extrabold text-[#131512]"
            >
              {lang}
              {!locked && (
                <button
                  type="button"
                  onClick={() => removeLang(lang)}
                  aria-label={`Remove ${lang}`}
                  className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-[#131512]/15 cursor-pointer"
                >
                  <FilledIcon name="close" size={14} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {!locked && (
        <div className="relative">
          <FilledIcon
            name="search"
            size={18}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8272]"
          />
          <input
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={`Search & choose ${label.toLowerCase()}...`}
            className="h-12 w-full rounded-xl border-[1.5px] border-[rgba(19,21,18,0.18)] bg-transparent pl-10 pr-3.5 text-sm font-semibold text-[#131512] outline-none transition-colors focus:border-[#131512]"
          />
          {open && unselected.length > 0 && (
            <div className="absolute left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-2xl border border-[rgba(19,21,18,0.12)] bg-white p-1.5 shadow-xl">
              {unselected.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    addLang(lang);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold text-[#131512] hover:bg-[#eff4e4] cursor-pointer"
                >
                  <span>{lang}</span>
                  <FilledIcon name="add" size={16} className="text-[#131512]" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SearchableLocationSelect({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const allLocations = Array.from(
    new Set([...(value ? [value] : []), ...LOCATION_CHOICES])
  );
  const filtered = query.trim()
    ? allLocations.filter((l) => l.toLowerCase().includes(query.trim().toLowerCase()))
    : allLocations;

  return (
    <div className="relative">
      <div className="relative">
        <FilledIcon
          name="location_on"
          size={17}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#131512]"
        />
        <input
          value={open ? query : value}
          onFocus={() => {
            setQuery("");
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={value || placeholder}
          className="h-[52px] w-full rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.18)] bg-transparent pl-10 pr-10 text-sm font-bold text-[#131512] placeholder-[#7a8272] outline-none transition-colors focus:border-[#131512]"
        />
        <FilledIcon
          name={open ? "search" : "expand_more"}
          size={18}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#555d4e]"
        />
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-2xl border border-[rgba(19,21,18,0.12)] bg-white p-1.5 shadow-xl">
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-xs font-semibold text-[#555d4e]">No matches</p>
          ) : (
            filtered.map((loc) => (
              <button
                key={loc}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(loc);
                  setQuery("");
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold cursor-pointer ${
                  value === loc
                    ? "bg-[#c5eb52] text-[#131512]"
                    : "text-[#131512] hover:bg-[#eff4e4]"
                }`}
              >
                <span>{loc}</span>
                {value === loc && <FilledIcon name="check" size={15} />}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function AgeRangeSlider({
  minAge,
  maxAge,
  onChange,
  minBound = 18,
  maxBound = 50,
}: {
  minAge: number;
  maxAge: number;
  onChange: (nextMin: number, nextMax: number) => void;
  minBound?: number;
  maxBound?: number;
}) {
  const safeMin = Math.max(minBound, Math.min(maxBound, minAge));
  const safeMax = Math.max(safeMin, Math.min(maxBound, maxAge));
  const span = maxBound - minBound;
  const leftPct = ((safeMin - minBound) / span) * 100;
  const rightPct = ((safeMax - minBound) / span) * 100;

  return (
    <div className="rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.16)] bg-transparent px-4 py-3.5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
          Age Preference
        </span>
        <span className="rounded-full bg-[#e8f0d6] px-3 py-1 text-xs font-extrabold text-[#131512]">
          {safeMin} – {safeMax} yrs
        </span>
      </div>

      <div className="relative flex h-7 items-center">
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
          value={safeMin}
          aria-label="Minimum preferred age"
          onChange={(e) => {
            const val = Math.min(Number(e.target.value), safeMax);
            onChange(val, safeMax);
          }}
          style={{ zIndex: safeMin > maxBound - 4 ? 5 : 3 }}
          className="dual-range-input absolute inset-0 h-full w-full"
        />
        <input
          type="range"
          min={minBound}
          max={maxBound}
          value={safeMax}
          aria-label="Maximum preferred age"
          onChange={(e) => {
            const val = Math.max(Number(e.target.value), safeMin);
            onChange(safeMin, val);
          }}
          style={{ zIndex: 4 }}
          className="dual-range-input absolute inset-0 h-full w-full"
        />
      </div>

      <div className="mt-1 flex justify-between text-[10px] font-bold text-[var(--muted)]">
        <span>{minBound}</span>
        <span>25</span>
        <span>35</span>
        <span>{maxBound}</span>
      </div>
    </div>
  );
}

function ProfilePromptsPicker({
  prompts,
  onChange,
}: {
  prompts: ProfilePromptItem[];
  onChange: (next: ProfilePromptItem[]) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeCat, setActiveCat] = useState<string>(PROMPT_CATEGORIES[0].id);
  const [selectedPrompt, setSelectedPrompt] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState("");

  const currentCat =
    PROMPT_CATEGORIES.find((c) => c.id === activeCat) || PROMPT_CATEGORIES[0];
  const usedSet = new Set(prompts.map((p) => p.prompt));

  const handleConfirmAdd = () => {
    if (!selectedPrompt || !answerText.trim()) return;
    const next = [
      ...prompts,
      { prompt: selectedPrompt, answer: answerText.trim().slice(0, 260) },
    ].slice(0, 3);
    onChange(next);
    setSelectedPrompt(null);
    setAnswerText("");
    setModalOpen(false);
  };

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
          Profile Prompts ({prompts.length}/3) · Optional
        </label>
      </div>

      {prompts.length === 0 ? (
        <button
          type="button"
          onClick={() => {
            setSelectedPrompt(null);
            setAnswerText("");
            setModalOpen(true);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-[rgba(19,21,18,0.22)] bg-transparent py-5 text-xs font-bold text-[var(--muted)] hover:border-[#131512]/50 cursor-pointer transition-colors"
        >
          <FilledIcon name="chat_bubble" size={17} className="text-[#131512]" />
          Tap to pick a fun prompt (Optional)
        </button>
      ) : (
        <div className="divide-y divide-[rgba(19,21,18,0.1)] rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.16)] bg-transparent overflow-hidden">
          {prompts.map((pr, idx) => (
            <div key={idx} className="relative p-3.5">
              <button
                type="button"
                onClick={() => onChange(prompts.filter((_, i) => i !== idx))}
                aria-label="Remove prompt"
                className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#555d4e] hover:bg-[#dc2626] hover:text-white cursor-pointer"
              >
                <FilledIcon name="close" size={14} />
              </button>
              <p className="pr-8 text-[11px] font-extrabold uppercase tracking-wider text-[#131512]">
                {pr.prompt}
              </p>
              <textarea
                rows={2}
                maxLength={260}
                value={pr.answer}
                onChange={(e) => {
                  const next = prompts.map((item, i) =>
                    i === idx ? { ...item, answer: e.target.value } : item
                  );
                  onChange(next);
                }}
                placeholder="Write your answer..."
                className="mt-1 w-full bg-transparent text-sm font-bold text-[#131512] placeholder-[#7a8272] outline-none resize-none"
              />
            </div>
          ))}
        </div>
      )}

      {/* Categorized Prompt Picker Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-[26px] border border-[rgba(19,21,18,0.12)] bg-white p-4 sm:rounded-[26px] sm:p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#131512]">
                {selectedPrompt ? "Answer Prompt" : "Choose a Prompt"}
              </h3>
              <button
                type="button"
                onClick={() =>
                  selectedPrompt ? setSelectedPrompt(null) : setModalOpen(false)
                }
                className="rounded-full bg-[#eff4e4] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                {selectedPrompt ? "Back" : "Close"}
              </button>
            </div>

            {selectedPrompt ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#131512] p-4 text-white">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#c5eb52]">
                    Prompt
                  </p>
                  <p className="mt-1 font-heading text-base font-extrabold">
                    {selectedPrompt}
                  </p>
                </div>
                <textarea
                  rows={3}
                  maxLength={260}
                  autoFocus
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Type a fun, honest answer..."
                  className="w-full rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3.5 text-sm font-bold text-[#131512] outline-none focus:border-[#131512]"
                />
                <button
                  type="button"
                  disabled={!answerText.trim()}
                  onClick={handleConfirmAdd}
                  className="ks-btn-primary w-full py-3 text-xs font-extrabold disabled:opacity-50"
                >
                  Add Prompt to Profile
                </button>
              </div>
            ) : (
              <>
                <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                  {PROMPT_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCat(cat.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                        activeCat === cat.id
                          ? "bg-[#131512] text-[#c5eb52]"
                          : "bg-[#eff4e4] text-[#131512] hover:bg-[#e8f0d6]"
                      }`}
                    >
                      <FilledIcon name={cat.icon} size={15} />
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
                  {currentCat.prompts.map((pText) => {
                    const alreadyUsed = usedSet.has(pText);
                    return (
                      <button
                        key={pText}
                        type="button"
                        disabled={alreadyUsed}
                        onClick={() => setSelectedPrompt(pText)}
                        className="flex w-full items-center justify-between gap-3 rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.14)] bg-transparent px-4 py-3 text-left text-xs font-extrabold text-[#131512] hover:border-[#131512]/45 disabled:opacity-45 cursor-pointer transition-colors"
                      >
                        <span>{pText}</span>
                        <FilledIcon
                          name={alreadyUsed ? "check" : "chevron_right"}
                          size={18}
                          className="shrink-0 text-[#131512]"
                        />
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MediaThumb({
  src,
  alt,
  kind,
  className = "h-10 w-10 shrink-0 rounded-xl",
}: {
  src: string | null | undefined;
  alt: string;
  kind: "movie" | "song";
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const resolved = (() => {
    const raw = (src || "").trim();
    if (!raw) return null;
    if (
      kind === "movie" &&
      raw.startsWith("/") &&
      !raw.startsWith("//") &&
      !raw.startsWith("/media/")
    ) {
      return `https://image.tmdb.org/t/p/w300${raw}`;
    }
    return raw;
  })();

  if (!resolved || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-[#e8f0d6] text-[#131512] ${className}`}
      >
        <FilledIcon name={kind === "movie" ? "movie" : "music_note"} size={22} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className={`border border-[rgba(19,21,18,0.08)] object-cover ${className}`}
    />
  );
}

function TagChipInput({
  label,
  tags,
  onChange,
  suggestions,
  placeholder,
  locked,
  maxTags = 10,
}: {
  label: string;
  tags: string[];
  onChange: (next: string[]) => void;
  suggestions: readonly string[];
  placeholder: string;
  locked?: boolean;
  maxTags?: number;
}) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = suggestions
    .filter(
      (s) =>
        !tags.some((t) => t.toLowerCase() === s.toLowerCase()) &&
        (!input.trim() || s.toLowerCase().includes(input.trim().toLowerCase()))
    )
    .slice(0, 8);

  const addTag = (val: string) => {
    if (locked) return;
    const clean = val.trim();
    if (!clean || tags.length >= maxTags) return;
    if (!tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      onChange([...tags, clean]);
    }
    setInput("");
    setOpen(false);
  };

  return (
    <div className="relative">
      <div className="mb-1.5 flex items-center justify-between">
        <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
          {label}
        </label>
        {locked && (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-700">
            <FilledIcon name="lock" size={12} />
            Locked after initial set
          </span>
        )}
      </div>

      <div
        className={`flex min-h-[46px] flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-2 ${
          locked ? "opacity-75" : ""
        }`}
      >
        {tags.map((t) => (
          <span
            key={t}
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[var(--ink)] shadow-sm"
          >
            {t}
            {!locked && (
              <button
                type="button"
                onClick={() => onChange(tags.filter((x) => x !== t))}
                className="text-[var(--muted)] hover:text-rose-600"
              >
                <FilledIcon name="close" size={14} />
              </button>
            )}
          </span>
        ))}
        {!locked && tags.length < maxTags && (
          <input
            value={input}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 160)}
            onChange={(e) => {
              setInput(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                if (input.trim()) addTag(input);
              }
            }}
            placeholder={tags.length === 0 ? placeholder : "Add more..."}
            className="min-w-[120px] flex-1 bg-transparent px-1.5 py-1 text-xs font-semibold outline-none"
          />
        )}
      </div>

      {open && !locked && filtered.length > 0 && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-2xl border border-[var(--border)] bg-white p-1.5 shadow-xl">
          {filtered.map((s) => (
            <button
              key={s}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                addTag(s);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold text-[#131512] hover:bg-[#eff4e4]"
            >
              <span>{s}</span>
              <FilledIcon name="add" size={15} className="text-[#131512]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

async function compressImageToDataUrl(file: File, maxDim = 1080): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas unavailable"));
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Invalid image"));
    };
    img.src = url;
  });
}

export default function EditProfilePage() {
  const router = useRouter();
  const { user, loading, refreshMe, showToast, showAlert, showConfirm } = useApp();
  const [tab, setTab] = useState<TabId>("basic");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "basic" || t === "academy" || t === "gallery" || t === "prefs") {
      setTab(t);
    }
  }, []);

  // Basic
  const [age, setAge] = useState("19");
  const [bio, setBio] = useState("");
  const [prompts, setPrompts] = useState<ProfilePromptItem[]>([]);
  const [livingPlace, setLivingPlace] = useState("");
  const [nativePlace, setNativePlace] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [motherTongues, setMotherTongues] = useState<string[]>([]);

  // Academy
  const [course, setCourse] = useState("");
  const [clgYear, setClgYear] = useState("1");
  const [lookingFor, setLookingFor] = useState("");
  const [collegePref, setCollegePref] = useState("");

  // Prefs
  const [prefGender, setPrefGender] = useState("opposite");
  const [prefAgeMin, setPrefAgeMin] = useState("18");
  const [prefAgeMax, setPrefAgeMax] = useState("25");
  const [prefCampus, setPrefCampus] = useState("");
  const [prefLanguages, setPrefLanguages] = useState<string[]>([]);

  // Favorites
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [movieQuery, setMovieQuery] = useState("");
  const [movieResults, setMovieResults] = useState<MovieItem[]>([]);
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [songQuery, setSongQuery] = useState("");
  const [songResults, setSongResults] = useState<SongItem[]>([]);

  // Gallery / PFP
  const [pfpPreview, setPfpPreview] = useState("");
  const [gallery, setGallery] = useState<Array<{ id: number; get_image_url: string }>>([]);
  const [discoverable, setDiscoverable] = useState(false);
  const [hideName, setHideName] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [unsavedNavHref, setUnsavedNavHref] = useState<string | null>(null);
  const [missingModal, setMissingModal] = useState<{
    error: string;
    missing: string[];
    errorCode: string;
  } | null>(null);

  const hydratedRef = useRef(false);

  const formSnapshot = useMemo(
    () =>
      JSON.stringify({
        age,
        bio,
        prompts,
        livingPlace,
        nativePlace,
        interests,
        languages,
        motherTongues,
        course,
        clgYear,
        lookingFor,
        prefGender,
        prefAgeMin,
        prefAgeMax,
        prefCampus,
        prefLanguages,
        movies,
        songs,
      }),
    [
      age,
      bio,
      prompts,
      livingPlace,
      nativePlace,
      interests,
      languages,
      motherTongues,
      course,
      clgYear,
      lookingFor,
      prefGender,
      prefAgeMin,
      prefAgeMax,
      prefCampus,
      prefLanguages,
      movies,
      songs,
    ]
  );

  const hasUnsaved =
    dirty || (savedSnapshot !== null && formSnapshot !== savedSnapshot);

  useEffect(() => {
    if (!user?.profile || hydratedRef.current) return;
    hydratedRef.current = true;
    const p = user.profile;
    const initAge = p.age ? String(p.age) : "19";
    const initBio = p.bio || "";
    const initPrompts = p.prompts || [];
    const initLiving = p.living_place || "";
    const initNative = p.native_place || "";
    const initInterests = p.interest_tags_list || [];
    const initLangs = p.languages_list || [];
    const initTongues = p.mother_tongues_list || [];
    const initCourse = p.course || "";
    const initYear = p.clg_year ? String(p.clg_year) : "1";
    const initLooking = p.looking_for || "";
    const initPrefGender = p.pref_gender || "opposite";
    const initPrefMin = String(p.pref_age_min || 18);
    const initPrefMax = String(p.pref_age_max || 25);
    const initPrefCampus = p.pref_campus || "";
    const initPrefLangs = p.pref_languages_list || [];
    const initMovies = user.favorite_movies || [];
    const initSongs = user.favorite_songs || [];

    setAge(initAge);
    setBio(initBio);
    setPrompts(initPrompts);
    setLivingPlace(initLiving);
    setNativePlace(initNative);
    setInterests(initInterests);
    setLanguages(initLangs);
    setMotherTongues(initTongues);
    setCourse(initCourse);
    setClgYear(initYear);
    setLookingFor(initLooking);
    setPrefGender(initPrefGender);
    setPrefAgeMin(initPrefMin);
    setPrefAgeMax(initPrefMax);
    setPrefCampus(initPrefCampus);
    setPrefLanguages(initPrefLangs);
    setPfpPreview(p.profile_pic_url || "");
    setGallery(p.images || []);
    setDiscoverable(Boolean(p.is_discoverable));
    setHideName(Boolean(p.hide_name));
    setPrivacyMode(Boolean(p.privacy_mode));
    setMovies(initMovies);
    setSongs(initSongs);
    setSavedSnapshot(
      JSON.stringify({
        age: initAge,
        bio: initBio,
        prompts: initPrompts,
        livingPlace: initLiving,
        nativePlace: initNative,
        interests: initInterests,
        languages: initLangs,
        motherTongues: initTongues,
        course: initCourse,
        clgYear: initYear,
        lookingFor: initLooking,
        prefGender: initPrefGender,
        prefAgeMin: initPrefMin,
        prefAgeMax: initPrefMax,
        prefCampus: initPrefCampus,
        prefLanguages: initPrefLangs,
        movies: initMovies,
        songs: initSongs,
      })
    );
  }, [user]);

  // Warn before browser reload/tab close when there are unsaved changes
  useEffect(() => {
    if (!hasUnsaved) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsaved]);

  // Intercept internal link/nav clicks when there are unsaved changes
  useEffect(() => {
    if (!hasUnsaved) return;
    const onDocClick = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }
      const current = `${window.location.pathname}${window.location.search}`;
      if (href === current) return;
      e.preventDefault();
      e.stopPropagation();
      setUnsavedNavHref(href);
    };
    document.addEventListener("click", onDocClick, true);
    return () => document.removeEventListener("click", onDocClick, true);
  }, [hasUnsaved]);

  // TMDb movie search
  useEffect(() => {
    if (!movieQuery.trim()) {
      setMovieResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/movies/search?q=${encodeURIComponent(movieQuery.trim())}`);
        const data = await res.json();
        setMovieResults(data.results || []);
      } catch {
        setMovieResults([]);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [movieQuery]);

  // iTunes song search
  useEffect(() => {
    if (!songQuery.trim()) {
      setSongResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(
            songQuery.trim()
          )}&media=music&entity=song&limit=8`
        );
        const data = await res.json();
        setSongResults(
          (data.results || []).map((r: Record<string, unknown>) => ({
            id: String(r.trackId || ""),
            title: String(r.trackName || ""),
            artist: String(r.artistName || ""),
            album: String(r.collectionName || ""),
            artwork_url: r.artworkUrl100 ? String(r.artworkUrl100) : null,
          }))
        );
      } catch {
        setSongResults([]);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [songQuery]);

  const handleSaveAll = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const [profRes, favRes] = await Promise.all([
        fetch("/api/profile/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            age: Number(age) || 19,
            bio: bio.trim(),
            prompts,
            living_place: livingPlace,
            native_place: nativePlace.trim(),
            mother_tongues: motherTongues.join(", "),
            languages: languages.join(", "),
            interest_tags: interests.join(", "),
            course: course.trim(),
            clg_year: Number(clgYear) || 1,
            looking_for: lookingFor,
            pref_gender: prefGender,
            pref_age_min: Number(prefAgeMin) || 18,
            pref_age_max: Number(prefAgeMax) || 25,
            pref_languages: prefLanguages.join(", "),
            pref_campus: prefCampus,
          }),
        }),
        fetch("/api/favorites/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ movies, songs }),
        }),
      ]);

      const profData = await profRes.json();
      const favData = await favRes.json();
      if (profData.success && favData.success) {
        setDirty(false);
        setSavedSnapshot(formSnapshot);
        setDiscoverable(Boolean(profData.is_discoverable));
        await refreshMe();
        showToast("Profile updated cleanly!");
        return true;
      } else {
        showAlert(profData.error || favData.error || "Could not save profile.");
        return false;
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDiscoverable = async () => {
    if (dirty) {
      await handleSaveAll();
    }
    const res = await fetch("/api/profile/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_discoverable" }),
    });
    const data = await res.json();
    if (data.success) {
      setDiscoverable(Boolean(data.is_discoverable));
      await refreshMe();
      showToast(
        data.is_discoverable
          ? "Your profile is now live in Match Discovery!"
          : "Profile paused from Match Discovery."
      );
    } else {
      setMissingModal({
        error: data.error || "Complete your profile first.",
        missing: data.missing || [],
        errorCode: data.error_code || "need_profile",
      });
    }
  };

  const handleToggleHideName = async () => {
    const nextVal = !hideName;
    setHideName(nextVal);
    try {
      const res = await fetch("/api/profile/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_hide_name" }),
      });
      const data = await res.json();
      if (data.success) {
        setHideName(Boolean(data.hide_name));
        await refreshMe();
        showToast(
          data.hide_name
            ? "Your name is now hidden (shown as Anonymous)."
            : "Your name is now visible on your profile."
        );
      } else {
        setHideName(!nextVal);
        showAlert(data.error || "Could not update setting.");
      }
    } catch {
      setHideName(!nextVal);
      showAlert("Could not update setting.");
    }
  };

  const handleTogglePrivacyMode = async () => {
    const nextVal = !privacyMode;
    setPrivacyMode(nextVal);
    try {
      const res = await fetch("/api/profile/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_privacy_mode" }),
      });
      const data = await res.json();
      if (data.success) {
        setPrivacyMode(Boolean(data.privacy_mode));
        await refreshMe();
        showToast(
          data.privacy_mode
            ? "Privacy Mode ON — your name is hidden and photo is blurred."
            : "Privacy Mode OFF."
        );
      } else {
        setPrivacyMode(!nextVal);
        showAlert(data.error || "Could not update Privacy Mode.");
      }
    } catch {
      setPrivacyMode(!nextVal);
      showAlert("Could not update Privacy Mode.");
    }
  };

  const handlePhotoUpload = async (
    file: File | undefined,
    action: "update_pfp_base64" | "add_image_base64"
  ) => {
    if (!file) return;
    if (/screen[\s._-]*(?:shot|capture)|screen[\s._-]*cap|memes?/i.test(file.name)) {
      showAlert(
        "Screenshots and memes are not allowed. Please upload a real photo.",
        "Photo Rejected"
      );
      return;
    }
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const res = await fetch("/api/profile/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, image: dataUrl, filename: file.name }),
      });
      const data = await res.json();
      if (data.success) {
        if (action === "update_pfp_base64") {
          setPfpPreview(data.profile_pic);
          showToast("Profile picture updated!");
        } else if (data.image) {
          setGallery((prev) => [...prev, data.image]);
          showToast("Gallery photo added!");
        }
        await refreshMe();
      } else {
        showAlert(data.error || "Upload failed.");
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeleteGalleryImg = async (imgId: number) => {
    const ok = await showConfirm("Remove this photo from your gallery?", "Remove Photo", "Remove");
    if (!ok) return;
    const res = await fetch(`/api/profile/image/${imgId}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      setGallery((prev) => prev.filter((g) => g.id !== imgId));
      await refreshMe();
      showToast("Photo removed.");
    } else {
      showAlert(data.error || "Could not remove photo.");
    }
  };

  const handleCollegePrefChange = async (val: string) => {
    setCollegePref(val);
    await fetch("/api/profile/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "college_pref", college_preference: val }),
    });
    showToast("Feed college scope updated.");
  };

  const motherTongueLocked = Boolean(
    user?.profile?.mother_tongues?.trim() && !user?.is_admin
  );

  return (
    <AppShell requireAuth>
      <div className="min-h-screen bg-white mx-auto w-full max-w-[980px] pb-28 pt-0 sm:pt-3">
        {/* Top Profile Header (Stroke-Only Centered Layout) */}
        <div className="mb-2 sm:mb-4 flex flex-col items-center text-center border-b border-[rgba(19,21,18,0.12)] sm:border-[1.5px] sm:border-[rgba(19,21,18,0.16)] sm:rounded-[22px] bg-white px-4 py-5 sm:p-6">
          <label className="group relative cursor-pointer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pfpPreview || user?.profile?.profile_pic_url || "/favicon.png"}
              alt="Profile"
              className="h-24 w-24 sm:h-28 sm:w-28 rounded-full border-[3px] border-[#c5eb52] object-cover shadow-sm transition-transform group-hover:scale-[1.02]"
            />
            <span className="absolute bottom-0.5 right-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#131512] text-[#c5eb52] shadow-md ring-2 ring-white">
              <FilledIcon name="photo_camera" size={16} />
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e.target.files?.[0], "update_pfp_base64")}
            />
          </label>

          <div className="mt-3 flex items-center justify-center gap-1.5">
            <h1 className="font-heading text-xl font-extrabold text-[#131512] sm:text-2xl">
              {user?.profile?.display_name || "Your Profile"}
            </h1>
            {user?.profile?.is_face_verified && (
              <FilledIcon name="verified" size={20} className="text-[#131512]" />
            )}
          </div>
          <p className="mt-0.5 text-xs font-bold text-[#555d4e]">
            {user?.profile?.campus_display} • {user?.profile?.sparks ?? 0} Sparks
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {user ? (
              <Link
                href={`/profile/${user.id}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#c5eb52] border border-[rgba(19,21,18,0.12)] px-4 py-1.5 text-[11.5px] sm:px-5 sm:py-2 sm:text-xs font-extrabold text-[#131512] hover:bg-[#b8e33b] no-underline transition"
              >
                <FilledIcon name="visibility" size={14} />
                Preview
              </Link>
            ) : (
              <span className="inline-flex items-center justify-center rounded-full bg-[#eff4e4] px-4 py-1.5 text-[11.5px] font-extrabold text-[#555d4e]">
                Loading...
              </span>
            )}

            {user && !user.profile?.is_face_verified && (
              <Link
                href="/verify"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-[#eff4e4] px-4 py-1.5 text-[11.5px] sm:px-5 sm:py-2 sm:text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] no-underline transition"
              >
                <FilledIcon name="face" size={14} className="text-[#131512]" />
                Verify Face
              </Link>
            )}
          </div>
        </div>

        {/* Sliding 4-Tab Bar */}
        <div className="px-2.5 sm:px-0 mb-3 sm:mb-5">
          <SegmentedTabs
            activeId={tab}
            onChange={(id) => setTab(id as TabId)}
            rounded="2xl"
            items={[
              { id: "basic", label: "Basic", icon: "person", hideLabelOnMobile: true },
              { id: "gallery", label: "Gallery & Media", icon: "photo_library", hideLabelOnMobile: true },
              { id: "academy", label: "Academy", icon: "school", hideLabelOnMobile: true },
              { id: "prefs", label: "Preferences", icon: "tune", hideLabelOnMobile: true },
            ]}
          />
        </div>

        {loading ? (
          <div className="h-80 animate-pulse sm:border-[1.5px] sm:rounded-[22px] border-[rgba(19,21,18,0.12)] bg-white" />
        ) : (
          <div className="sm:border-[1.5px] sm:rounded-[22px] sm:border-[rgba(19,21,18,0.16)] bg-white px-3 py-3 sm:p-6">
            {tab === "basic" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.16)] bg-transparent px-4 py-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                        Age
                      </label>
                      <span className="rounded-full bg-[#e8f0d6] px-3 py-0.5 text-xs font-extrabold text-[#131512]">
                        {Math.max(18, Math.min(50, Number(age) || 19))} yrs
                      </span>
                    </div>
                    <div className="relative flex h-6 items-center">
                      <div className="h-2 w-full rounded-full bg-[#e8f0d6]" />
                      <div
                        className="absolute left-0 h-2 rounded-full bg-[#131512]"
                        style={{
                          width: `${((Math.max(18, Math.min(50, Number(age) || 19)) - 18) / 32) * 100}%`,
                        }}
                      />
                      <input
                        type="range"
                        min={18}
                        max={50}
                        value={Math.max(18, Math.min(50, Number(age) || 19))}
                        aria-label="Age"
                        onChange={(e) => {
                          setAge(e.target.value);
                          setDirty(true);
                        }}
                        style={{ pointerEvents: "auto" }}
                        className="dual-range-input absolute inset-0 h-full w-full cursor-pointer"
                      />
                    </div>
                    <div className="mt-1 flex justify-between text-[10px] font-bold text-[var(--muted)]">
                      <span>18</span>
                      <span>25</span>
                      <span>35</span>
                      <span>50</span>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                      Currently Living In
                    </label>
                    <SearchableLocationSelect
                      value={livingPlace}
                      onChange={(v) => {
                        setLivingPlace(v);
                        setDirty(true);
                      }}
                      placeholder="Search city or place..."
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Native Place / Hometown
                  </label>
                  <SearchableLocationSelect
                    value={nativePlace}
                    onChange={(v) => {
                      setNativePlace(v);
                      setDirty(true);
                    }}
                    placeholder="Search native place / hometown..."
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Bio
                  </label>
                  <textarea
                    rows={4}
                    maxLength={500}
                    value={bio}
                    onChange={(e) => {
                      setBio(e.target.value);
                      setDirty(true);
                    }}
                    placeholder="Tell campus what makes you fun to hang out with..."
                    className="w-full rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.18)] bg-transparent p-4 text-sm font-medium text-[#131512] outline-none transition-colors focus:border-[#131512]"
                  />
                </div>

                <ProfilePromptsPicker
                  prompts={prompts}
                  onChange={(next) => {
                    setPrompts(next);
                    setDirty(true);
                  }}
                />

                <VisualInterestPicker
                  tags={interests}
                  onChange={(next) => {
                    setInterests(next);
                    setDirty(true);
                  }}
                />

                <div className="space-y-4 border-t border-[var(--border)] pt-4">
                  <VisualLanguagePicker
                    label="Languages Spoken"
                    tags={languages}
                    onChange={(next) => {
                      setLanguages(next);
                      setDirty(true);
                    }}
                  />
                  <VisualLanguagePicker
                    label="Mother Tongue"
                    tags={motherTongues}
                    onChange={(next) => {
                      setMotherTongues(next);
                      setDirty(true);
                    }}
                    locked={motherTongueLocked}
                    maxTags={3}
                  />
                </div>
              </div>
            )}

            {tab === "gallery" && (
              <div className="space-y-7">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-[var(--ink)]">
                        Gallery Photos ({gallery.length}/5)
                      </h2>
                      <p className="text-xs font-medium text-[var(--muted)]">
                        Upload 2 to 5 real photos to unlock Match Discovery.
                      </p>
                    </div>
                    {gallery.length < 5 && (
                      <label
                        title={uploadingPhoto ? "Uploading..." : "Add Photo"}
                        aria-label={uploadingPhoto ? "Uploading..." : "Add Photo"}
                        className="ks-btn-primary inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 px-2.5 text-xs font-extrabold sm:h-auto sm:px-4 sm:py-2"
                      >
                        <FilledIcon name="add_photo_alternate" size={19} />
                        <span className="hidden sm:inline">
                          {uploadingPhoto ? "Uploading..." : "Add Photo"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingPhoto}
                          onChange={(e) => handlePhotoUpload(e.target.files?.[0], "add_image_base64")}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {gallery.map((img) => (
                      <div
                        key={img.id}
                        className="group relative aspect-[3/4] overflow-hidden rounded-2xl border border-[var(--border)] bg-slate-100"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.get_image_url}
                          alt="Gallery"
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteGalleryImg(img.id)}
                          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white"
                        >
                          <FilledIcon name="delete" size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Favorite Movies */}
                <div className="border-t border-[var(--border)] pt-5">
                  <h2 className="mb-2 font-heading text-base font-extrabold text-[var(--ink)]">
                    Favorite Movies ({movies.length}/3)
                  </h2>
                  <div className="relative">
                    <input
                      value={movieQuery}
                      onChange={(e) => setMovieQuery(e.target.value)}
                      placeholder="Search TMDb movies..."
                      className="h-12 w-full rounded-xl border-[1.5px] border-[rgba(19,21,18,0.18)] bg-transparent px-3.5 text-sm font-semibold text-[#131512] outline-none transition-colors focus:border-[#131512]"
                    />
                    {movieResults.length > 0 && (
                      <div className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-2xl border border-[var(--border)] bg-white p-1.5 shadow-xl">
                        {movieResults.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              if (movies.length >= 3) {
                                showToast("Max 3 favorite movies.");
                                return;
                              }
                              if (!movies.some((x) => x.id === m.id)) {
                                setMovies([...movies, m]);
                                setDirty(true);
                              }
                              setMovieQuery("");
                              setMovieResults([]);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left text-xs font-bold hover:bg-[var(--bg)] cursor-pointer"
                          >
                            <MediaThumb src={m.poster_url} alt={m.title} kind="movie" />
                            <span className="min-w-0 truncate">
                              {m.title} {m.release_year ? `(${m.release_year})` : ""}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {movies.length > 0 && (
                    <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                      {movies.map((m) => (
                        <div key={m.id} title={m.title} className="relative">
                          <button
                            type="button"
                            onClick={() => {
                              setMovies(movies.filter((x) => x.id !== m.id));
                              setDirty(true);
                            }}
                            className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-[#131512]/80 text-white hover:bg-[#dc2626] cursor-pointer"
                            aria-label={`Remove ${m.title}`}
                          >
                            <FilledIcon name="close" size={14} />
                          </button>
                          <MediaThumb
                            src={m.poster_url}
                            alt={m.title}
                            kind="movie"
                            className="aspect-[2/3] w-full rounded-2xl"
                          />
                          <p className="mt-1.5 truncate text-center text-xs font-extrabold text-[var(--ink)]">
                            {m.title}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Favorite Songs */}
                <div className="border-t border-[var(--border)] pt-5">
                  <h2 className="mb-2 font-heading text-base font-extrabold text-[var(--ink)]">
                    Favorite Songs ({songs.length}/3)
                  </h2>
                  <div className="relative">
                    <input
                      value={songQuery}
                      onChange={(e) => setSongQuery(e.target.value)}
                      placeholder="Search songs via iTunes..."
                      className="h-12 w-full rounded-xl border-[1.5px] border-[rgba(19,21,18,0.18)] bg-transparent px-3.5 text-sm font-semibold text-[#131512] outline-none transition-colors focus:border-[#131512]"
                    />
                    {songResults.length > 0 && (
                      <div className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-2xl border border-[var(--border)] bg-white p-1.5 shadow-xl">
                        {songResults.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              if (songs.length >= 3) {
                                showToast("Max 3 favorite songs.");
                                return;
                              }
                              if (!songs.some((x) => x.id === s.id)) {
                                setSongs([...songs, s]);
                                setDirty(true);
                              }
                              setSongQuery("");
                              setSongResults([]);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left text-xs font-bold hover:bg-[var(--bg)] cursor-pointer"
                          >
                            <MediaThumb src={s.artwork_url} alt={s.title} kind="song" />
                            <span className="min-w-0 truncate">
                              {s.title} — {s.artist}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {songs.length > 0 && (
                    <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                      {songs.map((s) => (
                        <div
                          key={s.id}
                          title={s.artist ? `${s.title} — ${s.artist}` : s.title}
                          className="relative"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSongs(songs.filter((x) => x.id !== s.id));
                              setDirty(true);
                            }}
                            className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-[#131512]/80 text-white hover:bg-[#dc2626] cursor-pointer"
                            aria-label={`Remove ${s.title}`}
                          >
                            <FilledIcon name="close" size={14} />
                          </button>
                          <MediaThumb
                            src={s.artwork_url}
                            alt={s.title}
                            kind="song"
                            className="aspect-[2/3] w-full rounded-2xl"
                          />
                          <p className="mt-1.5 truncate text-center text-xs font-extrabold text-[var(--ink)]">
                            {s.title}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "academy" && (
              <div className="space-y-5">
                <CourseCardPicker
                  course={course}
                  onSelect={(c) => {
                    setCourse(c);
                    setDirty(true);
                  }}
                />

                <div>
                  <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Year of Study
                  </label>
                  <div className="flex gap-2.5">
                    {[
                      { value: "1", num: "1st", sub: "Year" },
                      { value: "2", num: "2nd", sub: "Year" },
                      { value: "3", num: "3rd", sub: "Year" },
                      { value: "4", num: "4th", sub: "Year" },
                      { value: "5", num: "5th", sub: "PG" },
                    ].map((yr) => {
                      const active = clgYear === yr.value;
                      return (
                        <button
                          key={yr.value}
                          type="button"
                          onClick={() => {
                            setClgYear(yr.value);
                            setDirty(true);
                          }}
                          className={`flex flex-1 flex-col items-center justify-center rounded-2xl border py-3 lg:py-5 transition active:scale-95 cursor-pointer ${
                            active
                              ? "border-[#9dc236] bg-[#c5eb52] text-[#131512]"
                              : "border-[rgba(19,21,18,0.16)] bg-transparent text-[#131512] hover:border-[#131512]"
                          }`}
                        >
                          <span className="text-sm lg:text-base font-black">{yr.num}</span>
                          <span className="text-[10px] lg:text-xs font-bold opacity-75">{yr.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Looking For
                  </label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {LOOKING_FOR_CARDS.map((item) => {
                      const active = lookingFor === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => {
                            setLookingFor(item.value);
                            setDirty(true);
                          }}
                          className={`group relative h-28 lg:h-40 overflow-hidden rounded-2xl border-2 text-left transition active:scale-[0.98] cursor-pointer ${
                            active
                              ? "border-[#c5eb52] ring-2 ring-[#c5eb52]/40"
                              : "border-transparent hover:border-[#131512]/30"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.image}
                            alt={item.label}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div
                            className={`absolute inset-0 ${
                              active ? "bg-[#131512]/45" : "bg-[#131512]/60"
                            }`}
                          />
                          {active && (
                            <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#c5eb52] text-[#131512]">
                              <FilledIcon name="check" size={14} />
                            </span>
                          )}
                          <div className="absolute inset-x-3 bottom-2.5 flex items-center gap-2.5 text-white">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                active ? "bg-[#c5eb52] text-[#131512]" : "bg-white/20 text-white"
                              }`}
                            >
                              <FilledIcon name={item.icon} size={18} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-black leading-tight">{item.label}</p>
                              <p className="truncate text-[11px] font-semibold text-white/85">{item.sub}</p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[var(--border)] pt-4">
                  <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Feed / Discovery College Scope
                  </label>
                  <CustomSelect
                    value={collegePref}
                    onChange={handleCollegePrefChange}
                    options={[
                      { value: "", label: "All Campuses" },
                      ...Object.keys(getOrgGroups()).map((code) => ({ value: code, label: code })),
                    ]}
                    placeholder="All Campuses"
                    className="[&>button]:min-h-[54px] [&>button]:text-[15px] [&>button]:bg-transparent [&>button]:border-[1.5px] [&>button]:border-[rgba(19,21,18,0.18)]"
                  />
                </div>
              </div>
            )}

            {tab === "prefs" && (
              <div className="space-y-5">
                {/* Discovery Visibility Toggle */}
                <div className="rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.16)] bg-transparent p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#e8f0d6] text-[#131512]">
                        <FilledIcon
                          name={discoverable ? "visibility" : "visibility_off"}
                          size={18}
                        />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-[#131512]">
                          Discovery
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={discoverable}
                      onClick={handleToggleDiscoverable}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                        discoverable
                          ? "bg-[#c5eb52] text-[#131512] border border-[rgba(19,21,18,0.14)]"
                          : "bg-white text-[#555d4e] border border-[rgba(19,21,18,0.16)]"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          discoverable ? "bg-[#131512]" : "bg-[#9ca3af]"
                        }`}
                      />
                      {discoverable ? "ON" : "OFF"}
                    </button>
                  </div>
                  <p className="mt-2 text-xs font-medium leading-relaxed text-[#555d4e]">
                    When ON, your profile appears in campus Match discovery so others can find and connect with you. Turn OFF anytime to pause.
                  </p>
                </div>

                {/* Hide My Name Toggle */}
                <div className="rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.16)] bg-transparent p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#e8f0d6] text-[#131512]">
                        <FilledIcon
                          name={hideName ? "badge" : "person"}
                          size={18}
                        />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-[#131512]">
                          Hide My Name
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={hideName}
                      onClick={handleToggleHideName}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                        hideName
                          ? "bg-[#c5eb52] text-[#131512] border border-[rgba(19,21,18,0.14)]"
                          : "bg-white text-[#555d4e] border border-[rgba(19,21,18,0.16)]"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          hideName ? "bg-[#131512]" : "bg-[#9ca3af]"
                        }`}
                      />
                      {hideName ? "ON" : "OFF"}
                    </button>
                  </div>
                  <p className="mt-2 text-xs font-medium leading-relaxed text-[#555d4e]">
                    When ON, your real name is hidden and shown as Anonymous across Match, Profiles, Knots, and Chats.
                  </p>
                </div>

                {/* Girls-Only Privacy Mode Toggle */}
                {user?.profile?.gender?.toLowerCase() === "female" && (
                  <div className="rounded-2xl border-[1.5px] border-[rgba(19,21,18,0.16)] bg-transparent p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#e8f0d6] text-[#131512]">
                          <FilledIcon name="shield" size={18} />
                        </span>
                        <div>
                          <p className="text-sm font-extrabold text-[#131512]">
                            Privacy Mode
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={privacyMode}
                        onClick={handleTogglePrivacyMode}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                          privacyMode
                            ? "bg-[#c5eb52] text-[#131512] border border-[rgba(19,21,18,0.14)]"
                            : "bg-white text-[#555d4e] border border-[rgba(19,21,18,0.16)]"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            privacyMode ? "bg-[#131512]" : "bg-[#9ca3af]"
                          }`}
                        />
                        {privacyMode ? "ON" : "OFF"}
                      </button>
                    </div>
                    <p className="mt-2 text-xs font-medium leading-relaxed text-[#555d4e]">
                      Hides your name and blurs your photo
                    </p>
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Show Me
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {SHOW_ME_CARDS.map((g) => {
                      const active = prefGender === g.value;
                      return (
                        <button
                          key={g.value}
                          type="button"
                          onClick={() => {
                            setPrefGender(g.value);
                            setDirty(true);
                          }}
                          className={`group relative h-28 lg:h-40 overflow-hidden rounded-2xl border-2 text-center transition active:scale-95 cursor-pointer ${
                            active
                              ? "border-[#c5eb52] ring-2 ring-[#c5eb52]/40"
                              : "border-transparent hover:border-[#131512]/30"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={g.image}
                            alt={g.label}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div
                            className={`absolute inset-0 ${
                              active ? "bg-[#131512]/45" : "bg-[#131512]/60"
                            }`}
                          />
                          {active && (
                            <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#c5eb52] text-[#131512]">
                              <FilledIcon name="check" size={13} />
                            </span>
                          )}
                          <div className="absolute inset-x-2 bottom-2.5 flex items-center justify-center gap-1 text-white">
                            <FilledIcon
                              name={g.icon}
                              size={16}
                              className={active ? "text-[#c5eb52]" : "text-white"}
                            />
                            <span className="text-xs font-extrabold">{g.label}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Preferred Campus
                  </label>
                  <CustomSelect
                    value={prefCampus}
                    onChange={(v) => {
                      setPrefCampus(v);
                      setDirty(true);
                    }}
                    options={[
                      { value: "", label: "Any Campus" },
                      ...CAMPUS_CHOICES.map((c) => ({ value: c, label: c })),
                    ]}
                    className="[&>button]:min-h-[54px] [&>button]:text-[15px] [&>button]:bg-transparent [&>button]:border-[1.5px] [&>button]:border-[rgba(19,21,18,0.18)]"
                  />
                </div>

                <AgeRangeSlider
                  minAge={Number(prefAgeMin) || 18}
                  maxAge={Number(prefAgeMax) || 25}
                  onChange={(nextMin, nextMax) => {
                    setPrefAgeMin(String(nextMin));
                    setPrefAgeMax(String(nextMax));
                    setDirty(true);
                  }}
                />

                <VisualLanguagePicker
                  label="Preferred Languages"
                  allowAny
                  tags={prefLanguages}
                  onChange={(next) => {
                    setPrefLanguages(next);
                    setDirty(true);
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Unsaved Changes FAB */}
      {hasUnsaved && (
        <div className="fixed bottom-[78px] right-4 z-40 lg:bottom-8 lg:right-8">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            title="Save Profile Changes"
            aria-label="Save Profile Changes"
            className="flex h-13 w-13 items-center justify-center rounded-full border border-[#9dc236] bg-[#c5eb52] text-[#131512] shadow-lg transition hover:scale-105 active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
            ) : (
              <FilledIcon name="save" size={24} />
            )}
          </button>
        </div>
      )}

      {/* Unsaved Changes Confirmation Modal */}
      {unsavedNavHref && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={() => setUnsavedNavHref(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-[26px] bg-white p-6 shadow-2xl border border-[rgba(19,21,18,0.1)]"
          >
            <button
              type="button"
              aria-label="Stay on page"
              onClick={() => setUnsavedNavHref(null)}
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#fafafa] border border-[rgba(19,21,18,0.1)] text-[#131512] hover:bg-[#eff4e4] transition-colors cursor-pointer"
            >
              <FilledIcon name="close" size={18} />
            </button>

            <div className="mb-3 flex items-center gap-2.5 pr-8">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512]">
                <FilledIcon name="save" size={20} />
              </div>
              <h3 className="font-heading text-[17px] font-extrabold text-[#131512]">
                You haven&apos;t saved changes
              </h3>
            </div>
            <p className="text-[13px] font-medium text-[#555d4e] leading-relaxed">
              Do you want to save your profile changes before leaving this page?
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  const dest = unsavedNavHref;
                  const ok = await handleSaveAll();
                  if (ok && dest) {
                    setUnsavedNavHref(null);
                    router.push(dest);
                  }
                }}
                className="ks-btn-primary w-full py-2.5 text-[13.5px] font-extrabold disabled:opacity-60 cursor-pointer"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const dest = unsavedNavHref;
                  setUnsavedNavHref(null);
                  setDirty(false);
                  setSavedSnapshot(formSnapshot);
                  if (dest) router.push(dest);
                }}
                className="w-full rounded-full border border-[rgba(19,21,18,0.14)] bg-[#fafafa] py-2.5 text-[13.5px] font-bold text-[#131512] hover:bg-[#f2f2f2] transition-colors cursor-pointer"
              >
                Discard &amp; Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Missing Checklist Modal */}
      {missingModal && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/55 p-4"
          onClick={() => setMissingModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center gap-2.5 text-amber-700">
              <FilledIcon name="checklist" size={24} />
              <h3 className="font-heading text-lg font-extrabold text-[var(--ink)]">
                Almost Ready for Discovery!
              </h3>
            </div>
            <p className="text-xs font-medium text-[var(--muted)]">{missingModal.error}</p>
            {missingModal.missing.length > 0 && (
              <ul className="mt-3 space-y-1.5 rounded-2xl bg-[var(--bg)] p-3.5 text-xs font-bold text-[var(--ink)]">
                {missingModal.missing.map((m) => (
                  <li key={m} className="flex items-center gap-2">
                    <FilledIcon name="radio_button_unchecked" size={15} className="text-rose-500" />
                    {m}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setMissingModal(null)}
                className="flex-1 rounded-xl border border-[var(--border)] py-2.5 text-xs font-extrabold"
              >
                Got It
              </button>
              {missingModal.errorCode !== "need_profile" && (
                <button
                  type="button"
                  onClick={() => {
                    setMissingModal(null);
                    router.push("/verify");
                  }}
                  className="ks-btn-primary flex-1 py-2.5 text-xs font-extrabold"
                >
                  Verify Face
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
