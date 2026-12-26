"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { EventFormModal, type EditableEvent } from "@/components/events/EventFormModal";

interface EventDetail extends EditableEvent {
  slug: string;
  campus_display: string;
  status: string;
  is_past: boolean;
  is_owner: boolean;
  can_edit: boolean;
  created_at: string;
}

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { showToast, showConfirm } = useApp();

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [lightbox, setLightbox] = useState(false);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/events/${params.slug}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setEvent(data.event);
      } else {
        setEvent(null);
      }
    } finally {
      setLoading(false);
    }
  }, [params.slug]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  const handleDelete = async () => {
    if (!event) return;
    const ok = await showConfirm(
      "This will permanently delete this event listing.",
      "Delete Event?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch("/api/events/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_id: event.id }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Event deleted.");
      router.push("/events");
    } else {
      showToast(data.error || "Could not delete");
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[960px] pb-24 pt-0 sm:pt-4">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] no-underline"
          >
            <FilledIcon name="arrow_back" size={17} />
            All Events
          </Link>
          {event && event.can_edit && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                <FilledIcon name="edit" size={16} />
                Edit
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1 rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2 text-xs font-extrabold text-[#dc2626] cursor-pointer"
              >
                <FilledIcon name="delete" size={16} />
                Delete
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-96 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white" />
        ) : !event ? (
          <div className="ks-card p-10 text-center">
            <h2 className="font-heading text-xl font-extrabold text-[#131512]">
              Event not found
            </h2>
            <Link
              href="/events"
              className="ks-btn-primary mt-4 inline-flex px-4 py-2 text-xs font-extrabold no-underline"
            >
              Browse Events
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden border-y border-x-0 sm:border sm:rounded-[24px] border-[rgba(19,21,18,0.11)] bg-white">
            <div className="grid grid-cols-1 lg:grid-cols-[400px_minmax(0,1fr)]">
              {/* Poster */}
              <div className="relative bg-[#eff4e4]">
                {event.poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={event.poster}
                    alt={event.title}
                    onClick={() => setLightbox(true)}
                    className="h-full max-h-[460px] w-full cursor-zoom-in object-cover"
                  />
                ) : (
                  <div className="flex h-72 w-full items-center justify-center text-[#7a8272] lg:h-full">
                    <FilledIcon name="celebration" size={64} />
                  </div>
                )}
              </div>

              {/* Details */}
              <div className="flex flex-col p-4 sm:p-7">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                      event.fee_type === "free"
                        ? "bg-[#c5eb52] text-[#131512]"
                        : "bg-[#131512] text-[#c5eb52]"
                    }`}
                  >
                    {event.fee_type === "free"
                      ? "Free Entry"
                      : event.fee_amount
                      ? `Entry Fee: ₹${event.fee_amount}`
                      : "Paid Entry"}
                  </span>
                  {event.status !== "approved" && (
                    <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-xs font-extrabold text-[#92400e]">
                      {event.status}
                    </span>
                  )}
                  {event.is_past && (
                    <span className="rounded-full bg-[#eff4e4] px-3 py-1 text-xs font-extrabold text-[#555d4e]">
                      Past Event
                    </span>
                  )}
                </div>

                <h1 className="font-heading text-2xl font-extrabold text-[#131512] sm:text-3xl">
                  {event.title}
                </h1>

                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="flex items-center gap-2.5 rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] p-3">
                    <FilledIcon name="event" size={20} className="text-[#131512]" />
                    <div>
                      <p className="text-[10px] font-extrabold uppercase text-[#555d4e]">
                        Event Date
                      </p>
                      <p className="text-xs font-extrabold text-[#131512]">{event.event_date}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] p-3">
                    <FilledIcon name="location_on" size={20} className="text-[#131512]" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase text-[#555d4e]">
                        Location
                      </p>
                      <p className="truncate text-xs font-extrabold text-[#131512]">
                        {event.location}
                        {event.campus_display ? ` (${event.campus_display})` : ""}
                      </p>
                    </div>
                  </div>
                  {event.last_reg_date && (
                    <div className="flex items-center gap-2.5 rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] p-3 sm:col-span-2">
                      <FilledIcon name="timer" size={20} className="text-[#131512]" />
                      <div>
                        <p className="text-[10px] font-extrabold uppercase text-[#555d4e]">
                          Registration Deadline
                        </p>
                        <p className="text-xs font-extrabold text-[#131512]">
                          {event.last_reg_date}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <p className="mt-5 whitespace-pre-wrap text-sm font-medium leading-relaxed text-[#555d4e]">
                  {event.description}
                </p>

                <div className="mt-6 flex flex-wrap gap-3 border-t border-[rgba(19,21,18,0.08)] pt-5">
                  {event.reg_link && (
                    <a
                      href={event.reg_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ks-btn-primary inline-flex flex-1 items-center justify-center gap-2 px-5 py-3 text-xs font-extrabold no-underline"
                    >
                      <FilledIcon name="app_registration" size={18} />
                      Register Now
                    </a>
                  )}
                  {event.page_link && (
                    <a
                      href={event.page_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-5 py-3 text-xs font-extrabold text-[#131512] no-underline"
                    >
                      <FilledIcon name="open_in_new" size={18} />
                      Event Page
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <EventFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSuccess={() => {
          setEditOpen(false);
          void loadEvent();
        }}
        editingEvent={event}
      />

      {lightbox && event?.poster && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightbox(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={event.poster}
            alt={event.title}
            className="max-h-[90vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </AppShell>
  );
}
