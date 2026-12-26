"use client";

import React, { useEffect, useRef, useState } from "react";
import { FilledIcon } from "./FilledIcon";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  compact?: boolean;
  upward?: boolean;
  disabled?: boolean;
  className?: string;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Select option",
  compact = false,
  upward = false,
  disabled = false,
  className = "",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(upward);
  const rootRef = useRef<HTMLDivElement>(null);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && !upward && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUpward(spaceBelow < 240 && spaceAbove > spaceBelow);
    } else if (!open) {
      setOpenUpward(upward);
    }
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div
      ref={rootRef}
      className={`relative w-full ${compact ? "" : "mb-4"} ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between text-left font-semibold transition-all duration-150 cursor-pointer border ${
          compact
            ? "min-h-[42px] px-3.5 py-2.5 text-[13px] rounded-[12px]"
            : "min-h-[48px] px-4 py-3 text-[15px] rounded-[14px]"
        } ${
          open
            ? "bg-white border-[#131512] shadow-[0_0_0_2px_rgba(197,235,82,0.5)]"
            : "bg-white border-[rgba(19,21,18,0.14)] hover:border-[rgba(19,21,18,0.3)]"
        } ${disabled ? "opacity-50 cursor-not-allowed" : "active:scale-[0.99]"}`}
      >
        <span
          className={`truncate pr-2 ${
            selected ? "text-[#131512]" : "text-[#555d4e] font-medium"
          }`}
        >
          {selected ? selected.label : placeholder}
        </span>
        <FilledIcon
          name="expand_circle_down"
          size={compact ? 18 : 20}
          className={`text-[#131512] shrink-0 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 z-[8000] max-h-[min(260px,40vh)] overflow-y-auto overscroll-contain bg-white border border-[rgba(19,21,18,0.15)] rounded-[14px] p-1.5 shadow-[0_18px_40px_rgba(19,21,18,0.14)] animate-slide-up ${
            openUpward ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]"
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={`${opt.value}-${opt.label}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={opt.disabled}
                onClick={() => {
                  if (opt.disabled) return;
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3.5 py-2.5 rounded-[10px] text-[14px] font-semibold transition-colors cursor-pointer ${
                  opt.disabled ? "opacity-45 pointer-events-none" : ""
                } ${
                  isSelected
                    ? "bg-[#c5eb52] text-[#131512] font-extrabold"
                    : "text-[#131512] hover:bg-[#eff4e4]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
