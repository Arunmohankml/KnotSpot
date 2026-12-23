"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface AdminUserDetail {
  id: number;
  email: string;
  date_joined: string;
  last_login: string | null;
  profile: {
    display_name: string;
    name: string;
    age: number | null;
    gender: string;
    campus: string;
    campus_display: string;
    course: string;
    clg_year: number | null;
    living_place: string;
    native_place: string;
    bio: string;
    mother_tongues: string;
    languages: string;
    interest_tags: string;
    looking_for: string;
    pref_gender: string;
    verification_status: string;
    verification_image: string | null;
    is_face_verified: boolean;
    is_banned: boolean;
    is_discoverable: boolean;
    profile_pic_url: string;
  };
  gallery: Array<{ id: number; url: string }>;
  match_requests: Array<{
    id: number;
    direction: string;
    status: string;
    partner_id: number;
    partner_name: string;
    created_at: string;
  }>;
  confessions: Array<{
    id: number;
    content: string;
    likes_count: number;
    moderation_status: string;
  }>;
  quiz_answers: Array<{ question: string; option: string }>;
  conversations: Array<{
    partner_id: number;
    partner_name: string;
    latest_text: string;
    latest_time: string;
  }>;
}

export default function MasterUserDetailPage() {
  const params = useParams<{ userId: string }>();
  const router = useRouter();
  const { showToast, showAlert, showConfirm } = useApp();

  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [isFullAdmin, setIsFullAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "activity" | "media" | "edit" | "chats">("overview");

  // Chat inspector
  const [activePartner, setActivePartner] = useState<number | null>(null);
  const [chatMsgs, setChatMsgs] = useState<
    Array<{ id: number; text: string; image: string | null; is_target_sender: boolean; timestamp: string }>
  >([]);

  // Inline Editor fields
  const [edName, setEdName] = useState("");
  const [edBio, setEdBio] = useState("");
  const [edCampus, setEdCampus] = useState("");
  const [edCourse, setEdCourse] = useState("");
  const [edMotherTongues, setEdMotherTongues] = useState("");
  const [edVerifyStatus, setEdVerifyStatus] = useState("pending");

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/master/user/${params.userId}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.user) {
        setDetail(data.user);
        setIsFullAdmin(Boolean(data.is_full_admin));
        setEdName(data.user.profile.name || "");
        setEdBio(data.user.profile.bio || "");
        setEdCampus(data.user.profile.campus || "");
        setEdCourse(data.user.profile.course || "");
        setEdMotherTongues(data.user.profile.mother_tongues || "");
        setEdVerifyStatus(data.user.profile.verification_status || "pending");
      }
    } finally {
      setLoading(false);
    }
  }, [params.userId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const loadPartnerChat = async (partnerId: number) => {
    setActivePartner(partnerId);
    const res = await fetch(`/api/master/user/${params.userId}?partner_id=${partnerId}`);
    const data = await res.json();
    if (data.success) setChatMsgs(data.messages || []);
  };

  const handleSaveAdminEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/master/user/${params.userId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_profile",
        name: edName,
        bio: edBio,
        campus: edCampus,
        course: edCourse,
        mother_tongues: edMotherTongues,
        verification_status: edVerifyStatus,
      }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("User profile updated by admin.");
      void loadDetail();
    } else {
      showAlert(data.error || "Failed to save");
    }
  };

  const handleAdminAction = async (action: string, confirmText?: string) => {
    if (confirmText) {
      const ok = await showConfirm(confirmText, "Admin Action", "Confirm");
      if (!ok) return;
    }
    const res = await fetch("/api/master/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, user_id: Number(params.userId) }),
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || "Done.");
      if (action === "delete_user") router.push("/master/allusers");
      else void loadDetail();
    } else {
      showAlert(data.error || "Action failed");
    }
  };

  const handleStartAdminChat = async () => {
    const res = await fetch(`/api/master/user/${params.userId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start_admin_chat" }),
    });
    const data = await res.json();
    if (data.success && data.chat_url) {
      router.push(data.chat_url);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1220px] pb-16 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <Link
            href="/master/allusers"
            className="inline-flex items-center gap-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] no-underline"
          >
            <FilledIcon name="arrow_back" size={16} />
            Users Directory
          </Link>
        </div>
        <MasterNav />

        {loading || !detail ? (
          <MasterLoadingSkeleton label="Loading user dossier..." variant="dashboard" />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={detail.profile.profile_pic_url}
                  alt={detail.profile.display_name}
                  className="h-16 w-16 rounded-full border-2 border-[#c5eb52] object-cover"
                />
                <div>
                  <h1 className="font-heading text-xl font-extrabold text-[#131512]">
                    {detail.profile.display_name} (#{detail.id})
                  </h1>
                  <p className="text-xs font-semibold text-[#555d4e]">
                    {detail.email} • {detail.profile.campus_display}
                  </p>
                </div>
              </div>

              {isFullAdmin && (
                <div className="px-2.5 sm:px-0 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleStartAdminChat}
                    className="ks-btn-primary px-3.5 py-2 text-xs font-extrabold"
                  >
                    Message User
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAdminAction(
                        detail.profile.is_banned ? "unban_user" : "ban_user",
                        detail.profile.is_banned ? "Unban user?" : "Ban this user?"
                      )
                    }
                    className="rounded-xl bg-[#131512] px-3.5 py-2 text-xs font-extrabold text-[#e8f0d6] cursor-pointer"
                  >
                    {detail.profile.is_banned ? "Unban" : "Ban User"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAdminAction(
                        "delete_user",
                        "Permanently delete this user and all their data?"
                      )
                    }
                    className="rounded-xl bg-[#dc2626] px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Delete Account
                  </button>
                </div>
              )}
            </div>

            <div className="px-2.5 sm:px-0 flex flex-wrap gap-2">
              {(
                [
                  { id: "overview", l: "Overview" },
                  { id: "activity", l: "Activity & Quiz" },
                  { id: "media", l: "Photos & Verify" },
                  ...(isFullAdmin
                    ? ([
                        { id: "edit", l: "Admin Editor" },
                        { id: "chats", l: "Chat Inspector" },
                      ] as const)
                    : []),
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer ${
                    tab === t.id
                      ? "bg-[#c5eb52] text-[#131512]"
                      : "border border-[rgba(19,21,18,0.14)] bg-white text-[#131512]"
                  }`}
                >
                  {t.l}
                </button>
              ))}
            </div>

            {tab === "overview" && (
              <div className="grid grid-cols-1 gap-4 border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-extrabold text-[#555d4e]">Bio</p>
                  <p className="mt-1 text-sm text-[#131512]">{detail.profile.bio || "—"}</p>
                  <p className="mt-3 text-xs font-extrabold text-[#555d4e]">Interests</p>
                  <p className="mt-1 text-sm text-[#131512]">{detail.profile.interest_tags || "—"}</p>
                </div>
                <div className="space-y-1.5 text-xs text-[#131512]">
                  <p>
                    <strong>Gender:</strong> {detail.profile.gender || "—"} |{" "}
                    <strong>Age:</strong> {detail.profile.age || "—"}
                  </p>
                  <p>
                    <strong>Course:</strong> {detail.profile.course || "—"} (Year{" "}
                    {detail.profile.clg_year || "—"})
                  </p>
                  <p>
                    <strong>Native:</strong> {detail.profile.native_place || "—"} |{" "}
                    <strong>Living:</strong> {detail.profile.living_place || "—"}
                  </p>
                  <p>
                    <strong>Mother Tongue:</strong> {detail.profile.mother_tongues || "—"}
                  </p>
                  <p>
                    <strong>Discoverable:</strong>{" "}
                    {detail.profile.is_discoverable ? "Yes" : "No"} |{" "}
                    <strong>Face Verified:</strong>{" "}
                    {detail.profile.is_face_verified ? "Yes" : "No"}
                  </p>
                </div>
              </div>
            )}

            {tab === "activity" && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                  <h3 className="mb-3 font-heading text-sm font-extrabold text-[#131512]">
                    Quiz Answers ({detail.quiz_answers.length})
                  </h3>
                  <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                    {detail.quiz_answers.map((qa, i) => (
                      <div key={i} className="rounded-xl bg-[#f7f9f2] p-2.5">
                        <p className="font-bold text-[#131512]">{qa.question}</p>
                        <p className="font-bold text-[#466109]">{qa.option}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                  <h3 className="mb-3 font-heading text-sm font-extrabold text-[#131512]">
                    Confessions ({detail.confessions.length})
                  </h3>
                  <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                    {detail.confessions.map((c) => (
                      <div key={c.id} className="rounded-xl bg-[#f7f9f2] p-2.5">
                        <p className="text-[#131512]">{c.content}</p>
                        <p className="mt-1 text-[10px] font-bold text-[#555d4e]">
                          {c.moderation_status} • {c.likes_count} likes
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "media" && (
              <div className="grid grid-cols-2 gap-3 border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5 sm:grid-cols-4">
                {detail.profile.verification_image && (
                  <div>
                    <p className="mb-1 text-xs font-extrabold text-[#131512]">Verification Selfie</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={detail.profile.verification_image}
                      alt="Verify selfie"
                      className="aspect-[3/4] w-full rounded-2xl object-cover"
                    />
                  </div>
                )}
                {detail.gallery.map((g) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={g.id}
                    src={g.url}
                    alt="Gallery"
                    className="aspect-[3/4] w-full rounded-2xl object-cover"
                  />
                ))}
              </div>
            )}

            {tab === "edit" && isFullAdmin && (
              <form
                onSubmit={handleSaveAdminEdit}
                className="space-y-3 border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-6"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    value={edName}
                    onChange={(e) => setEdName(e.target.value)}
                    placeholder="Name"
                    className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
                  />
                  <input
                    value={edCampus}
                    onChange={(e) => setEdCampus(e.target.value)}
                    placeholder="Campus"
                    className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
                  />
                  <input
                    value={edCourse}
                    onChange={(e) => setEdCourse(e.target.value)}
                    placeholder="Course"
                    className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
                  />
                  <input
                    value={edMotherTongues}
                    onChange={(e) => setEdMotherTongues(e.target.value)}
                    placeholder="Mother Tongues"
                    className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
                  />
                </div>
                <select
                  value={edVerifyStatus}
                  onChange={(e) => setEdVerifyStatus(e.target.value)}
                  className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm font-bold text-[#131512]"
                >
                  <option value="pending">pending</option>
                  <option value="manual_review">manual_review</option>
                  <option value="verified">verified</option>
                  <option value="rejected">rejected</option>
                </select>
                <textarea
                  rows={3}
                  value={edBio}
                  onChange={(e) => setEdBio(e.target.value)}
                  placeholder="Bio"
                  className="w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-sm text-[#131512]"
                />
                <button
                  type="submit"
                  className="ks-btn-primary px-6 py-2.5 text-xs font-extrabold"
                >
                  Save Profile Changes
                </button>
              </form>
            )}

            {tab === "chats" && isFullAdmin && (
              <div className="grid grid-cols-1 gap-4 border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5 md:grid-cols-[260px_minmax(0,1fr)]">
                <div className="space-y-1.5 md:border-r md:border-[rgba(19,21,18,0.1)] md:pr-3">
                  {detail.conversations.map((c) => (
                    <button
                      key={c.partner_id}
                      type="button"
                      onClick={() => loadPartnerChat(c.partner_id)}
                      className={`w-full rounded-xl p-2.5 text-left text-xs cursor-pointer ${
                        activePartner === c.partner_id
                          ? "bg-[#c5eb52] text-[#131512]"
                          : "bg-[#f7f9f2] text-[#131512]"
                      }`}
                    >
                      <p className="font-extrabold">{c.partner_name}</p>
                      <p className="truncate opacity-80">{c.latest_text}</p>
                    </button>
                  ))}
                </div>
                <div className="max-h-96 space-y-2 overflow-y-auto">
                  {chatMsgs.length === 0 ? (
                    <p className="text-xs text-[#555d4e]">Select a conversation thread.</p>
                  ) : (
                    chatMsgs.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl p-2.5 text-xs ${
                          m.is_target_sender
                            ? "bg-[#e8f0d6] text-right text-[#131512]"
                            : "bg-[#f7f9f2] text-[#131512]"
                        }`}
                      >
                        <p className="font-semibold">{m.text || "[Media]"}</p>
                        <p className="text-[10px] text-[#555d4e]">
                          {new Date(m.timestamp).toLocaleString("en-IN")}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
