"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface MobilePageHeaderProps {
  title: string;
  showBack?: boolean;
  rightSlot?: React.ReactNode;
}

export function MobilePageHeader({
  title,
  showBack = false,
  rightSlot,
}: MobilePageHeaderProps) {
  const router = useRouter();

  return (
    <header className="sticky top-0 z-30 -mt-1 mb-2.5 flex h-13 items-center justify-between gap-2 border-b border-[rgba(19,21,18,0.09)] bg-white/95 px-3 backdrop-blur-md lg:hidden">
      <div className="flex min-w-0 items-center gap-2">
        {showBack && (
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Go back"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f7f9f2] text-[#131512] active:scale-95 cursor-pointer"
          >
            <FilledIcon name="arrow_back" size={19} />
          </button>
        )}
        <span className="truncate font-heading text-[17px] font-extrabold tracking-tight text-[#131512]">
          {title}
        </span>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </header>
  );
}
