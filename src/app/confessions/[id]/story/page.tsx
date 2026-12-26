"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import html2canvas from "html2canvas";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface StoryConfession {
  id: number;
  content: string;
  campus_display: string;
  display_name: string;
  likes_count: number;
  created_at: string;
}

export default function ConfessionStoryPage() {
  const params = useParams<{ id: string }>();
  const { showToast } = useApp();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [confession, setConfession] = useState<StoryConfession | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`/api/confessions/${params.id}`, { cache: "no-store" });
        const data = await res.json();
        if (data.success && data.confession) {
          setConfession(data.confession);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [params.id]);

  const handleDownload = async () => {
    if (!cardRef.current || !confession) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 3,
        useCORS: true,
        backgroundColor: null,
      });
      const link = document.createElement("a");
      link.download = `knotspot-confession-${confession.id}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      showToast("Story card downloaded!", "success");
    } catch {
      showToast("Failed to export story PNG.", "error");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AppShell forceHideNav>
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7f9f2] px-4 py-8">
        <div className="mb-5 flex w-full max-w-[380px] items-center justify-between">
          <Link
            href={`/confessions/${params.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] hover:bg-[#eff4e4] no-underline"
          >
            <FilledIcon name="close" size={17} />
            Close
          </Link>
          <button
            type="button"
            disabled={downloading || loading || !confession}
            onClick={handleDownload}
            className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs font-extrabold disabled:opacity-50"
          >
            <FilledIcon name="download" size={17} />
            {downloading ? "Rendering..." : "Download PNG"}
          </button>
        </div>

        {loading ? (
          <div className="aspect-[9/16] w-full max-w-[360px] animate-pulse rounded-[32px] bg-[#e8f0d6]" />
        ) : !confession ? (
          <p className="text-sm font-bold text-[#555d4e]">Confession not found.</p>
        ) : (
          <div
            ref={cardRef}
            className="relative flex aspect-[9/16] w-full max-w-[360px] flex-col justify-between overflow-hidden rounded-[28px] bg-[#e8f0d6] border border-[rgba(19,21,18,0.14)] p-7 shadow-xl"
          >
            {/* Header pill */}
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 border border-[rgba(19,21,18,0.1)]">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#c5eb52] text-[#131512]">
                  <FilledIcon name="favorite" size={12} />
                </span>
                <span className="font-heading text-xs font-extrabold tracking-tight text-[#131512]">
                  KnotSpot
                </span>
              </div>
              <span className="rounded-full bg-[#131512] px-3 py-1 text-[11px] font-extrabold text-[#c5eb52]">
                #{confession.id}
              </span>
            </div>

            {/* Confession Speech Bubble */}
            <div className="my-auto rounded-[24px] bg-white border border-[rgba(19,21,18,0.1)] p-6">
              <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#131512]">
                <FilledIcon name="theater_comedy" size={17} />
                Campus Confession
              </div>
              <p className="whitespace-pre-wrap text-[17px] font-bold leading-relaxed text-[#131512]">
                {confession.content}
              </p>
              {confession.campus_display && (
                <div className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#eff4e4] px-3 py-1 text-[11px] font-extrabold text-[#131512]">
                  <FilledIcon name="location_on" size={13} className="text-[#131512]" />
                  {confession.campus_display}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between text-xs font-extrabold text-[#131512]/80">
              <span>knotspot.in/confessions/{confession.id}</span>
              <span className="inline-flex items-center gap-1">
                <FilledIcon name="favorite" size={14} className="text-[#131512]" />
                {confession.likes_count}
              </span>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
