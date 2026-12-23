"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CAMPUS_CHOICES, GENDER_CHOICES } from "@/lib/campus-config";

interface UserDirectoryItem {
  user_id: number;
  name: string;
  email: string;
  age: number | null;
  campus_display: string;
  course: string;
  native_place: string;
  profile_pic: string;
  is_face_verified: boolean;
  is_banned: boolean;
}

export default function MasterAllUsersPage() {
  const [items, setItems] = useState<UserDirectoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [q, setQ] = useState("");
  const [campus, setCampus] = useState("");
  const [gender, setGender] = useState("");
  const [verified, setVerified] = useState("");
  const [discoverable, setDiscoverable] = useState("");
  const [banned, setBanned] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const activeFilterCount = [campus, gender, verified, discoverable, banned].filter(Boolean).length;

  const loadUsers = useCallback(async (p = page) => {
    const append = p > 1;
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({ mode: "all", page: String(p) });
      if (q.trim()) qs.set("q", q.trim());
      if (campus) qs.set("campus", campus);
      if (gender) qs.set("gender", gender);
      if (verified) qs.set("verified", verified);
      if (discoverable) qs.set("discoverable", discoverable);
      if (banned) qs.set("banned", banned);
      const res = await fetch(`/api/master/users?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const incoming: UserDirectoryItem[] = data.items || [];
        setItems((prev) => {
          if (!append) return incoming;
          const seen = new Set(prev.map((x) => x.user_id));
          return [...prev, ...incoming.filter((x) => !seen.has(x.user_id))];
        });
        setTotal(data.total || 0);
        setTotalPages(data.total_pages || 1);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [page, q, campus, gender, verified, discoverable, banned]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadUsers(page);
    }, 200);
    return () => clearTimeout(t);
  }, [page, loadUsers]);

  const filtered = items;

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1260px] pb-16 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
              All Users ({total})
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search all users..."
              className="h-10 min-w-0 flex-1 sm:w-56 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 text-xs font-semibold text-[#131512] outline-none focus:border-[#131512]"
            />
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              aria-label="Filter accounts"
              title="Filter"
              className={`relative inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 sm:px-3.5 text-xs font-extrabold cursor-pointer ${
                activeFilterCount > 0
                  ? "border-[#9dc236] bg-[#c5eb52] text-[#131512]"
                  : "border-[rgba(19,21,18,0.14)] bg-white text-[#131512]"
              }`}
            >
              <FilledIcon name="tune" size={18} className="text-[#466109]" />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#131512] px-1 text-[10px] text-[#c5eb52] sm:static sm:h-auto sm:min-w-0 sm:px-1.5 sm:py-0.5">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>
        <MasterNav />

        {loading ? (
          <MasterLoadingSkeleton label="Loading users directory..." variant="rows" />
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:grid sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
            {filtered.map((u) => (
              <Link
                key={u.user_id}
                href={`/master/user/${u.user_id}`}
                className="flex items-center gap-3 bg-white px-4 py-3.5 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.1)] sm:p-4 hover:border-[#131512]/35 no-underline"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={u.profile_pic}
                  alt={u.name}
                  className="h-11 w-11 rounded-full border border-[rgba(19,21,18,0.14)] object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate text-sm font-extrabold text-[#131512]">
                    {u.name}
                    {u.is_face_verified && (
                      <FilledIcon name="verified" size={15} className="text-[#466109]" />
                    )}
                    {u.is_banned && (
                      <span className="rounded bg-[#fef2f2] px-1.5 text-[10px] text-[#dc2626]">
                        BANNED
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[11px] font-medium text-[#555d4e]">
                    {u.email}
                  </p>
                  <p className="truncate text-[11px] font-bold text-[#466109]">
                    {u.campus_display} {u.course ? `• ${u.course}` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}

        {page < totalPages && (
          <div className="mt-6 flex items-center justify-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-2 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-6 py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#c5eb52] disabled:opacity-50 cursor-pointer"
            >
              {loadingMore ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                  Loading...
                </>
              ) : (
                "Show More"
              )}
            </button>
          </div>
        )}
      </div>

      {/* Multi-Option User Filter Modal */}
      {filterOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
          onClick={() => setFilterOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[26px] border border-[rgba(19,21,18,0.12)] bg-white p-5 sm:rounded-[26px] shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-heading text-base font-extrabold text-[#131512]">
                Filter Accounts
              </h2>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <CustomSelect
                value={campus}
                onChange={(v) => {
                  setCampus(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "All Campuses" },
                  ...CAMPUS_CHOICES.map((c) => ({ value: c, label: c })),
                ]}
                placeholder="All Campuses"
                compact
              />
              <div className="grid grid-cols-2 gap-2.5">
                <CustomSelect
                  value={gender}
                  onChange={(v) => {
                    setGender(v);
                    setPage(1);
                  }}
                  options={[
                    { value: "", label: "Any Gender" },
                    ...GENDER_CHOICES.map((g) => ({ value: g.value, label: g.label })),
                  ]}
                  placeholder="Any Gender"
                  compact
                />
                <CustomSelect
                  value={verified}
                  onChange={(v) => {
                    setVerified(v);
                    setPage(1);
                  }}
                  options={[
                    { value: "", label: "Any Verification" },
                    { value: "verified", label: "Face Verified" },
                    { value: "unverified", label: "Unverified" },
                  ]}
                  placeholder="Any Verification"
                  compact
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <CustomSelect
                  value={discoverable}
                  onChange={(v) => {
                    setDiscoverable(v);
                    setPage(1);
                  }}
                  options={[
                    { value: "", label: "Discovery: All" },
                    { value: "on", label: "Discoverable ON" },
                    { value: "off", label: "Discoverable OFF" },
                  ]}
                  placeholder="Discovery: All"
                  compact
                />
                <CustomSelect
                  value={banned}
                  onChange={(v) => {
                    setBanned(v);
                    setPage(1);
                  }}
                  options={[
                    { value: "", label: "Account: All" },
                    { value: "active", label: "Active Only" },
                    { value: "banned", label: "Banned Only" },
                  ]}
                  placeholder="Account: All"
                  compact
                />
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setCampus("");
                  setGender("");
                  setVerified("");
                  setDiscoverable("");
                  setBanned("");
                  setPage(1);
                  setFilterOpen(false);
                }}
                className="flex-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="ks-btn-primary flex-1 py-2.5 text-xs font-extrabold"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
