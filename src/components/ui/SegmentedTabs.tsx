"use client";

import React from "react";
import { FilledIcon } from "@/components/ui/FilledIcon";

export interface SegmentedTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: string;
  badge?: number;
  hideLabelOnMobile?: boolean;
}

interface SegmentedTabsProps<T extends string = string> {
  items: ReadonlyArray<SegmentedTabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
  rounded?: "full" | "2xl";
}

export function SegmentedTabs<T extends string>({
  items,
  activeId,
  onChange,
  className = "",
  rounded = "full",
}: SegmentedTabsProps<T>) {
  const count = Math.max(1, items.length);
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeId)
  );
  const radiusClass = rounded === "full" ? "rounded-full" : "rounded-2xl";
  const pillRadiusClass = rounded === "full" ? "rounded-full" : "rounded-xl";

  return (
    <div
      role="tablist"
      className={`ks-segmented relative grid p-1 bg-[#eff4e4] border border-[rgba(19,21,18,0.1)] ${radiusClass} ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className={`pointer-events-none absolute top-1 bottom-1 left-1 ${pillRadiusClass}`}
        style={{
          width: `calc((100% - 8px) / ${count})`,
          transform: `translateX(${activeIndex * 100}%)`,
          backgroundColor: "#c5eb52",
          border: "1px solid rgba(19, 21, 18, 0.1)",
          transition: "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />

      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`relative z-10 flex items-center justify-center gap-1.5 py-2.5 px-3 text-[13px] font-extrabold cursor-pointer select-none transition-colors duration-200 ${pillRadiusClass} ${
              isActive ? "text-[#131512]" : "text-[#555d4e] hover:text-[#131512]"
            }`}
          >
            {item.icon && <FilledIcon name={item.icon} size={17} />}
            <span className={item.hideLabelOnMobile ? "hidden sm:inline" : ""}>
              {item.label}
            </span>
            {typeof item.badge === "number" && item.badge > 0 && (
              <span
                className={`px-1.5 py-0.5 min-w-[18px] text-center rounded-full text-[10px] font-extrabold transition-colors duration-200 ${
                  isActive ? "bg-[#131512] text-[#c5eb52]" : "bg-[#d9383a] text-white"
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
