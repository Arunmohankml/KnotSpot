"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";

interface StaffItem {
  id: number;
  email: string;
  name: string;
  profile_pic: string;
  created_at: string;
}

export default function MasterStaffsPage() {
  const { showToast, showAlert, showConfirm } = useApp();
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});

  const loadStaff = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/master/staff", { cache: "no-store" });
      const data = await res.json();
      if (data.success) setStaff(data.staff || []);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/master/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", email }),
    });
    const data = await res.json();
    if (data.success) {
      setEmail("");
      showToast("Staff added!");
      void loadStaff(true);
    } else {
      showAlert(data.error || "Could not add staff");
    }
  };

  const handleRemove = async (item: StaffItem) => {
    const ok = await showConfirm(`Remove ${item.email} from staff?`, "Remove Staff", "Remove");
    if (!ok) return;
    const res = await fetch("/api/master/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove", id: item.id }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Staff removed.");
      setExitingIds((prev) => ({ ...prev, [item.id]: true }));
      setTimeout(() => {
        setStaff((prev) => prev.filter((s) => s.id !== item.id));
      }, 260);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1000px] pb-16 pt-0 sm:pt-1">
        <h1 className="mb-3 px-2.5 sm:px-0 font-heading text-2xl font-extrabold text-[#131512]">
          Staff &amp; Moderators
        </h1>
        <MasterNav />

        <form
          onSubmit={handleAdd}
          className="mb-4 flex gap-2 border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-3.5 sm:p-4"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="moderator@gmail.com"
            className="h-10 min-w-0 flex-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm text-[#131512] outline-none"
          />
          <button
            type="submit"
            className="ks-btn-primary px-5 text-xs font-extrabold"
          >
            Add Moderator
          </button>
        </form>

        {loading ? (
          <MasterLoadingSkeleton label="Loading staff list..." variant="rows" />
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-y-0 sm:divide-y-0 sm:space-y-2.5">
            {staff.map((s) => (
              <div
                key={s.id}
                className={`ks-item-transition flex items-center justify-between bg-white px-3 py-3 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.1)] sm:p-4 ${
                  exitingIds[s.id] ? "ks-row-exiting" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.profile_pic}
                    alt={s.name}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-sm font-extrabold text-[#131512]">{s.name}</p>
                    <p className="text-xs text-[#555d4e]">{s.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(s)}
                  className="rounded-xl bg-[#fef2f2] px-3.5 py-2 text-xs font-extrabold text-[#dc2626] cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
