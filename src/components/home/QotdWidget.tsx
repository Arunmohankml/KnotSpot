"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";

export interface QotdOption {
  id: number;
  text: string;
  order: number;
  vote_count: number;
  percentage: number;
}

export interface QotdData {
  id: number;
  text: string;
  date: string;
  questioner: {
    type: "knotspot" | "user";
    id?: number;
    name?: string;
    avatar?: string;
  };
  total_votes: number;
  user_vote: number | null;
  options: QotdOption[];
}

export function QotdWidget({
  qotd: initialQotd,
  totalUsers,
}: {
  qotd: QotdData | null;
  totalUsers: number;
}) {
  const router = useRouter();
  const { showToast, showAlert } = useApp();
  const [qotd, setQotd] = useState<QotdData | null>(initialQotd);
  const [expanded, setExpanded] = useState(false);

  React.useEffect(() => {
    if (initialQotd) {
      setQotd((prev) => (prev && prev.id === initialQotd.id && prev.user_vote && !initialQotd.user_vote ? prev : initialQotd));
    }
  }, [initialQotd]);
  const [voting, setVoting] = useState(false);

  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggQuestion, setSuggQuestion] = useState("");
  const [suggOptions, setSuggOptions] = useState(["", ""]);
  const [submitting, setSubmitting] = useState(false);

  if (!qotd) {
    return (
      <div className="w-full bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] px-3.5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-full ks-shimmer shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="h-2.5 w-28 rounded-full ks-shimmer" />
            <div className="h-3.5 w-52 max-w-full rounded-full ks-shimmer" />
          </div>
        </div>
        <div className="w-6 h-6 rounded-full ks-shimmer shrink-0" />
      </div>
    );
  }

  const handleVote = async (optionId: number) => {
    if (qotd.user_vote || voting) return;
    setVoting(true);
    try {
      const res = await fetch("/api/question-of-the-day/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ option_id: optionId }),
      });
      const data = await res.json();
      if (data.success) {
        setQotd((prev) =>
          prev
            ? {
                ...prev,
                total_votes: data.total_votes,
                user_vote: data.user_vote,
                options: data.options,
              }
            : null
        );
      } else {
        showAlert(data.error || "Could not record vote.");
      }
    } catch {
      showAlert("Network error while voting.");
    } finally {
      setVoting(false);
    }
  };

  const handleSubmitSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = suggOptions.map((o) => o.trim()).filter(Boolean);
    if (!suggQuestion.trim() || cleaned.length < 2) {
      showAlert("Please enter a question and at least 2 options.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/question-of-the-day/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question_text: suggQuestion.trim(), options: cleaned }),
      });
      const data = await res.json();
      if (data.success) {
        setSuggestOpen(false);
        setSuggQuestion("");
        setSuggOptions(["", ""]);
        showToast(data.message || "Question suggestion submitted!");
      } else {
        showAlert(data.error || "Failed to submit.");
      }
    } catch {
      showAlert("Failed to submit suggestion.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="w-full bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] overflow-hidden transition-all">
        <div
          onClick={() => setExpanded((p) => !p)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && setExpanded((p) => !p)}
          className="flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer hover:bg-[#f7f9f2] transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {qotd.questioner.type === "knotspot" ? (
              <div className="w-9 h-9 rounded-full bg-[#c5eb52] text-[#131512] font-extrabold text-[15px] flex items-center justify-center shrink-0">
                K
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (qotd.questioner.id) router.push(`/profile/${qotd.questioner.id}`);
                }}
                className="shrink-0 cursor-pointer"
              >
                <img
                  src={qotd.questioner.avatar}
                  alt={qotd.questioner.name || "User"}
                  className="w-9 h-9 rounded-full object-cover ring-1 ring-[rgba(19,21,18,0.15)]"
                />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#466109]">
                {qotd.questioner.type === "knotspot"
                  ? "Question of the Day"
                  : `Asked by ${qotd.questioner.name}`}
              </div>
              <div className="text-[14px] font-bold text-[#131512] truncate">
                {qotd.text}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <FilledIcon
              name="expand_circle_down"
              size={21}
              className={`text-[#131512] transition-transform duration-200 ${
                expanded ? "rotate-180" : ""
              }`}
            />
            <div className="hidden sm:block w-[1px] h-5 bg-[rgba(19,21,18,0.12)]" />
            <div className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-bold text-[#131512]">
              <FilledIcon name="group" size={16} className="text-[#466109]" />
              <span>{totalUsers}</span>
            </div>
          </div>
        </div>

        <div className="ks-collapse" data-open={expanded ? "true" : "false"}>
          <div>
            <div className="px-3.5 pb-4 pt-1 border-t border-[rgba(19,21,18,0.08)]">
            <p className="text-[14px] font-bold text-[#131512] mb-3 mt-2 leading-snug">
              {qotd.text}
            </p>
            <div className="flex flex-col gap-2">
              {qotd.options.map((opt) => {
                const hasVoted = qotd.user_vote !== null;
                const isMine = qotd.user_vote === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={hasVoted || voting}
                    onClick={() => handleVote(opt.id)}
                    className={`relative overflow-hidden w-full text-left px-3.5 py-2.5 rounded-[12px] border text-[13px] font-bold transition-all cursor-pointer ${
                      isMine
                        ? "border-[#131512] bg-[#e8f0d6] text-[#131512]"
                        : "border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] text-[#131512] hover:border-[#131512]/40"
                    }`}
                  >
                    {hasVoted && (
                      <div
                        className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                          isMine ? "bg-[#c5eb52]/55" : "bg-[#e8f0d6]/65"
                        }`}
                        style={{ width: `${opt.percentage}%` }}
                      />
                    )}
                    <div className="relative flex items-center justify-between gap-2 z-10">
                      <span className="flex items-center gap-1.5">
                        {isMine && <FilledIcon name="check_circle" size={16} className="text-[#131512]" />}
                        {opt.text}
                      </span>
                      {hasVoted && (
                        <span className="text-[12px] font-extrabold text-[#131512]">
                          {opt.percentage}%
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between mt-3 pt-2 text-[12px] text-[#555d4e] font-semibold">
              <span>{qotd.total_votes} votes</span>
              <button
                type="button"
                onClick={() => setSuggestOpen(true)}
                className="inline-flex items-center gap-1 text-[#466109] font-extrabold hover:text-[#131512] cursor-pointer"
              >
                <FilledIcon name="add_circle" size={16} />
                Suggest tomorrow&apos;s question
              </button>
            </div>
          </div>
          </div>
        </div>
      </div>

      {/* Suggest QOTD Modal */}
      {suggestOpen && (
        <div className="fixed inset-0 bg-black/50 z-[9500] flex items-end md:items-center justify-center p-0 md:p-5 animate-fade-in">
          <div className="bg-white border border-[rgba(19,21,18,0.14)] w-full max-w-[460px] rounded-t-[24px] md:rounded-[24px] p-6 animate-slide-up max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[18px] font-extrabold text-[#131512]">
                Suggest Question of the Day
              </h3>
              <button
                type="button"
                onClick={() => setSuggestOpen(false)}
                className="w-8 h-8 rounded-full bg-[#eff4e4] flex items-center justify-center text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitSuggestion} className="space-y-3">
              <div>
                <label className="block text-[12px] font-bold text-[#555d4e] mb-1">
                  Your Question (max 200 chars)
                </label>
                <textarea
                  value={suggQuestion}
                  onChange={(e) => setSuggQuestion(e.target.value.slice(0, 200))}
                  rows={2}
                  placeholder="e.g. Best midnight food spot near campus?"
                  className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#f7f9f2] border border-[rgba(19,21,18,0.15)] text-[#131512] text-[14px] focus:border-[#131512] focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[12px] font-bold text-[#555d4e]">
                  Options (min 2)
                </label>
                {suggOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const next = [...suggOptions];
                        next[idx] = e.target.value.slice(0, 100);
                        setSuggOptions(next);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3.5 py-2.5 rounded-[12px] bg-[#f7f9f2] border border-[rgba(19,21,18,0.15)] text-[#131512] text-[14px] focus:border-[#131512] focus:outline-none"
                      required={idx < 2}
                    />
                    {idx >= 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSuggOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#d9383a] p-1 cursor-pointer"
                      >
                        <FilledIcon name="delete" size={20} />
                      </button>
                    )}
                  </div>
                ))}
                {suggOptions.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setSuggOptions((prev) => [...prev, ""])}
                    className="inline-flex items-center gap-1 text-[13px] font-bold text-[#466109] cursor-pointer"
                  >
                    <FilledIcon name="add_circle" size={18} />
                    Add option
                  </button>
                )}
              </div>

              <div className="flex items-start gap-2 bg-[#eff4e4] p-3 rounded-[12px] text-[12px] text-[#2b2e29]">
                <FilledIcon name="visibility" size={16} className="text-[#466109] shrink-0 mt-0.5" />
                <span>
                  If approved by admins, your name and profile link will appear on the
                  Question of the Day!
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="ks-btn-primary w-full py-3.5 text-[14px]"
              >
                {submitting ? "Submitting..." : "Submit for review"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
