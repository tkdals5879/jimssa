"use client";

import { useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";

export function PlanLayout({ title, board, panel, compact, children }: {
  title: string;
  board: ReactNode;
  panel: ReactNode;
  compact?: boolean;
  children?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const swipe = useRef<number | null>(null);
  return (
    <div className="flex h-full flex-col lg:flex-row-reverse">
      <h1 className="sr-only">{title} 일정</h1>
      <section aria-label="동선" className={cx("shrink-0 transition-[height] duration-200 lg:h-full lg:min-w-0 lg:flex-1", expanded || compact ? "h-[78px]" : "h-[256px]")}>
        {board}
      </section>
      <div className="relative z-10 -mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-4px_16px_rgb(0_0_0/0.08)] lg:mt-0 lg:w-[460px] lg:flex-none lg:rounded-none lg:border-r lg:border-line lg:shadow-none">
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? "지도 보기" : "일정 크게 보기"}
          onClick={() => setExpanded(!expanded)}
          onTouchStart={(event) => {
            swipe.current = event.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(event) => {
            const moved = (event.changedTouches[0]?.clientY ?? 0) - (swipe.current ?? 0);
            if (Math.abs(moved) < 24) return;
            event.preventDefault();
            setExpanded(moved < 0);
          }}
          className="flex h-5 w-full shrink-0 touch-none items-center justify-center lg:hidden"
        >
          <span className="h-1 w-10 rounded-full bg-edge" />
        </button>
        {panel}
      </div>
      {children}
    </div>
  );
}
