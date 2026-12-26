"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface QotdData {
  questions: Array<{
    id: number;
    question_text: string;
    date: string;
    is_active: boolean;
    options?: Array<{ id: number; text: string; votes: number }>;
  }>;
  suggestions: Array<{
    id: number;
    question_text: string;
    options?: string[];
    status: string;
    suggested_by_name: string;
  }>;
}

export default function MasterQotdPage() {
  const { showToast, showAlert } = useApp();
  const [qotd, setQotd] = useState<QotdData | null>(null);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [questionText, setQuestionText] = useState("");
  const [options, setOptions] = useState(["Yes", "No", "Maybe"]);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<
    Array<{ question_text: string; options: string[] }>
  >([]);

  const loadQotd = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/master/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.qotd) {
        setQotd(json.qotd);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQotd();
  }, [loadQotd]);

  const runQotdAction = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/master/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (json.success) {
      showToast(json.message || "Updated!");
      const act = String(payload.action || "");
      if (act === "qotd_toggle_active") {
        const qid = Number(payload.question_id);
        setQotd((prev) =>
          prev
            ? {
                ...prev,
                questions: prev.questions.map((q) =>
                  q.id === qid ? { ...q, is_active: !q.is_active } : q
                ),
              }
            : prev
        );
      } else if (act === "qotd_approve_suggestion" || act === "qotd_reject_suggestion") {
        const sid = Number(payload.suggestion_id);
        const nextSt = act === "qotd_approve_suggestion" ? "approved" : "rejected";
        setQotd((prev) =>
          prev
            ? {
                ...prev,
                suggestions: prev.suggestions.map((s) =>
                  s.id === sid ? { ...s, status: nextSt } : s
                ),
              }
            : prev
        );
        if (act === "qotd_approve_suggestion") {
          void loadQotd(true);
        }
      } else {
        void loadQotd(true);
      }
    } else {
      showAlert(json.error || "Action failed.");
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) return;
    setPublishing(true);
    try {
      await runQotdAction({
        action: "qotd_post_question",
        question_text: questionText.trim(),
        options: options.map((o) => o.trim()).filter(Boolean),
      });
      setQuestionText("");
    } finally {
      setPublishing(false);
    }
  };

  const handleGenerateAi = async () => {
    setGeneratingAi(true);
    try {
      const res = await fetch("/api/master/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "qotd_generate_ai" }),
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.generated)) {
        setAiSuggestions(json.generated);
        showToast("Generated 5 campus QOTDs!");
      } else {
        showAlert(json.error || "Could not generate QOTDs.");
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1200px] pb-16 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0">
          <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
            Daily Questions (QOTD)
          </h1>
          <p className="text-xs font-medium text-[#555d4e]">
            Publish today&apos;s campus poll, toggle active questions &amp; review student suggestions.
          </p>
        </div>

        <MasterNav />

        {loading || !qotd ? (
          <MasterLoadingSkeleton label="Loading daily questions..." variant="dashboard" />
        ) : (
          <div className="space-y-5 px-2.5 sm:px-0">
            <form
              onSubmit={handlePublish}
              className="rounded-[22px] border border-[rgba(19,21,18,0.11)] bg-white p-4 sm:p-5"
            >
              <h2 className="mb-3 text-base font-extrabold text-[#131512]">
                Publish Today&apos;s QOTD
              </h2>
              <input
                required
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Ask campus a daily poll question..."
                className="mb-3 h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-4 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {options.map((opt, idx) => (
                  <input
                    key={idx}
                    value={opt}
                    onChange={(e) =>
                      setOptions((prev) =>
                        prev.map((x, i) => (i === idx ? e.target.value : x))
                      )
                    }
                    placeholder={`Option ${idx + 1}`}
                    className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs font-bold text-[#131512] outline-none"
                  />
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={publishing}
                  className="ks-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold disabled:opacity-60"
                >
                  {publishing && (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                  )}
                  {publishing ? "Publishing..." : "Publish Question"}
                </button>
                {options.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => [...prev, ""])}
                    className="rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
                  >
                    + Add Option
                  </button>
                )}
                <button
                  type="button"
                  disabled={generatingAi}
                  onClick={handleGenerateAi}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#131512] px-4 py-2 text-xs font-extrabold text-[#c5eb52] cursor-pointer disabled:opacity-60"
                >
                  <FilledIcon name="auto_awesome" size={15} />
                  {generatingAi ? "Generating..." : "Generate 5 College QOTDs with AI"}
                </button>
              </div>

              {aiSuggestions.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-[rgba(19,21,18,0.08)] pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#131512]">
                      AI Generated Polls — Tap to Publish or Load
                    </span>
                    <button
                      type="button"
                      onClick={() => setAiSuggestions([])}
                      className="text-[11px] font-bold text-[#555d4e] hover:text-[#131512] cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {aiSuggestions.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs font-extrabold text-[#131512] leading-snug">
                            {item.question_text}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {item.options.map((opt, oi) => (
                              <span
                                key={oi}
                                className="rounded-full bg-white border border-[rgba(19,21,18,0.08)] px-2 py-0.5 text-[10.5px] font-bold text-[#555d4e]"
                              >
                                {opt}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setQuestionText(item.question_text);
                              setOptions(item.options);
                              showToast("Loaded into editor");
                            }}
                            className="flex-1 rounded-full bg-white border border-[rgba(19,21,18,0.14)] py-1.5 text-[11px] font-extrabold text-[#131512] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await runQotdAction({
                                action: "qotd_post_question",
                                question_text: item.question_text,
                                options: item.options,
                              });
                              setAiSuggestions([]);
                            }}
                            className="flex-1 rounded-full bg-[#c5eb52] py-1.5 text-[11px] font-extrabold text-[#131512] cursor-pointer"
                          >
                            Publish Live
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="rounded-[22px] border border-[rgba(19,21,18,0.11)] bg-white p-4 sm:p-5">
                <h3 className="mb-3 text-sm font-extrabold text-[#131512]">
                  Recent Questions ({qotd.questions.length})
                </h3>
                <div className="space-y-3">
                  {qotd.questions.map((q) => (
                    <div
                      key={q.id}
                      className={`rounded-2xl border p-3.5 transition-colors ${
                        q.is_active
                          ? "border-[#9dc236] bg-[#f5fae9]"
                          : "border-[rgba(19,21,18,0.1)] bg-[#f7f9f2]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-extrabold text-[#131512] leading-snug">
                            {q.question_text}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-[#555d4e]">
                            {q.date}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            q.is_active
                              ? "bg-[#c5eb52] text-[#131512]"
                              : "bg-white border border-[rgba(19,21,18,0.14)] text-[#555d4e]"
                          }`}
                        >
                          {q.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      {q.options && q.options.length > 0 && (
                        <div className="mt-2.5 space-y-1.5">
                          {q.options.map((opt) => (
                            <div
                              key={opt.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(19,21,18,0.08)] bg-white px-3 py-1.5 text-[12px] font-bold text-[#131512]"
                            >
                              <span className="truncate">{opt.text}</span>
                              <span className="shrink-0 rounded-full bg-[#e8f0d6] px-2 py-0.5 text-[10.5px] font-extrabold text-[#131512]">
                                {opt.votes} {opt.votes === 1 ? "vote" : "votes"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 pt-2.5 border-t border-[rgba(19,21,18,0.08)] flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            runQotdAction({ action: "qotd_toggle_active", question_id: q.id })
                          }
                          className={`rounded-full px-3.5 py-1.5 text-[11px] font-extrabold cursor-pointer ${
                            q.is_active
                              ? "bg-white border border-[rgba(19,21,18,0.14)] text-[#131512] hover:bg-[#eff4e4]"
                              : "bg-[#c5eb52] text-[#131512] hover:bg-[#b8e33b]"
                          }`}
                        >
                          {q.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runQotdAction({ action: "qotd_delete_question", question_id: q.id })
                          }
                          className="rounded-full bg-[#fef2f2] border border-[#fecaca] px-3.5 py-1.5 text-[11px] font-extrabold text-[#dc2626] hover:bg-[#fee2e2] cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-[22px] border border-[rgba(19,21,18,0.11)] bg-white p-4 sm:p-5">
                <h3 className="mb-3 text-sm font-extrabold text-[#131512]">
                  Student Suggestions ({qotd.suggestions.length})
                </h3>
                <div className="space-y-3">
                  {qotd.suggestions.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-extrabold text-[#131512] leading-snug">
                            {s.question_text}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-[#555d4e]">
                            By {s.suggested_by_name}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold capitalize ${
                            s.status === "approved"
                              ? "bg-[#e8f0d6] text-[#131512]"
                              : s.status === "rejected"
                              ? "bg-[#fef2f2] text-[#dc2626]"
                              : "bg-[#c5eb52] text-[#131512]"
                          }`}
                        >
                          {s.status}
                        </span>
                      </div>

                      {s.options && s.options.length > 0 && (
                        <div className="mt-2.5 space-y-1">
                          {s.options.map((opt, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-[rgba(19,21,18,0.08)] bg-white px-3 py-1.5 text-[12px] font-bold text-[#131512]"
                            >
                              {opt}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 pt-2.5 border-t border-[rgba(19,21,18,0.08)] flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            runQotdAction({
                              action: "qotd_approve_suggestion",
                              suggestion_id: s.id,
                            })
                          }
                          className="rounded-full bg-[#c5eb52] px-3.5 py-1.5 text-[11px] font-extrabold text-[#131512] hover:bg-[#b8e33b] cursor-pointer"
                        >
                          {s.status === "approved" ? "Re-Publish Live" : "Approve & Go Live"}
                        </button>
                        {s.status === "pending" && (
                          <button
                            type="button"
                            onClick={() =>
                              runQotdAction({
                                action: "qotd_reject_suggestion",
                                suggestion_id: s.id,
                              })
                            }
                            className="rounded-full bg-white border border-[rgba(19,21,18,0.14)] px-3.5 py-1.5 text-[11px] font-extrabold text-[#131512] hover:bg-[#eff4e4] cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            runQotdAction({
                              action: "qotd_delete_suggestion",
                              suggestion_id: s.id,
                            })
                          }
                          className="rounded-full bg-[#fef2f2] border border-[#fecaca] px-3.5 py-1.5 text-[11px] font-extrabold text-[#dc2626] hover:bg-[#fee2e2] cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
