"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface GoogleSignInButtonProps {
  label?: string;
  authenticatedLabel?: string;
  className?: string;
  variant?: "lime" | "dark" | "white";
  nextUrl?: string;
}

export function GoogleSignInButton({
  label = "Continue with Google",
  authenticatedLabel = "Open KnotSpot App",
  className = "",
  variant = "lime",
  nextUrl,
}: GoogleSignInButtonProps) {
  const router = useRouter();
  const { authenticated, basicComplete, config, refreshMe, showAlert } = useApp();
  const [signingIn, setSigningIn] = useState(false);

  const handleClick = async () => {
    if (authenticated) {
      router.push(nextUrl || (basicComplete ? "/" : "/complete-profile"));
      return;
    }
    if (!config?.firebase?.apiKey) {
      router.push("/login");
      return;
    }
    setSigningIn(true);
    try {
      const { initializeApp, getApps } = await import("firebase/app");
      const { getAuth, GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
      const app = getApps().length > 0 ? getApps()[0] : initializeApp(config.firebase);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();

      const res = await fetch("/api/verify-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (data.success) {
        await refreshMe();
        router.push(nextUrl || (data.profile_complete ? "/" : "/complete-profile"));
      } else {
        showAlert(data.error || "Login failed.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Login failed.";
      if (msg.includes("Cross-Origin") || msg.includes("popup")) {
        showAlert(
          "Login popup was blocked by browser security. If you are using Brave, disable Shields for this site or try Chrome/Safari.",
          "Popup Blocked"
        );
      } else {
        showAlert(msg, "Sign-In Error");
      }
    } finally {
      setSigningIn(false);
    }
  };

  const baseStyle =
    variant === "dark"
      ? "bg-[#131512] text-[#c5eb52] hover:bg-[#232721] border border-[#131512]"
      : variant === "white"
      ? "bg-white text-[#131512] hover:bg-[#eff4e4] border border-[rgba(19,21,18,0.14)]"
      : "ks-btn-primary";

  return (
    <button
      type="button"
      disabled={signingIn}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2.5 rounded-full font-extrabold cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60 ${baseStyle} ${className}`}
    >
      {authenticated ? (
        <>
          <FilledIcon name="bolt" size={18} />
          <span>{authenticatedLabel}</span>
        </>
      ) : (
        <>
          <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0 shadow-xs">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.2 8.9 5 12 5z"
              />
              <path
                fill="#4285F4"
                d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
              />
              <path
                fill="#FBBC05"
                d="M5.3 14.7c-.2-.8-.4-1.7-.4-2.7s.2-1.9.4-2.7L1.6 6.4C.6 8.3 0 10.1 0 12s.6 3.7 1.6 5.6l3.7-2.9z"
              />
              <path
                fill="#34A853"
                d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.9C3.5 20.4 7.4 23 12 23z"
              />
            </svg>
          </span>
          <span>{signingIn ? "Signing in..." : label}</span>
        </>
      )}
    </button>
  );
}
