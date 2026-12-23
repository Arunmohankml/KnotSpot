"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";

interface VerifyItem {
  user_id: number;
  name: string;
  email: string;
  campus_display: string;
  profile_pic: string;
  verification_image: string | null;
  verification_status: string;
  is_face_verified: boolean;
}

export default function MasterVerificationPage() {
  const { showToast, showAlert } = useApp();
  const [items, setItems] = useState<VerifyItem[]>([]);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});
  const [busyIds, setBusyIds] = useState<Record<number, boolean>>({});

  const loadList = useCallback(async () => {
    const append = page > 1;
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({
        mode: "verification",
        status,
        q,
        page: String(page),
      });
      const res = await fetch(`/api/master/users?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const incoming: VerifyItem[] = data.items || [];
        setItems((prev) => {
          if (!append) return incoming;
          const seen = new Set(prev.map((x) => x.user_id));
          return [...prev, ...incoming.filter((x) => !seen.has(x.user_id))];
        });
        setTotalPages(data.total_pages || 1);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [status, q, page]);

  useEffect(() => {
    const t = setTimeout(() => void loadList(), 200);
    return () => clearTimeout(t);
  }, [loadList]);

  const handleDecision = async (
    uid: number,
    action: "approve_face" | "reject_face" | "reset_verification"
  ) => {
    if (busyIds[uid]) return;
    setBusyIds((prev) => ({ ...prev, [uid]: true }));
    try {
      const res = await fetch("/api/master/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, user_id: uid }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Updated.");
        const nextStatus =
          action === "approve_face"
            ? "verified"
            : action === "reject_face"
              ? "rejected"
              : "unverified";
        const nextVerified = action === "approve_face";
        const shouldRemove = status !== "" && status !== nextStatus;

        if (shouldRemove) {
          setExitingIds((prev) => ({ ...prev, [uid]: true }));
          setTimeout(() => {
            setItems((prev) => prev.filter((item) => item.user_id !== uid));
            setExitingIds((prev) => {
              const next = { ...prev };
              delete next[uid];
              return next;
            });
          }, 260);
        } else {
          setItems((prev) =>
            prev.map((item) =>
              item.user_id === uid
                ? {
                    ...item,
                    verification_status: nextStatus,
                    is_face_verified: nextVerified,
                  }
                : item
            )
          );
        }
      } else {
        showAlert(data.error || "Action failed.");
      }
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[uid];
        return next;
      });
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1260px] pb-16 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-2.5">
          <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
            Face Verification Audit
          </h1>
          <div className="flex flex-wrap gap-2">
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or email..."
              className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3 text-xs font-semibold text-[#131512] outline-none"
            />
            {[
              { v: "", l: "All" },
              { v: "pending_review", l: "Pending Review" },
              { v: "verified", l: "Verified" },
              { v: "unverified", l: "Unverified" },
            ].map((s) => (
              <button
                key={s.v || "all"}
                type="button"
                onClick={() => {
                  setStatus(s.v);
                  setPage(1);
                }}
                className={`rounded-xl px-3 py-2 text-xs font-extrabold cursor-pointer ${
                  status === s.v
                    ? "bg-[#c5eb52] text-[#131512]"
                    : "border border-[rgba(19,21,18,0.14)] bg-white text-[#131512]"
                }`}
              >
                {s.l}
              </button>
            ))}
          </div>
        </div>
        <MasterNav />

        {loading ? (
          <MasterLoadingSkeleton label="Loading face verification queue..." variant="cards" />
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-y-0 sm:divide-y-0 sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {items.map((v) => (
              <div
                key={v.user_id}
                className={`ks-item-transition bg-white px-3 py-4 sm:p-4 sm:rounded-[22px] sm:border sm:border-[rgba(19,21,18,0.11)] ${
                  exitingIds[v.user_id] ? "ks-item-exiting" : ""
                } ${busyIds[v.user_id] ? "opacity-75" : ""}`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <Link
                    href={`/master/user/${v.user_id}`}
                    className="min-w-0 text-sm font-extrabold text-[#131512] hover:text-[#466109] no-underline"
                  >
                    <p className="truncate">{v.name}</p>
                    <p className="truncate text-[11px] font-normal text-[#555d4e]">
                      {v.email}
                    </p>
                  </Link>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      v.is_face_verified
                        ? "bg-[#c5eb52] text-[#131512]"
                        : "bg-[#fef3c7] text-[#92400e]"
                    }`}
                  >
                    {v.verification_status}
                  </span>
                </div>

                {v.verification_image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={v.verification_image}
                    alt={v.name}
                    className="mb-3 h-52 w-full rounded-2xl object-cover"
                  />
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busyIds[v.user_id])}
                    onClick={() => handleDecision(v.user_id, "approve_face")}
                    className="flex-1 rounded-xl bg-[#c5eb52] py-2 text-xs font-extrabold text-[#131512] cursor-pointer disabled:opacity-50"
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyIds[v.user_id])}
                    onClick={() => handleDecision(v.user_id, "reject_face")}
                    className="flex-1 rounded-xl bg-[#dc2626] py-2 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyIds[v.user_id])}
                    onClick={() => handleDecision(v.user_id, "reset_verification")}
                    className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 py-2 text-xs font-extrabold text-[#131512] cursor-pointer disabled:opacity-50"
                  >
                    Reset
                  </button>
                </div>
              </div>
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
    </AppShell>
  );
}
