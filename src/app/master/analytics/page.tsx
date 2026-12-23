"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Chart } from "chart.js/auto";
import { AppShell } from "@/components/layout/AppShell";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface AnalyticsPayload {
  overview: Record<string, number>;
  user_analytics: {
    gender: Record<string, number>;
    age_groups: Record<string, number>;
    avg_age: number;
    top_campuses: Array<{ label: string; count: number }>;
    top_courses: Array<{ label: string; count: number }>;
    top_languages: Array<{ label: string; count: number }>;
    looking_for: Record<string, number>;
    verification: Record<string, number>;
    discoverable: { discoverable: number; hidden: number };
  };
  growth: Array<{ label: string; count: number }>;
  engagement: Record<string, number>;
  feature_usage: Array<{ feature: string; total: number; today: number }>;
  matching_analytics: Record<string, number>;
  chat_analytics: {
    today: number;
    week: number;
    month: number;
    total: number;
    conversations: number;
    avg_per_conversation: number;
    top_senders: Array<{ label: string; count: number }>;
    growth_chart: Array<{ label: string; count: number }>;
  };
  voice_analytics: {
    total_rooms: number;
    voice_online: number;
    joins_today: number;
    joins_week: number;
    joins_month: number;
    popular_rooms: Array<{ name: string; count: number }>;
  };
  confession_analytics: {
    total: number;
    today: number;
    week: number;
    month: number;
    comments_total: number;
    comments_today: number;
    total_likes: number;
    reports: number;
    flagged: number;
    pending_review: number;
    rejected: number;
    most_liked: Array<{ id: number; content: string; likes_count: number }>;
  };
  room_finder_analytics: {
    total_listings: number;
    active_listings: number;
    listings_today: number;
    listings_week: number;
    listings_month: number;
    total_requests: number;
    requests_today: number;
    saved_count: number;
    by_campus: Array<{ campus: string; count: number }>;
  };
  user_journey: Array<{ step: string; count: number }>;
  moderation_analytics: Record<string, number>;
  system_health: Record<string, number>;
  retention: { cohort_size: number; day1: number; day7: number; day30: number };
  live_activity: Array<{ kind: string; label: string; detail: string; ts: string }>;
  generated_at: string;
}

