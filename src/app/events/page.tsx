"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { AppFooter } from "@/components/ui/AppFooter";
import { EventFormModal, type EditableEvent } from "@/components/events/EventFormModal";
import { CAMPUS_CHOICES } from "@/lib/campus-config";
import { getCached, setCached } from "@/lib/swr-cache";

interface EventItem extends EditableEvent {
  slug: string;
  campus_display: string;
  status: string;
  is_past: boolean;
  can_edit: boolean;
  created_at: string;
}

export default function EventsPage() {
  const router = useRouter();
  const { authenticated, showToast, showConfirm } = useApp();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [myPending, setMyPending] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [campus, setCampus] = useState("");
  const [month, setMonth] = useState("");
  const [fee, setFee] = useState("");
  const [sort, setSort] = useState<"latest" | "earliest">("latest");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const [filterOpen, setFilterOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EditableEvent | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});

  const loadEvents = useCallback(async (silent = false) => {
    const append = page > 1 && !silent;
    const qs = new URLSearchParams();
    if (q.trim()) qs.set("q", q.trim());
    if (campus) qs.set("campus", campus);
    if (month) qs.set("month", month);
    if (fee) qs.set("fee", fee);
    qs.set("sort", sort);
    qs.set("page", String(page));

    const cacheKey = `events_${qs.toString()}`;
    const cached = !append && page === 1
      ? getCached<{ events: EventItem[]; my_events: EventItem[]; total_pages: number }>(
          cacheKey,
          15 * 60 * 1000
        )
      : null;

    if (cached && !silent) {
      setEvents(cached.events);
      setMyPending(cached.my_events);
      setTotalPages(cached.total_pages);
      setLoading(false);
    } else if (append) {
      setLoadingMore(true);
    } else if (!silent) {
      setLoading(true);
    }

    try {
      const res = await fetch(`/api/events/list?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const incoming: EventItem[] = data.events || [];
        setEvents((prev) => {
          if (!append) return incoming;
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
        });
        const myEv = data.my_events || [];
        const tp = data.total_pages || 1;
        setMyPending(myEv);
        setTotalPages(tp);
        if (!append && page === 1) {
          setCached(cacheKey, { events: incoming, my_events: myEv, total_pages: tp });
        }
      }
    } finally {
      if (!silent) setLoading(false);
      setLoadingMore(false);
    }
  }, [q, campus, month, fee, sort, page]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadEvents();
    }, 220);
    return () => clearTimeout(t);
  }, [loadEvents]);

  const handleDelete = async (evId: number) => {
    const ok = await showConfirm(
      "Are you sure you want to delete this event?",
      "Delete Event?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch("/api/events/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_id: evId }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Event deleted.");
      setExitingIds((prev) => ({ ...prev, [evId]: true }));
      setTimeout(() => {
        setEvents((prev) => prev.filter((ev) => ev.id !== evId));
        setMyPending((prev) => prev.filter((ev) => ev.id !== evId));
      }, 260);
    } else {
      showToast(data.error || "Could not delete event");
    }
  };

  const campusOptions = [
    { value: "", label: "All Campuses" },
    ...CAMPUS_CHOICES.map((c) => ({ value: c, label: c })),
  ];

  const activeFilters = [campus, month, fee].filter(Boolean).length;

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1220px] pb-16 pt-0 sm:pt-1">
        <MobilePageHeader title="Campus Events" showBack />

        {/* Header */}
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-3">
          <div className="hidden lg:block">
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#131512] sm:text-3xl">
              Discover College Events
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!authenticated) {
                router.push("/login?next=/events");
                return;
              }
              setEditing(null);
              setFormOpen(true);
            }}
            className="ks-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold"
          >
            <FilledIcon name="add_circle" size={18} />
            List an Event
          </button>
        </div>

        {/* Search + Controls */}
        <div className="sticky top-[52px] z-20 mb-2 bg-[#f7f9f2]/95 px-2.5 py-2 backdrop-blur-md lg:static lg:mb-3 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <FilledIcon
              name="search"
              size={19}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8272]"
            />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search fests, workshops, hackathons, venues..."
              className="h-11 w-full rounded-2xl border border-[rgba(19,21,18,0.14)] bg-white pl-10 pr-4 text-sm font-medium text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSort((s) => (s === "latest" ? "earliest" : "latest"));
                setPage(1);
              }}
              className="inline-flex h-11 items-center gap-1.5 rounded-2xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 text-xs font-extrabold text-[#131512] cursor-pointer"
            >
              <FilledIcon name="swap_vert" size={18} className="text-[#131512]" />
              {sort === "latest" ? "Latest Added" : "Soonest Date"}
            </button>
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              className={`inline-flex h-11 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-extrabold cursor-pointer ${
                activeFilters > 0
                  ? "border-[#c5eb52] bg-[#c5eb52] text-[#131512]"
                  : "border-[rgba(19,21,18,0.14)] bg-white text-[#131512]"
              }`}
            >
              <FilledIcon name="filter_list" size={18} className="text-[#131512]" />
              Filters
              {activeFilters > 0 && (
                <span className="rounded-full bg-[#131512] px-1.5 py-0.5 text-[10px] text-[#c5eb52]">
                  {activeFilters}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* User's Pending Submissions */}
        {myPending.length > 0 && (
          <section className="mb-4 border-y border-x-0 sm:border sm:rounded-[20px] border-[rgba(19,21,18,0.12)] bg-[#e8f0d6] px-3 py-3.5 sm:p-4">
            <h2 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#131512]">
              <FilledIcon name="hourglass_top" size={17} className="text-[#131512]" />
              Your Pending Submissions ({myPending.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {myPending.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[rgba(19,21,18,0.1)] bg-white p-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/events/${ev.slug || ev.id}`}
                      className="block truncate text-sm font-extrabold text-[#131512] no-underline"
                    >
                      {ev.title}
                    </Link>
                    <p className="text-[11px] font-bold text-[#131512]">
                      Pending Admin Review • {ev.event_date}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(ev);
                        setFormOpen(true);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#eff4e4] text-[#131512] cursor-pointer"
                    >
                      <FilledIcon name="edit" size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ev.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fef2f2] text-[#dc2626] cursor-pointer"
                    >
                      <FilledIcon name="delete" size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Events Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white"
              />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="ks-card p-10 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#131512]">
              <FilledIcon name="event_busy" size={28} />
            </div>
            <h2 className="font-heading text-lg font-extrabold text-[#131512]">
              No events found
            </h2>
            <p className="mt-1 text-sm text-[#555d4e]">
              Try changing filters or submit a campus fest or club event!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.1)] border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {events.map((ev) => (
              <article
                key={ev.id}
                className={`ks-item-transition group flex flex-col overflow-hidden bg-white sm:rounded-[22px] sm:border sm:border-[rgba(19,21,18,0.11)] transition hover:border-[rgba(19,21,18,0.28)] ${
                  exitingIds[ev.id] ? "ks-item-exiting" : ""
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#eff4e4]">
                  {ev.poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ev.poster}
                      alt={ev.title}
                      onClick={() => setLightboxSrc(ev.poster || null)}
                      className="h-full w-full cursor-zoom-in object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#7a8272]">
                      <FilledIcon name="celebration" size={44} />
                    </div>
                  )}

                  <span
                    className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                      ev.fee_type === "free"
                        ? "bg-[#c5eb52] text-[#131512]"
                        : "bg-[#131512] text-[#c5eb52]"
                    }`}
                  >
                    {ev.fee_type === "free"
                      ? "Free"
                      : ev.fee_amount
                      ? `₹${ev.fee_amount}`
                      : "Paid"}
                  </span>

                  {ev.is_past && (
                    <span className="absolute right-3 top-3 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-extrabold text-white">
                      Ended
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-[#131512]">
                    <FilledIcon name="calendar_today" size={14} />
                    <span>{ev.event_date}</span>
                  </div>

                  <Link
                    href={`/events/${ev.slug || ev.id}`}
                    className="line-clamp-2 font-heading text-base font-extrabold leading-snug text-[#131512] hover:text-[#131512] no-underline"
                  >
                    {ev.title}
                  </Link>

                  <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-[#555d4e]">
                    <FilledIcon name="location_on" size={14} />
                    <span className="truncate">
                      {ev.location}
                      {ev.campus_display ? ` • ${ev.campus_display}` : ""}
                    </span>
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                    <Link
                      href={`/events/${ev.slug || ev.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#e8f0d6] py-2 text-xs font-extrabold text-[#131512] hover:bg-[#c5eb52] no-underline"
                    >
                      View Details
                      <FilledIcon name="chevron_right" size={16} />
                    </Link>
                    {ev.can_edit && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(ev);
                          setFormOpen(true);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#eff4e4] text-[#131512] cursor-pointer"
                        title="Edit"
                      >
                        <FilledIcon name="edit" size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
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

        <AppFooter />
      </div>

      {/* Filter Drawer/Modal */}
      {filterOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setFilterOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 shadow-2xl sm:rounded-[24px]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-heading text-lg font-extrabold text-[#131512]">
                Filter Events
              </h3>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
                  Campus
                </label>
                <CustomSelect
                  value={campus}
                  onChange={(v) => {
                    setCampus(v);
                    setPage(1);
                  }}
                  options={campusOptions}
                  placeholder="All Campuses"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
                  Month
                </label>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => {
                    setMonth(e.target.value);
                    setPage(1);
                  }}
                  className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
                  Entry Fee
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { v: "", l: "Any" },
                    { v: "free", l: "Free" },
                    { v: "paid", l: "Paid" },
                  ].map((opt) => (
                    <button
                      key={opt.v || "any"}
                      type="button"
                      onClick={() => {
                        setFee(opt.v);
                        setPage(1);
                      }}
                      className={`rounded-xl py-2.5 text-xs font-extrabold cursor-pointer ${
                        fee === opt.v
                          ? "bg-[#c5eb52] text-[#131512]"
                          : "bg-[#eff4e4] text-[#131512]"
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setCampus("");
                  setMonth("");
                  setFee("");
                  setPage(1);
                  setFilterOpen(false);
                }}
                className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex-1 rounded-xl bg-[#c5eb52] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <EventFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSuccess={() => {
          setFormOpen(false);
          setEditing(null);
          void loadEvents(true);
        }}
        editingEvent={editing}
      />

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxSrc(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxSrc}
            alt="Event poster"
            className="max-h-[90vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </AppShell>
  );
}
