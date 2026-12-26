"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { useApp } from "@/components/providers/AppProvider";
import { clearAllCached } from "@/lib/swr-cache";
import { FilledIcon } from "@/components/ui/FilledIcon";

export default function SettingsPage() {
  const router = useRouter();
  const { user, refreshMe, showToast, showAlert, canInstallPwa, triggerPwaInstall } = useApp();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmWord, setConfirmWord] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleToggleDiscoverable = async () => {
    const res = await fetch("/api/profile/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_discoverable" }),
    });
    const data = await res.json();
    if (data.success) {
      await refreshMe();
      showToast(data.is_discoverable ? "Discovery turned ON" : "Discovery paused");
    } else {
      showAlert(data.error || "Complete your profile & face verification first.");
    }
  };

  const handleTestPush = async () => {
    const res = await fetch("/api/test-push", { method: "POST" });
    const data = await res.json();
    if (data.success) {
      showToast("Test notification triggered!");
    } else {
      showAlert(data.error || "Enable push notifications first on Home / browser prompt.");
    }
  };

  const handleLogout = async () => {
    clearAllCached();
    await fetch("/api/logout", { method: "POST" });
    await refreshMe();
    router.replace("/login");
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmWord.trim().toUpperCase() !== "DELETE") {
      showAlert('Type "DELETE" to confirm account deletion.');
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/settings/delete-account", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        clearAllCached();
        await refreshMe();
        router.replace("/login");
      } else {
        showAlert(data.error || "Could not delete account.");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[760px] pb-20 pt-0 sm:pt-1">
        <MobilePageHeader title="Settings" showBack />

        <div className="hidden lg:block mb-4">
          <h1 className="font-heading text-2xl font-extrabold text-[#131512] sm:text-3xl">
            Account Settings
          </h1>
          <p className="text-xs font-medium text-[#555d4e]">
            Privacy, notifications, blocked users &amp; account controls.
          </p>
        </div>

        <div className="space-y-4">
          {/* Discovery & Safety */}
          <div>
            <h2 className="mb-2 px-2.5 sm:px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
              Discovery &amp; Safety
            </h2>
            <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] bg-white sm:rounded-[20px] overflow-hidden">
              <button
                type="button"
                onClick={handleToggleDiscoverable}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#f7f9f2] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff4e4] text-[#466109]">
                    <FilledIcon
                      name={user?.profile?.is_discoverable ? "visibility" : "visibility_off"}
                      size={20}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#131512]">Match Discovery</p>
                    <p className="text-xs font-medium text-[#555d4e]">
                      {user?.profile?.is_discoverable
                        ? "Visible in campus match stack"
                        : "Hidden from match discovery"}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                    user?.profile?.is_discoverable
                      ? "bg-[#c5eb52] text-[#131512]"
                      : "bg-[#eff4e4] text-[#555d4e]"
                  }`}
                >
                  {user?.profile?.is_discoverable ? "ON" : "OFF"}
                </span>
              </button>

              <Link
                href="/blocked-users"
                className="flex items-center justify-between px-4 py-3.5 hover:bg-[#f7f9f2] no-underline"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff4e4] text-[#131512]">
                    <FilledIcon name="block" size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#131512]">Blocked Users</p>
                    <p className="text-xs font-medium text-[#555d4e]">
                      Review or unblock accounts
                    </p>
                  </div>
                </div>
                <FilledIcon name="chevron_right" size={18} className="text-[#555d4e]" />
              </Link>
            </div>
          </div>

          {/* App & Notifications */}
          <div>
            <h2 className="mb-2 px-2.5 sm:px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
              App &amp; Notifications
            </h2>
            <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] bg-white sm:rounded-[20px] overflow-hidden">
              <button
                type="button"
                onClick={handleTestPush}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#f7f9f2] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff4e4] text-[#466109]">
                    <FilledIcon name="notifications_active" size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#131512]">
                      Send Test Push Notification
                    </p>
                    <p className="text-xs font-medium text-[#555d4e]">
                      Verify FCM notifications on this device
                    </p>
                  </div>
                </div>
                <FilledIcon name="send" size={17} className="text-[#555d4e]" />
              </button>

              {canInstallPwa && (
                <button
                  type="button"
                  onClick={() => void triggerPwaInstall()}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-[#f7f9f2] cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e8f0d6] text-[#466109]">
                      <FilledIcon name="install_mobile" size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-[#131512]">Install KnotSpot App</p>
                      <p className="text-xs font-medium text-[#555d4e]">
                        Add to home screen for instant launch
                      </p>
                    </div>
                  </div>
                  <FilledIcon name="download" size={18} className="text-[#555d4e]" />
                </button>
              )}
            </div>
          </div>

          {/* Session & Danger Zone */}
          <div className="px-2.5 sm:px-0">
            <h2 className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
              Session &amp; Danger Zone
            </h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-[rgba(19,21,18,0.14)] bg-white py-3 text-xs font-extrabold text-[#131512] cursor-pointer hover:bg-[#eff4e4]"
              >
                <FilledIcon name="logout" size={17} />
                Sign Out
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#fef2f2] border border-[#fecaca] py-3 text-xs font-extrabold text-[#dc2626] hover:bg-[#fee2e2] cursor-pointer"
              >
                <FilledIcon name="delete_forever" size={17} />
                Delete Account
              </button>
            </div>
          </div>
        </div>
      </div>

      {deleteOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeleteOpen(false)}
        >
          <form
            onSubmit={handleDeleteAccount}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 shadow-2xl"
          >
            <h3 className="font-heading text-lg font-extrabold text-[#dc2626]">
              Delete Account Permanently?
            </h3>
            <p className="mt-1.5 text-xs font-medium text-[#555d4e]">
              This deletes your profile, matches, chats, and posts forever. Type{" "}
              <span className="font-extrabold text-[#131512]">DELETE</span> below to confirm.
            </p>
            <input
              value={confirmWord}
              onChange={(e) => setConfirmWord(e.target.value)}
              placeholder="Type DELETE"
              className="mt-4 h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-extrabold text-[#131512] outline-none"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting}
                className="flex-1 rounded-xl bg-[#dc2626] py-2.5 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