export default function MasterAnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [period, setPeriod] = useState("30d");
  const [loading, setLoading] = useState(true);

  const growthCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const featureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const genderCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const funnelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const chartsRef = useRef<Chart[]>([]);

  const loadAnalytics = useCallback(async (p = period) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/master/analytics?period=${p}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) setData(json);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void loadAnalytics(period);
  }, [period, loadAnalytics]);

  // 15s live activity refresh
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const res = await fetch("/api/master/analytics?section=live", { cache: "no-store" });
        const json = await res.json();
        if (json.success && json.live_activity) {
          setData((prev) => (prev ? { ...prev, live_activity: json.live_activity } : prev));
        }
      } catch {
        // ignore polling error
      }
    }, 15000);
    return () => clearInterval(id);
  }, []);

  // Build Chart.js charts cleanly
  useEffect(() => {
    chartsRef.current.forEach((c) => c.destroy());
    chartsRef.current = [];
    if (!data) return;

    if (growthCanvasRef.current) {
      chartsRef.current.push(
        new Chart(growthCanvasRef.current, {
          type: "line",
          data: {
            labels: data.growth.map((g) => g.label),
            datasets: [
              {
                label: "New Signups",
                data: data.growth.map((g) => g.count),
                borderColor: "#466109",
                backgroundColor: "rgba(197,235,82,0.28)",
                fill: true,
                tension: 0.35,
              },
            ],
          },
          options: { responsive: true, plugins: { legend: { display: false } } },
        })
      );
    }

    if (featureCanvasRef.current) {
      chartsRef.current.push(
        new Chart(featureCanvasRef.current, {
          type: "bar",
          data: {
            labels: data.feature_usage.map((f) => f.feature),
            datasets: [
              {
                label: "Total",
                data: data.feature_usage.map((f) => f.total),
                backgroundColor: "#9dc236",
                borderRadius: 8,
              },
            ],
          },
          options: { responsive: true, plugins: { legend: { display: false } } },
        })
      );
    }

    if (genderCanvasRef.current) {
      const entries = Object.entries(data.user_analytics.gender);
      chartsRef.current.push(
        new Chart(genderCanvasRef.current, {
          type: "doughnut",
          data: {
            labels: entries.map(([k]) => k),
            datasets: [
              {
                data: entries.map(([, v]) => v),
                backgroundColor: ["#131512", "#c5eb52", "#9dc236", "#555d4e"],
              },
            ],
          },
          options: { responsive: true },
        })
      );
    }

    if (funnelCanvasRef.current) {
      chartsRef.current.push(
        new Chart(funnelCanvasRef.current, {
          type: "bar",
          data: {
            labels: data.user_journey.map((u) => u.step),
            datasets: [
              {
                label: "Users",
                data: data.user_journey.map((u) => u.count),
                backgroundColor: "#466109",
                borderRadius: 8,
              },
            ],
          },
          options: {
            indexAxis: "y",
            responsive: true,
            plugins: { legend: { display: false } },
          },
        })
      );
    }

    return () => {
      chartsRef.current.forEach((c) => c.destroy());
      chartsRef.current = [];
    };
  }, [data]);

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1280px] pb-20 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#131512] sm:text-3xl">
              Platform Analytics
            </h1>
            <p className="text-xs font-medium text-[#555d4e]">
              Real-time KPIs, funnel retention, campus distribution &amp; activity feed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {["today", "7d", "30d", "90d", "1y", "all"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold uppercase cursor-pointer ${
                  period === p
                    ? "bg-[#c5eb52] text-[#131512]"
                    : "border border-[rgba(19,21,18,0.14)] bg-white text-[#131512]"
                }`}
              >
                {p}
              </button>
            ))}
            <a
              href={`/api/master/analytics?period=${period}&export=1`}
              className="inline-flex items-center gap-1 rounded-xl bg-[#131512] px-3.5 py-1.5 text-xs font-extrabold text-[#c5eb52] no-underline"
            >
              <FilledIcon name="download" size={15} />
              Export JSON
            </a>
          </div>
        </div>

        <MasterNav />

        {loading || !data ? (
          <MasterLoadingSkeleton label="Loading analytics & charts..." variant="dashboard" />
        ) : (
          <div className="space-y-6">
            {/* Overview KPI Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {[
                { l: "Total Users", v: data.overview.total_users },
                { l: "DAU", v: data.overview.dau },
                { l: "WAU", v: data.overview.wau },
                { l: "MAU", v: data.overview.mau },
                { l: "Discoverable", v: data.overview.total_active_users },
                { l: "Face Verified", v: data.overview.total_face_verified },
                { l: "New Today", v: data.overview.new_users_today },
                { l: "Total Matches", v: data.overview.total_matches },
                { l: "Total Messages", v: data.overview.total_messages },
                { l: "Confessions", v: data.overview.total_confessions },
                { l: "Knots", v: data.overview.total_knots },
                { l: "Communities", v: data.overview.total_communities },
              ].map((kpi) => (
                <div
                  key={kpi.l}
                  className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm"
                >
                  <p className="text-[11px] font-bold text-[var(--muted)]">{kpi.l}</p>
                  <p className="mt-1 font-heading text-2xl font-extrabold text-[var(--ink)]">
                    {kpi.v ?? 0}
                  </p>
                </div>
              ))}
            </div>

            {/* Charts Row 1 */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-[24px] border border-[var(--border)] bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-heading text-sm font-extrabold">
                  Signup Growth ({period})
                </h2>
                <canvas ref={growthCanvasRef} />
              </div>
              <div className="rounded-[24px] border border-[var(--border)] bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-heading text-sm font-extrabold">Feature Usage</h2>
                <canvas ref={featureCanvasRef} />
              </div>
            </div>

            {/* Charts Row 2 */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-[24px] border border-[var(--border)] bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-heading text-sm font-extrabold">User Funnel</h2>
                <canvas ref={funnelCanvasRef} />
              </div>
              <div className="rounded-[24px] border border-[var(--border)] bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-heading text-sm font-extrabold">
                  Gender Distribution (Avg Age {data.user_analytics.avg_age})
                </h2>
                <div className="mx-auto max-w-[280px]">
                  <canvas ref={genderCanvasRef} />
                </div>
              </div>
            </div>

            {/* Retention + Matching + Voice + Moderation */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm text-xs space-y-1.5">
                <h3 className="font-heading text-sm font-extrabold">Retention Cohort</h3>
                <p>Cohort Size: {data.retention.cohort_size}</p>
                <p>Day 1: {data.retention.day1}%</p>
                <p>Day 7: {data.retention.day7}%</p>
                <p>Day 30: {data.retention.day30}%</p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm text-xs space-y-1.5">
                <h3 className="font-heading text-sm font-extrabold">Matching</h3>
                <p>Accepted: {data.matching_analytics.accepted}</p>
                <p>Pending: {data.matching_analytics.pending}</p>
                <p>Acceptance Rate: {data.matching_analytics.acceptance_rate}%</p>
                <p>Sparks Sent: {data.matching_analytics.sparks_sent}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm text-xs space-y-1.5">
                <h3 className="font-heading text-sm font-extrabold">Voice &amp; RoomFinder</h3>
                <p>Voice Online: {data.voice_analytics.voice_online}</p>
                <p>Voice Joins (7d): {data.voice_analytics.joins_week}</p>
                <p>Active Rooms: {data.room_finder_analytics.active_listings}</p>
                <p>Room Requests: {data.room_finder_analytics.total_requests}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm text-xs space-y-1.5">
                <h3 className="font-heading text-sm font-extrabold">Safety &amp; System</h3>
                <p>User Reports: {data.moderation_analytics.reports_total}</p>
                <p>Banned Users: {data.moderation_analytics.banned_users}</p>
                <p>Gallery Images: {data.system_health.image_count}</p>
                <p>FCM Tokens: {data.system_health.fcm_tokens}</p>
              </div>
            </div>

            {/* Top Campuses & Live Activity */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-[24px] border border-[var(--border)] bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-heading text-sm font-extrabold">Top Campuses</h2>
                <div className="space-y-2 text-xs">
                  {data.user_analytics.top_campuses.map((c) => (
                    <div
                      key={c.label}
                      className="flex items-center justify-between rounded-xl bg-[#f7f9f2] px-3 py-2 font-bold text-[#131512]"
                    >
                      <span>{c.label}</span>
                      <span className="text-[#466109]">{c.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[24px] border border-[var(--border)] bg-white p-5 shadow-sm">
                <h2 className="mb-3 flex items-center gap-2 font-heading text-sm font-extrabold">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                  Live Activity Stream (15s refresh)
                </h2>
                <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                  {data.live_activity.map((act, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <span className="mr-1.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-extrabold uppercase">
                          {act.kind}
                        </span>
                        <span className="font-extrabold">{act.label}</span>{" "}
                        <span className="text-[var(--muted)]">— {act.detail}</span>
                      </div>
                      <span className="shrink-0 text-[10px] text-[var(--muted)]">
                        {new Date(act.ts).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
