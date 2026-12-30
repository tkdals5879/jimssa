"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/lib/cx";
import type { DayPlan } from "@/lib/timeline";
import { dayColor } from "@/components/plan/colors";

export type DayChoice = number | "all";

export function DayTabs({ days, selected, onSelect }: { days: DayPlan[]; selected: DayChoice; onSelect: (day: DayChoice) => void }) {
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = strip.current;
    const tab = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!box || !tab) return;
    const left = tab.offsetLeft - box.offsetLeft;
    if (left < box.scrollLeft || left + tab.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = left - tab.offsetWidth;
  }, [selected]);

  const order: DayChoice[] = [...days.map((day) => day.index), "all"];
  const move = (step: number) => {
    const next = order[(order.indexOf(selected) + step + order.length) % order.length];
    if (next === undefined) return;
    onSelect(next);
    requestAnimationFrame(() => document.getElementById(`day-tab-${next}`)?.focus());
  };
  const page = (direction: number) => strip.current?.scrollBy({ left: direction * strip.current.clientWidth, behavior: "smooth" });
  const arrow = "flex w-8 shrink-0 items-center justify-center text-forest hover:bg-hair";

  return (
    <div
      role="tablist"
      aria-label="일차 고르기"
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") move(1);
        else if (event.key === "ArrowLeft") move(-1);
      }}
      className="flex h-[52px] shrink-0 items-stretch border-b border-line bg-white px-1"
    >
      <button type="button" tabIndex={-1} aria-label="앞 날짜 보기" className={arrow} onClick={() => page(-1)}><Icon name="back" size={14} /></button>
      <div ref={strip} role="presentation" className="flex min-w-0 flex-1 snap-x overflow-x-auto [scrollbar-width:none]">
        {days.map((day) => {
          const active = day.index === selected;
          return (
            <button
              key={day.index}
              id={`day-tab-${day.index}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="day-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => onSelect(day.index)}
              className={cx("w-1/3 shrink-0 snap-start border-b-[3px] pt-1 text-center lg:w-1/4", active ? "border-coral" : "border-transparent hover:bg-hair")}
            >
              <span className={cx("block text-sm", active && "font-bold")}>
                {day.index}일차 <span className={cx("text-[11px] font-bold", active ? "text-[#C2563F]" : "text-muted")}>{day.nodes.length}</span>
              </span>
              <span className="block text-[11px] text-muted">
                <span aria-hidden="true" className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: dayColor(day.index) }} />
                {day.label}
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" tabIndex={-1} aria-label="뒤 날짜 보기" className={arrow} onClick={() => page(1)}><Icon name="next" size={14} /></button>
      <button
        id="day-tab-all"
        type="button"
        role="tab"
        aria-selected={selected === "all"}
        aria-controls="day-panel"
        tabIndex={selected === "all" ? 0 : -1}
        onClick={() => onSelect("all")}
        className={cx("my-2 ml-1 mr-1 shrink-0 rounded-lg px-3 text-xs font-bold", selected === "all" ? "bg-sun" : "bg-note-strong hover:bg-sun")}
      >
        전체
      </button>
    </div>
  );
}
