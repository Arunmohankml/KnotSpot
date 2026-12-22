"use client";

import React from "react";

interface FilledIconProps {
  name: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Renders a solid filled Material Symbols Rounded icon (FILL=1)
 * with zero stroke-outline look.
 */
export function FilledIcon({
  name,
  size = 22,
  className = "",
  style,
}: FilledIconProps) {
  return (
    <span
      className={`material-symbols-rounded ${className}`}
      aria-hidden="true"
      style={{
        fontSize: `${size}px`,
        width: `${size}px`,
        height: `${size}px`,
        fontVariationSettings: "'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24",
        ...style,
      }}
    >
      {name}
    </span>
  );
}
