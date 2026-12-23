"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface BlockedItem {
  id: number;
  name: string;
  username: string;
  profile_pic: string;
  blocked_at: string;
}

export default function BlockedUsersPage() {
  const { showToast, showConfirm } = useApp();
  const [users, setUsers] = useState<BlockedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});

  const loadBlocked = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/blocked-users", { cache: "no-store" });
      const data = await res.json();
      if (data.success) setUsers(data.blocked_users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBlocked();
  }, [loadBlocked]);

  const handleUnblock = async (item: BlockedItem) => {
    const ok = await showConfirm(`Unblock ${item.name}?`, "Unblock User", "Unblock");
    if (!ok) return;
    const res = await fetch(`/api/unblock/${item.id}`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      showToast(`${item.name} unblocked.`);
      setExitingIds((prev) => ({ ...prev, [item.id]: true }));
      setTimeout(() => {
        setUsers((prev) => prev.filter((u) => u.id !== item.id));
      }, 260);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[700px] pb-20 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
              Blocked Users
            </h1>
            <p className="text-xs font-medium text-[#555d4e]">
              Blocked accounts cannot see your profile or message you.
            </p>
          </div>
          <Link
            href="/settings"
            className="inline-flex items-center gap-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] no-underline"
          >
            <FilledIcon name="arrow_back" size={16} />
            Settings
          </Link>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white" />
        ) : users.length === 0 ? (
          <div className="ks-card p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#466109]">
              <FilledIcon name="check_circle" size={26} />
            </div>
            <h2 className="font-heading text-base font-extrabold text-[#131512]">
              No blocked users
            </h2>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border sm:rounded-2xl border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className={`ks-item-transition flex items-center justify-between bg-white px-4 py-3.5 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.1)] ${
                  exitingIds[u.id] ? "ks-row-exiting" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={u.profile_pic}
                    alt={u.name}
                    className="h-10 w-10 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                  />
                  <div>
                    <p className="text-sm font-extrabold text-[#131512]">{u.name}</p>
                    <p className="text-[11px] font-medium text-[#555d4e]">
                      Blocked {new Date(u.blocked_at).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblock(u)}
                  className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#eff4e4] px-3.5 py-2 text-xs font-extrabold text-[#131512] hover:bg-[#c5eb52] cursor-pointer"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
