"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { MasterNav } from "@/components/master/MasterNav";
import { FilledIcon } from "@/components/ui/FilledIcon";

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
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async (p = page) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/master/users?mode=all&page=${p}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setItems(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.total_pages || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadUsers(page);
  }, [page, loadUsers]);

  const filtered = items.filter((u) => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (
      u.name.toLowerCase().includes(s) ||
      u.email.toLowerCase().includes(s) ||
      u.campus_display.toLowerCase().includes(s)
    );
  });

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1260px] pb-16 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
              All Users ({total})
            </h1>
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter current page..."
            className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 text-xs font-semibold text-[#131512] outline-none focus:border-[#131512]"
          />
        </div>
        <MasterNav />

        {loading ? (
          <div className="h-80 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white" />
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

        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="text-xs font-extrabold text-[#555d4e]">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
