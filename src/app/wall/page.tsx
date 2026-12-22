"use client";

import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";

export default function WallDisabledPage() {
  return (
    <AppShell>
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-2 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#e8f0d6] text-[#131512]">
          <FilledIcon name="block" size={32} />
        </div>
        <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
          Wall Feature Unavailable
        </h1>
        <p className="mt-2 text-sm font-medium text-[#555d4e]">
          The Wall page is currently disabled. Explore Knots, Confessions, or Events across your
          campus instead!
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-extrabold no-underline"
          >
            <FilledIcon name="home" size={17} />
            Go Home
          </Link>
          <Link
            href="/knots"
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-5 py-2.5 text-xs font-extrabold text-[#131512] no-underline"
          >
            <FilledIcon name="hub" size={17} />
            Browse Knots
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
