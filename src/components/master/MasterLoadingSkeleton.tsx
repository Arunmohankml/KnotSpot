"use client";

import React from "react";

export function MasterLoadingSkeleton({
  label = "Loading data...",
  variant = "cards",
}: {
  label?: string;
  variant?: "cards" | "rows" | "dashboard";
}) {
  return (
    <div className="space-y-4 px-2.5 sm:px-0">
      <div className="inline-flex items-center gap-2.5 rounded-full border border-[rgba(19,21,18,0.1)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512]">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#c5eb52] border-t-[#131512]" />
        <span>{label}</span>
      </div>

      {variant === "dashboard" ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-24 animate-pulse rounded-2xl border border-[rgba(19,21,18,0.08)] bg-white p-4"
              >
                <div className="h-5 w-5 rounded-md bg-[#eff4e4]" />
                <div className="mt-3 h-5 w-12 rounded-md bg-[#eff4e4]" />
                <div className="mt-1.5 h-3 w-20 rounded-md bg-[#f7f9f2]" />
              </div>
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-[22px] border border-[rgba(19,21,18,0.08)] bg-white p-5">
            <div className="h-5 w-44 rounded-md bg-[#eff4e4]" />
            <div className="mt-4 space-y-3">
              <div className="h-14 rounded-xl bg-[#f7f9f2]" />
              <div className="h-14 rounded-xl bg-[#f7f9f2]" />
              <div className="h-14 rounded-xl bg-[#f7f9f2]" />
            </div>
          </div>
        </>
      ) : variant === "rows" ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[rgba(19,21,18,0.08)] bg-white p-4 animate-pulse"
            >
              <div className="flex items-center gap-3 flex-1">
                <div className="h-10 w-10 shrink-0 rounded-full bg-[#eff4e4]" />
                <div className="space-y-2 flex-1 max-w-xs">
                  <div className="h-3.5 w-3/4 rounded-md bg-[#eff4e4]" />
                  <div className="h-3 w-1/2 rounded-md bg-[#f7f9f2]" />
                </div>
              </div>
              <div className="h-8 w-20 rounded-xl bg-[#eff4e4]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="rounded-[22px] border border-[rgba(19,21,18,0.08)] bg-white p-4 animate-pulse"
            >
              <div className="h-36 w-full rounded-xl bg-[#eff4e4]" />
              <div className="mt-3 h-4 w-2/3 rounded-md bg-[#eff4e4]" />
              <div className="mt-2 h-3 w-1/2 rounded-md bg-[#f7f9f2]" />
              <div className="mt-4 flex gap-2">
                <div className="h-9 flex-1 rounded-xl bg-[#eff4e4]" />
                <div className="h-9 flex-1 rounded-xl bg-[#f7f9f2]" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
