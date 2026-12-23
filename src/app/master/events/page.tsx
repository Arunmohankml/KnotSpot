"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";

interface AdminEventItem {
  id: number;
  title: string;
  campus_display: string;
  eventDate: string;
  status: string;
  poster: string | null;
}

export default function MasterEventsPage() {
  const { showToast, showConfirm } = useApp();
  const [events, setEvents] = useState<AdminEventItem[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});
  const [busyIds, setBusyIds] = useState<Record<number, boolean>>({});

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/master/events?status=${status}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) setEvents(data.events || []);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleAction = async (eventId: number, action: "approve" | "reject" | "delete") => {
    if (busyIds[eventId]) return;
    if (action === "delete") {
      const ok = await showConfirm("Delete this event?", "Delete Event", "Delete");
      if (!ok) return;
    }
    setBusyIds((prev) => ({ ...prev, [eventId]: true }));
    try {
      const res = await fetch("/api/master/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: eventId, action }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Event ${action}d.`);
        const nextStatus = action === "approve" ? "approved" : action === "reject" ? "rejected" : "";
        const shouldRemove = action === "delete" || (status !== "" && status !== nextStatus);
        if (shouldRemove) {
          setExitingIds((prev) => ({ ...prev, [eventId]: true }));
          setTimeout(() => {
            setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
            setExitingIds((prev) => {
              const next = { ...prev };
              delete next[eventId];
              return next;
            });
          }, 260);
        } else {
          setEvents((prev) =>
            prev.map((ev) => (ev.id === eventId ? { ...ev, status: nextStatus } : ev))
          );
        }
      }
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[eventId];
        return next;
      });
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1200px] pb-16 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-heading text-2xl font-extrabold text-[#131512]">Events Moderation</h1>
          <div className="flex flex-wrap gap-2">
            {["", "pending", "approved", "rejected"].map((s) => (
              <button
                key={s || "all"}
                type="button"
                onClick={() => setStatus(s)}
                className={`rounded-xl px-3.5 py-2 text-xs font-extrabold capitalize cursor-pointer ${
                  status === s
                    ? "bg-[#c5eb52] text-[#131512]"
                    : "border border-[rgba(19,21,18,0.14)] bg-white text-[#131512]"
                }`}
              >
                {s || "All"}
              </button>
            ))}
          </div>
        </div>
        <MasterNav />

        {loading ? (
          <MasterLoadingSkeleton label="Loading events moderation..." variant="cards" />
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {events.map((ev) => (
              <div
                key={ev.id}
                className={`ks-item-transition bg-white p-4 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.11)] ${
                  exitingIds[ev.id] ? "ks-item-exiting" : ""
                } ${busyIds[ev.id] ? "opacity-75" : ""}`}
              >
                {ev.poster && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ev.poster}
                    alt={ev.title}
                    className="mb-3 h-40 w-full rounded-xl object-cover"
                  />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-extrabold text-[#131512]">{ev.title}</span>
                  <span className="rounded-full bg-[#e8f0d6] px-2.5 py-0.5 text-[10px] font-extrabold capitalize text-[#466109]">
                    {ev.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#555d4e]">
                  {ev.eventDate} • {ev.campus_display}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleAction(ev.id, "approve")}
                    className="flex-1 rounded-xl bg-[#c5eb52] py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(ev.id, "reject")}
                    className="flex-1 rounded-xl bg-[#eff4e4] py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(ev.id, "delete")}
                    className="rounded-xl bg-[#fef2f2] px-3 py-2 text-xs font-extrabold text-[#dc2626] cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
