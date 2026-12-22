"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

export default function EditConfessionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useApp();
  const id = params.id;

  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`/api/confessions/${id}`, { cache: "no-store" });
        const data = await res.json();
        if (data.success && data.confession) {
          setContent(data.confession.content || "");
        } else {
          showToast(data.error || "Confession not found", "error");
          router.replace("/confessions");
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id, router, showToast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      showToast("Content cannot be empty", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/confessions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Confession updated!", "success");
        router.push(`/confessions/${id}`);
      } else {
        showToast(data.error || "Could not update confession", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[640px] py-1 sm:py-6">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <Link
            href={`/confessions/${id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] no-underline"
          >
            <FilledIcon name="arrow_back" size={17} />
            Back
          </Link>
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#555d4e]">
            Edit Confession
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3 py-4 sm:p-6"
        >
          <h1 className="mb-3 font-heading text-xl font-extrabold text-[#131512]">
            Update Your Confession
          </h1>
          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-[#eff4e4]" />
          ) : (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={6}
              maxLength={2000}
              className="w-full resize-none rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-4 text-sm font-medium text-[#131512] outline-none focus:border-[#131512] focus:bg-white"
            />
          )}

          <div className="mt-4 flex items-center justify-end gap-3">
            <Link
              href={`/confessions/${id}`}
              className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#eff4e4] px-4 py-2.5 text-xs font-extrabold text-[#131512] no-underline"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving || loading}
              className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-extrabold disabled:opacity-50"
            >
              <FilledIcon name="save" size={16} />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
