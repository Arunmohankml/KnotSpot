"use client";

import React from "react";
import { useApp } from "@/components/providers/AppProvider";

interface AppShellProps {
  children: React.ReactNode;
  forceHideNav?: boolean;
  fullWidth?: boolean;
  requireAuth?: boolean;
}

export function AppShell({
  children,
  fullWidth = false,
  requireAuth = false,
}: AppShellProps) {
  const { authenticated, loading } = useApp();

  if (requireAuth && !loading && !authenticated) {
    if (typeof window !== "undefined") {
      window.location.replace("/login");
    }
    return (
      <main className="app-shell-container min-h-[60vh] flex items-center justify-center p-6">
        <div className="w-8 h-8 rounded-full border-3 border-[#e8f0d6] border-t-[#131512] animate-spin" />
      </main>
    );
  }

  return fullWidth ? (
    <main className="min-h-screen ks-page-enter">{children}</main>
  ) : (
    <main className="app-shell-container ks-page-enter">{children}</main>
  );
}
