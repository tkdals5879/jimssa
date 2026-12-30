"use client";

import { dayColor, MODE_COLORS, UNDECIDED } from "@/components/plan/colors";
import type { DayPlan, Hop } from "@/lib/timeline";

export type MapProblem = "off" | "limit" | "key" | "load";

const PROBLEMS: Record<MapProblem, string> = {
  off: "구글 지도 키가 설정되지 않아",
  limit: "오늘 쓸 수 있는 지도 무료 횟수를 다 써서",
  key: "구글이 지도 키를 받아 주지 않아",
  load: "구글 지도를 불러오지 못해",
};

const HINTS: Partial<Record<MapProblem, string>> = process.env.NODE_ENV === "development" ? {
  off: ".env.local의 GOOGLE_MAPS_BROWSER_KEY와 SUPABASE_SECRET_KEY가 비어 있지 않은지, 같은 이름이 두 번 있지 않은지 확인해 주세요.",
  key: ".env.local의 GOOGLE_MAPS_BROWSER_KEY 값을 확인해 주세요. 자세한 이유는 브라우저 콘솔에 나와요.",
  load: "이유는 브라우저 콘솔과 터미널에 나와요.",
} : {};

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

export function RouteBoard({ days, single, problem = "off" }: { days: DayPlan[]; single: boolean; problem?: MapProblem }) {
  return (
    <div className="flex h-full flex-col overflow-auto bg-[#ECEDE7] pb-8 pt-20 lg:p-10">
      <div className="my-auto flex flex-col gap-5 lg:mx-auto lg:max-w-[880px] lg:gap-8">
        {days.filter((day) => !day.flightOnly || day.nodes.length).map((day) => (
          <div key={day.index}>
            {!single && <p className="mb-2 px-4 text-xs font-bold" style={{ color: dayColor(day.index) }}>{day.index}일차 {day.label}</p>}
            <Line day={day} color={single ? undefined : dayColor(day.index)} />
          </div>
        ))}
        <p className="hidden px-4 text-xs text-muted lg:block">{PROBLEMS[problem]} 가는 순서만 보여줘요. 시간 계산과 일정 저장은 그대로 돼요.</p>
        {HINTS[problem] && <p className="px-4 text-xs text-muted">{HINTS[problem]}</p>}
      </div>
    </div>
  );
}
