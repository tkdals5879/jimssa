"use client";

import type { ButtonHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

export function Chip({ selected, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        "h-[34px] shrink-0 whitespace-nowrap rounded-full border px-3 text-[13px]",
        selected ? "border-forest bg-forest font-bold text-white" : "border-edge bg-white text-body hover:bg-hair",
        className,
      )}
      {...rest}
    />
  );
}
