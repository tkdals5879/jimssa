import { z } from "zod";
import { clock } from "@/lib/dates";

export const Hours = z.object({
  always: z.boolean(),
  periods: z
    .array(z.object({ d: z.number().int().min(0).max(6), o: z.number().int().min(0).max(1439), c: z.number().int().min(1).max(2880) }))
    .max(60),
});

export type Hours = z.infer<typeof Hours>;

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function spans(hours: Hours, weekday: number) {
  const of = (day: number, shift: number) =>
    hours.periods.filter((period) => period.d === (day + 7) % 7).map((period) => ({ o: period.o + shift, c: period.c + shift }));
  const today = of(weekday, 0);
  const before = of(weekday - 1, -1440).filter((span) => span.c > 0);
  const after = of(weekday + 1, 1440);
  const merged: { o: number; c: number }[] = [];
  for (const span of [...before, ...today, ...after].sort((a, b) => a.o - b.o)) {
    const last = merged.at(-1);
    if (last && span.o <= last.c) last.c = Math.max(last.c, span.c);
    else merged.push({ ...span });
  }
  return { today, merged };
}

export function hoursWarning(hours: Hours, weekday: number, arrive: number | null, depart: number | null): string | null {
  if (hours.always) return null;
  const { today, merged } = spans(hours, weekday);
  const closed = `이 요일(${WEEKDAYS[weekday]}) 휴무`;
  if (arrive === null) return today.length ? null : closed;
  const current = merged.find((span) => span.o <= arrive && arrive < span.c);
  if (current) return depart !== null && depart > current.c ? `머무는 중 영업 종료 (${clock(current.c)} 마감)` : null;
  if (!today.length) return closed;
  const upcoming = today.map((span) => span.o).filter((open) => open > arrive).sort((a, b) => a - b)[0];
  if (upcoming !== undefined) return `도착 시 영업 전 (${clock(upcoming)} 오픈)`;
  return `도착 시 영업 종료 (${clock(Math.max(...today.map((span) => span.c)))} 마감)`;
}

export function hoursLabel(hours: Hours, weekday: number): string {
  if (hours.always) return "24시간";
  const today = hours.periods.filter((period) => period.d === weekday).sort((a, b) => a.o - b.o);
  return today.length ? today.map((period) => `${clock(period.o)}–${clock(period.c)}`).join(", ") : "휴무";
}
