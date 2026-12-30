const DAY_MS = 86_400_000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function toMs(date: string) {
  return Date.parse(`${date}T00:00:00Z`);
}

export function isDate(value: string): boolean {
  return DATE.test(value) && !Number.isNaN(toMs(value)) && new Date(toMs(value)).toISOString().slice(0, 10) === value;
}

export function isTime(value: string): boolean {
  return TIME.test(value);
}

export function addDays(date: string, days: number): string {
  return new Date(toMs(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

export function eachDate(from: string, to: string): string[] {
  const count = diffDays(from, to);
  return count < 0 ? [] : Array.from({ length: count + 1 }, (_, index) => addDays(from, index));
}

export function weekdayIndex(date: string): number {
  return new Date(toMs(date)).getUTCDay();
}

export function weekday(date: string): string {
  return WEEKDAYS[weekdayIndex(date)] ?? "";
}

export function shortDate(date: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}

export function dateLabel(date: string): string {
  return `${shortDate(date)} (${weekday(date)})`;
}

export function rangeLabel(from: string, to: string, today?: string): string {
  const year = today && from.slice(0, 4) !== today.slice(0, 4) ? `${from.slice(0, 4)} ` : "";
  return from === to ? `${year}${dateLabel(from)}` : `${year}${dateLabel(from)} – ${dateLabel(to)}`;
}

export function splitLocal(value: string): { date: string; time: string; minutes: number } {
  const date = value.slice(0, 10);
  const time = value.slice(11, 16);
  return { date, time, minutes: toMinutes(time) };
}

export function toMinutes(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

export function clock(minutes: number): string {
  const inDay = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(inDay / 60)).padStart(2, "0")}:${String(inDay % 60).padStart(2, "0")}`;
}

export function clockWithDay(minutes: number): string {
  if (minutes >= 1440) return `다음 날 ${clock(minutes)}`;
  if (minutes < 0) return `전날 ${clock(minutes)}`;
  return clock(minutes);
}

export function duration(minutes: number): string {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest}분`;
  return rest ? `${hours}시간 ${rest}분` : `${hours}시간`;
}

function offsetMinutes(timeZone: string, at: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
  }).formatToParts(at);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const local = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"));
  return Math.round((local - Math.floor(at / 60_000) * 60_000) / 60_000);
}

export function zonedToUtc(local: string, timeZone: string): number {
  const guess = Date.parse(`${local.slice(0, 16)}:00Z`);
  const first = guess - offsetMinutes(timeZone, guess) * 60_000;
  return guess - offsetMinutes(timeZone, first) * 60_000;
}

export function hoursAheadOfKorea(timeZone: string, date: string): number {
  const at = zonedToUtc(`${date}T12:00`, timeZone);
  return (offsetMinutes(timeZone, at) - offsetMinutes("Asia/Seoul", at)) / 60;
}

export function todayIn(timeZone: string, now = Date.now()): string {
  return new Date(now + offsetMinutes(timeZone, now) * 60_000).toISOString().slice(0, 10);
}
