"use client";

import { dayColor, MODE_COLORS, UNDECIDED } from "@/components/plan/colors";
import type { DayPlan, Hop } from "@/lib/timeline";

type Point = { key: string; mark: string; title: string; square: boolean; hop: Hop | null };

function pointsOf(day: DayPlan): Point[] {
  const points: Point[] = day.nodes.map((node) => ({ key: node.stop.id, mark: String(node.number), title: node.stop.title, square: false, hop: node.hop }));
  if (day.start) points.unshift({ key: "start", mark: day.start.kind === "airport" ? "공" : "숙", title: day.start.kind === "airport" ? "공항" : "숙소", square: true, hop: null });
  if (day.end && day.endHop) points.push({ key: "end", mark: day.end.kind === "airport" ? "공" : "숙", title: day.end.kind === "airport" ? "공항" : "숙소", square: true, hop: day.endHop });
  return points;
}

function Line({ day, color }: { day: DayPlan; color?: string }) {
  return (
    <ol className="flex w-max items-start px-4 lg:w-auto lg:flex-wrap lg:gap-y-6">
      {pointsOf(day).map((point, index) => {
        const mode = point.hop?.leg?.mode;
        const line = color ?? (mode ? MODE_COLORS[mode] : UNDECIDED);
        const dashed = !mode || mode === "walk";
        return (
          <li key={point.key} className="flex items-start">
            {index > 0 && <span aria-hidden="true" className="mt-[13px] w-10 border-t-[3px] lg:w-14" style={{ borderColor: line, borderStyle: dashed ? "dashed" : "solid" }} />}
            <span className="flex w-16 flex-col items-center gap-1 text-center text-[11px] leading-tight text-body lg:w-20 lg:text-xs">
              <span
                className={point.square
                  ? "flex h-[26px] w-[26px] items-center justify-center rounded-md border-2 border-ink bg-white text-xs font-bold text-ink"
                  : "flex h-[26px] w-[26px] items-center justify-center rounded-full border-2 border-white bg-coral text-xs font-bold text-ink shadow-sm"}
                style={!point.square && color ? { background: color, color: "#fff" } : undefined}
              >
                {point.mark}
              </span>
              <span className="line-clamp-2">{point.title}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function RouteBoard({ days, single }: { days: DayPlan[]; single: boolean }) {
  return (
    <div className="flex h-full flex-col overflow-auto bg-[#ECEDE7] pb-8 pt-20 lg:p-10">
      <div className="my-auto flex flex-col gap-5 lg:mx-auto lg:max-w-[880px] lg:gap-8">
        {days.filter((day) => !day.flightOnly || day.nodes.length).map((day) => (
          <div key={day.index}>
            {!single && <p className="mb-2 px-4 text-xs font-bold" style={{ color: dayColor(day.index) }}>{day.index}일차 {day.label}</p>}
            <Line day={day} color={single ? undefined : dayColor(day.index)} />
          </div>
        ))}
        <p className="hidden px-4 text-xs text-muted lg:block">구글 지도가 연결되지 않아 가는 순서만 보여줘요. 시간 계산과 일정 저장은 그대로 돼요.</p>
      </div>
    </div>
  );
}
