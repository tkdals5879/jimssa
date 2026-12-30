"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/lib/cx";
import { duration } from "@/lib/dates";
import { money } from "@/lib/money";
import type { RouteOption } from "@/lib/routes";

const PAGE = 3;

export function sameRoute(a: Pick<RouteOption, "duration_min" | "steps">, b: Pick<RouteOption, "duration_min" | "steps">) {
  const lines = (route: Pick<RouteOption, "steps">) => (route.steps ?? []).map((step) => `${step.line ?? ""}${step.from ?? ""}${step.to ?? ""}`).join(">");
  return a.duration_min === b.duration_min && lines(a) === lines(b);
}

export function RouteCards({ options, isChosen, disabled, onChoose }: {
  options: RouteOption[];
  isChosen: (option: RouteOption) => boolean;
  disabled: boolean;
  onChoose: (option: RouteOption) => void;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(options.length / PAGE);
  const shown = options.slice(page * PAGE, page * PAGE + PAGE);
  const fastest = options[0]?.duration_min;
  const arrow = "flex w-6 shrink-0 items-center justify-center rounded-md bg-hair disabled:bg-transparent disabled:text-faint";
  return (
    <div>
      <p className="mb-1.5 text-xs text-muted">
        경로 {options.length}개 중 선택{pages > 1 && ` · ${page * PAGE + 1}–${page * PAGE + shown.length}번째`}
      </p>
      <div className="flex gap-1">
        {pages > 1 && <button type="button" aria-label="앞 경로 보기" className={arrow} disabled={page === 0} onClick={() => setPage(page - 1)}><Icon name="back" size={12} /></button>}
        <ul className="grid min-w-0 flex-1 grid-cols-3 gap-1.5">
          {shown.map((option, index) => {
            const chosen = isChosen(option);
            return (
              <li key={page * PAGE + index}>
                <button
                  type="button"
                  aria-pressed={chosen}
                  disabled={disabled}
                  onClick={() => onChoose(option)}
                  className={cx("flex h-full w-full flex-col rounded-lg border px-2 py-1.5 text-left text-xs", chosen ? "border-transit bg-[#EEF3FC]" : "border-line bg-white hover:bg-hair")}
                >
                  <span className="flex flex-wrap items-center gap-1 text-[15px] font-bold">
                    {duration(option.duration_min)}
                    {option.duration_min === fastest && <span className="rounded-full bg-transit px-1.5 py-0.5 text-[10px] leading-none text-white">가장 빠름</span>}
                  </span>
                  <span className="mt-0.5 text-muted">환승 {option.transfers ?? 0}회</span>
                  <b className="mt-auto pt-0.5">{option.fare_amount && option.fare_currency ? money(option.fare_amount, option.fare_currency) : "요금 정보 없음"}</b>
                </button>
              </li>
            );
          })}
        </ul>
        {pages > 1 && <button type="button" aria-label="다음 경로 보기" className={arrow} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}><Icon name="next" size={12} /></button>}
      </div>
    </div>
  );
}
