"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface TicketMsg {
  id: number;
  message: string;
  is_admin: boolean;
  is_mine: boolean;
  created_at: string;
}

export default function FeedbackTicketPage() {
  const params = useParams<{ id: string }>();
  const { showToast, showAlert } = useApp();

  const [ticket, setTicket] = useState<{
    id: number;
    subject: string;
    category: string;
    status: string;
    created_at: string;
  } | null>(null);
  const [messages, setMessages] = useState<TicketMsg[]>([]);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  const loadTicket = useCallback(async () => {
    try {
      const res = await fetch(`/api/feedback/ticket/${params.id}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setTicket(data.ticket);
        setMessages(data.messages || []);
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void loadTicket();
    const id = setInterval(() => void loadTicket(), 6000);
    return () => clearInterval(id);
  }, [loadTicket]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/feedback/ticket/${params.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: reply.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setReply("");
        void loadTicket();
      } else {
        showAlert(data.error || "Could not send message");
      }
    } finally {
      setSending(false);
    }
  };

  const handleCloseToggle = async () => {
    if (!ticket) return;
    const nextStatus = ticket.status === "closed" ? "open" : "closed";
    const res = await fetch(`/api/feedback/ticket/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (data.success) {
      setTicket({ ...ticket, status: data.status });
      showToast(`Ticket marked ${data.status}.`);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[760px] pb-24 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <Link
            href="/feedback/history"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] no-underline"
          >
            <FilledIcon name="arrow_back" size={17} />
            Back to Tickets
          </Link>
          {ticket && (
            <button
              type="button"
              onClick={handleCloseToggle}
              className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
            >
              {ticket.status === "closed" ? "Reopen Ticket" : "Close Ticket"}
            </button>
          )}
        </div>

        {loading ? (
          <div className="h-72 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white" />
        ) : !ticket ? (
          <div className="ks-card p-10 text-center">
            <h2 className="font-heading text-lg font-extrabold text-[#131512]">Ticket not found</h2>
          </div>
        ) : (
          <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3 py-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[rgba(19,21,18,0.08)] pb-3">
              <div>
                <h1 className="font-heading text-lg font-extrabold text-[#131512]">
                  #{ticket.id}: {ticket.subject}
                </h1>
                <p className="text-xs font-medium text-[#555d4e]">{ticket.category}</p>
              </div>
              <span className="rounded-full bg-[#e8f0d6] px-3 py-1 text-xs font-extrabold capitalize text-[#466109]">
                {ticket.status.replace("_", " ")}
              </span>
            </div>

            <div className="mb-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.is_mine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm font-medium ${
                      m.is_mine
                        ? "bg-[#131512] text-[#e8f0d6]"
                        : "bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] text-[#131512]"
                    }`}
                  >
                    {m.is_admin && (
                      <p className="mb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#466109]">
                        KnotSpot Support
                      </p>
                    )}
                    <p className="whitespace-pre-wrap">{m.message}</p>
                  </div>
                </div>
              ))}
            </div>

            {ticket.status !== "closed" && (
              <form onSubmit={handleSend} className="flex gap-2">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a message..."
                  className="h-10 min-w-0 flex-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm text-[#131512] outline-none focus:border-[#131512]"
                />
                <button
                  type="submit"
                  disabled={sending || !reply.trim()}
                  className="ks-btn-primary px-4 text-xs font-extrabold disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
