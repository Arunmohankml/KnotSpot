"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { CustomSelect } from "@/components/ui/CustomSelect";
import {
  BUG_CATEGORIES,
  SUGGESTION_CATEGORIES,
  TICKET_CATEGORIES,
} from "@/lib/campus-config";

type FeedbackTab = "bug" | "suggestion" | "ticket";

export default function FeedbackPage() {
  const router = useRouter();
  const { showToast, showAlert } = useApp();

  const [tab, setTab] = useState<FeedbackTab>("bug");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("ui");
  const [priority, setPriority] = useState("medium");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const categoryOptions =
    tab === "bug"
      ? BUG_CATEGORIES
      : tab === "suggestion"
      ? SUGGESTION_CATEGORIES
      : TICKET_CATEGORIES;

  const switchTab = (next: FeedbackTab) => {
    setTab(next);
    setCategory(
      next === "bug"
        ? BUG_CATEGORIES[0].value
        : next === "suggestion"
        ? SUGGESTION_CATEGORIES[0].value
        : TICKET_CATEGORIES[0].value
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      showAlert("Title and description are required.");
      return;
    }
    setSubmitting(true);
    try {
      let res: Response;
      if (tab === "bug") {
        const form = new FormData();
        form.append("type", "bug");
        form.append("category", category);
        form.append("title", title.trim());
        form.append("description", description.trim());
        form.append("page_url", window.location.href);
        form.append(
          "device_info",
          JSON.stringify({
            userAgent: navigator.userAgent,
            screen: `${window.innerWidth}x${window.innerHeight}`,
          })
        );
        if (screenshot) form.append("screenshot", screenshot);
        res = await fetch("/api/feedback/submit", { method: "POST", body: form });
      } else if (tab === "suggestion") {
        res = await fetch("/api/feedback/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "suggestion",
            category,
            priority,
            title: title.trim(),
            description: description.trim(),
          }),
        });
      } else {
        res = await fetch("/api/feedback/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "ticket",
            category,
            subject: title.trim(),
            message: description.trim(),
          }),
        });
      }

      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Submitted successfully!");
        setTitle("");
        setDescription("");
        setScreenshot(null);
        if (tab === "ticket" && data.id) {
          router.push(`/feedback/ticket/${data.id}`);
        } else {
          router.push("/feedback/history");
        }
      } else {
        showAlert(data.error || "Could not submit feedback");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[780px] pb-20 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#131512] sm:text-3xl">
              Support &amp; Feedback
            </h1>
            <p className="text-xs font-medium text-[#555d4e]">
              Report bugs, pitch ideas, or open a live support ticket.
            </p>
          </div>
          <Link
            href="/feedback/history"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] no-underline hover:bg-[#eff4e4]"
          >
            <FilledIcon name="history" size={17} />
            My Submissions
          </Link>
        </div>

        <div className="px-2.5 sm:px-0 mb-3 sm:mb-4">
          <SegmentedTabs
            activeId={tab}
            onChange={switchTab}
            rounded="2xl"
            items={[
              { id: "bug", label: "Report Bug", icon: "bug_report" },
              { id: "suggestion", label: "Suggest Feature", icon: "lightbulb" },
              { id: "ticket", label: "Support Ticket", icon: "support_agent" },
            ]}
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3 py-4 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
                Category
              </label>
              <CustomSelect
                value={category}
                onChange={setCategory}
                options={categoryOptions.map((c) => ({ value: c.value, label: c.label }))}
              />
            </div>

            {tab === "suggestion" && (
              <div>
                <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
                  Priority
                </label>
                <CustomSelect
                  value={priority}
                  onChange={setPriority}
                  options={[
                    { value: "low", label: "Nice to Have" },
                    { value: "medium", label: "Important" },
                    { value: "high", label: "High Impact" },
                  ]}
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
              {tab === "ticket" ? "Subject *" : "Title *"}
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                tab === "bug"
                  ? "Short summary of what went wrong"
                  : tab === "suggestion"
                  ? "What feature would make KnotSpot better?"
                  : "How can our support team help?"
              }
              className="h-11 w-full rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-4 text-sm font-semibold text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
              Details *
            </label>
            <textarea
              required
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include steps, campus details, or anything helpful..."
              className="w-full rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-4 text-sm font-medium text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512] focus:bg-white"
            />
          </div>

          {tab === "bug" && (
            <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-[rgba(19,21,18,0.22)] bg-[#f7f9f2] p-3.5 text-xs font-bold text-[#131512]">
              <FilledIcon name="add_photo_alternate" size={18} className="text-[#131512]" />
              {screenshot ? screenshot.name : "Attach Screenshot (optional)"}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="ks-btn-primary inline-flex w-full items-center justify-center gap-2 py-3.5 text-xs font-extrabold disabled:opacity-50"
          >
            <FilledIcon name="send" size={17} />
            {submitting ? "Sending..." : "Submit"}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
