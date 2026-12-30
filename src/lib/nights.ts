import { addDays, dateLabel, eachDate, splitLocal, toMinutes } from "@/lib/dates";

export type Flights = {
  out_departs_at: string;
  out_arrives_at: string;
  back_departs_at: string;
  back_arrives_at: string;
};

export type Stay = { check_in: string; check_out: string };

export type Night = {
  date: string;
  kind: "lodging" | "inflight" | "empty";
  stays: number[];
  maybeInflight: boolean;
};

const EARLY_MORNING = toMinutes("06:00");

function couldBeInflight(date: string, flights: Flights): boolean {
  const outFrom = splitLocal(flights.out_departs_at).date;
  const outTo = splitLocal(flights.out_arrives_at).date;
  const backFrom = splitLocal(flights.back_departs_at);
  const backTo = splitLocal(flights.back_arrives_at).date;
  if (date >= outFrom && date < outTo) return true;
  if (date >= backFrom.date && date < backTo) return true;
  return backFrom.minutes < EARLY_MORNING && date === addDays(backFrom.date, -1);
}

export function listNights(flights: Flights, stays: readonly Stay[], inflight: readonly string[]): Night[] {
  const from = splitLocal(flights.out_departs_at).date;
  const last = addDays(splitLocal(flights.back_arrives_at).date, -1);
  return eachDate(from, last).map((date) => {
    const covering = stays.flatMap((stay, index) => (stay.check_in <= date && date < stay.check_out ? [index] : []));
    return {
      date,
      stays: covering,
      kind: covering.length ? "lodging" : inflight.includes(date) ? "inflight" : "empty",
      maybeInflight: couldBeInflight(date, flights),
    };
  });
}

export type TripLength = { nights: number; days: number; inflight: number };

export function tripLength(
  flights: Flights,
  stays: readonly Stay[],
  inflight: readonly string[],
  override?: { nights: number | null; days: number | null },
): TripLength {
  const nights = listNights(flights, stays, inflight);
  return {
    nights: override?.nights ?? nights.filter((night) => night.kind === "lodging").length,
    days: override?.days ?? nights.length + 1,
    inflight: nights.filter((night) => night.kind === "inflight").length,
  };
}

export function lengthLabel({ nights, days, inflight }: TripLength): string {
  const base = nights ? `${nights}박 ${days}일` : days === 1 ? "당일치기" : `${days}일`;
  return inflight ? `${base} (기내 ${inflight}박)` : base;
}

export function inflightHint(date: string, flights: Flights): string {
  const out = splitLocal(flights.out_departs_at);
  const back = splitLocal(flights.back_departs_at);
  if (date >= out.date && date < splitLocal(flights.out_arrives_at).date) {
    return `가는 편이 ${out.time} 출발, 다음 날 도착이라 비행기에서 밤을 보낼 수도 있어요.`;
  }
  if (date < back.date) return `오는 편이 다음 날 ${back.time} 출발이라 공항이나 비행기에서 밤을 보낼 수도 있어요.`;
  return `오는 편이 ${back.time} 출발이라 비행기에서 밤을 보낼 수도 있어요.`;
}

export function stayWarnings(flights: Flights, stays: readonly Stay[], nights: readonly Night[]): string[] {
  const arrives = splitLocal(flights.out_arrives_at).date;
  const departs = splitLocal(flights.back_departs_at).date;
  const warnings: string[] = [];
  if (stays.some((stay) => stay.check_in < arrives)) {
    warnings.push(`체크인이 여행지 도착일(${dateLabel(arrives)})보다 빨라요. 날짜가 맞는지 확인해 주세요.`);
  }
  if (stays.some((stay) => stay.check_out > departs)) {
    warnings.push(`체크아웃이 오는 편 출발일(${dateLabel(departs)})보다 늦어요. 날짜가 맞는지 확인해 주세요.`);
  }
  const doubled = nights.filter((night) => night.stays.length > 1).map((night) => dateLabel(night.date));
  if (doubled.length) warnings.push(`${doubled.join(", ")} 밤에 숙소가 두 곳이에요. 겹친 날짜를 확인해 주세요.`);
  return warnings;
}
