import { airport } from "@/lib/airports";
import { addDays, clock, clockWithDay, dateLabel, diffDays, duration, weekdayIndex } from "@/lib/dates";
import { hoursWarning } from "@/lib/hours";
import { withParticle } from "@/lib/korean";
import type { LegView, StopView, TripView } from "@/lib/trip-view";

export const DEFAULT_START = 540;

export type Anchor = {
  ref: string;
  kind: "airport" | "lodging";
  title: string;
  detail: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
};

export type Hop = { from: string; to: string; toTitle: string; departAt: number | null; leg: LegView | null };

export type StopNode = {
  stop: StopView;
  number: number;
  hop: Hop | null;
  arrive: number | null;
  depart: number | null;
  warning: string | null;
  hoursUnknown: boolean;
};

export type DaySummary = {
  visits: number;
  stayMin: number;
  moveMin: number;
  undecided: number;
  fares: { currency: string; amount: number }[];
  estimated: boolean;
  activeMin: number | null;
  warnings: number;
  alert: string | null;
};

export type DayPlan = {
  index: number;
  date: string;
  label: string;
  flightOnly: boolean;
  startAt: number;
  earliest: number;
  start: Anchor | null;
  end: Anchor | null;
  nodes: StopNode[];
  endHop: Hop | null;
  endArrive: number | null;
  leaveBy: number | null;
  summary: DaySummary;
};

export function dayCount(view: Pick<TripView, "startsOn" | "endsOn">): number {
  return diffDays(view.startsOn, view.endsOn) + 1;
}

function airportAnchor(ref: "airport_in" | "airport_out", code: string, detail: string | null): Anchor {
  const item = airport(code);
  return { ref, kind: "airport", title: item.name, detail, address: null, lat: item.lat, lng: item.lng };
}

function lodgingAnchor(view: TripView, night: string, role: "start" | "end", date: string): Anchor | null {
  const stay = view.lodgings.find((item) => item.check_in <= night && night < item.check_out);
  if (!stay) return null;
  const checkout = role === "start" && stay.check_out === date;
  const checkin = role === "end" && stay.check_in === date;
  return {
    ref: stay.ref,
    kind: "lodging",
    title: role === "start" ? `숙소에서 출발${checkout ? " (체크아웃, 짐 보관)" : ""}` : `숙소 도착${checkin ? " (체크인)" : ""}`,
    detail: [stay.title, role === "start" && !checkout ? `${diffDays(stay.check_in, date) + 1}박째` : null].filter(Boolean).join(" · ") || null,
    address: stay.address,
    lat: stay.lat,
    lng: stay.lng,
  };
}

function findLeg(view: TripView, day: number, from: string, to: string): LegView | null {
  return view.legs.find((leg) => leg.day_index === day && leg.from_ref === from && leg.to_ref === to) ?? null;
}

export function sumFares(legs: readonly (LegView | null)[]): { currency: string; amount: number }[] {
  const totals = new Map<string, number>();
  for (const leg of legs) {
    if (leg?.fare_amount && leg.fare_currency) {
      totals.set(leg.fare_currency, (totals.get(leg.fare_currency) ?? 0) + leg.fare_amount);
    }
  }
  return [...totals].map(([currency, amount]) => ({ currency, amount }));
}

export function buildDay(view: TripView, index: number): DayPlan {
  const date = addDays(view.startsOn, index - 1);
  const flightOnly = date < view.arrivesOn || date > view.leavesOn;
  const arrivalDay = date === view.arrivesOn;
  const leavingDay = date === view.leavesOn;
  const earliest = arrivalDay ? view.arrivalFrom : 0;
  const startAt = Math.max(earliest, view.dayStarts[index] ?? (arrivalDay ? view.arrivalFrom : DEFAULT_START));
  const leaveBy = leavingDay ? view.leaveBy : null;

  const start = flightOnly ? null
    : arrivalDay ? airportAnchor("airport_in", view.airportIn, "입국심사와 짐 찾기를 마친 시각이에요")
    : lodgingAnchor(view, addDays(date, -1), "start", date);
  const end = flightOnly ? null
    : leavingDay ? airportAnchor(
        "airport_out", view.airportOut,
        leaveBy === null ? null : `${clock(leaveBy)}까지 도착해야 해요 (${view.departsAt} 출발 ${view.bufferLabel} 전)`,
      )
    : lodgingAnchor(view, date, "end", date);

  const stops = view.stops.filter((stop) => stop.day_index === index);
  const nodes: StopNode[] = [];
  let at: number | null = startAt;
  let previous = start?.ref ?? null;

  stops.forEach((stop, position) => {
    const ref = `stop:${stop.id}`;
    const hop: Hop | null = previous
      ? { from: previous, to: ref, toTitle: stop.title, departAt: at, leg: findLeg(view, index, previous, ref) }
      : null;
    const arrive: number | null = at === null ? null : hop ? (hop.leg ? at + hop.leg.duration_min : null) : at;
    const depart: number | null = arrive === null ? null : arrive + stop.stay_min;
    const weekday = weekdayIndex(addDays(date, arrive === null ? 0 : Math.floor(arrive / 1440)));
    const shift = arrive === null ? 0 : Math.floor(arrive / 1440) * 1440;
    nodes.push({
      stop,
      number: position + 1,
      hop,
      arrive,
      depart,
      warning: stop.hours
        ? hoursWarning(stop.hours, weekday, arrive === null ? null : arrive - shift, depart === null ? null : depart - shift)
        : null,
      hoursUnknown: !stop.hours && stop.place_id !== null,
    });
    at = depart;
    previous = ref;
  });

  const endHop: Hop | null = previous && end && (nodes.length > 0 || previous !== end.ref)
    ? {
        from: previous, to: end.ref, toTitle: end.kind === "airport" ? end.title : "숙소", departAt: at,
        leg: findLeg(view, index, previous, end.ref),
      }
    : null;
  const endArrive = at !== null && endHop?.leg ? at + endHop.leg.duration_min : null;

  const hops = [...nodes.map((node) => node.hop), endHop].filter((hop): hop is Hop => hop !== null);
  const legs = hops.map((hop) => hop.leg);
  const last = nodes.at(-1);
  const alert = dayAlert({ leaveBy, last, endArrive });
  const counted = nodes.filter((node) => node.warning).length + (alert ? 1 : 0);

  return {
    index, date, label: dateLabel(date), flightOnly, startAt, earliest, start, end, nodes, endHop, endArrive, leaveBy,
    summary: {
      visits: nodes.length,
      stayMin: nodes.reduce((sum, node) => sum + node.stop.stay_min, 0),
      moveMin: legs.reduce((sum, leg) => sum + (leg?.duration_min ?? 0), 0),
      undecided: nodes.length || endHop?.leg ? legs.filter((leg) => !leg).length : 0,
      fares: sumFares(legs),
      estimated: legs.some((leg) => leg?.fare_source === "estimate"),
      activeMin: last?.depart != null ? last.depart - startAt : null,
      warnings: counted,
      alert,
    },
  };
}

function dayAlert({ leaveBy, last, endArrive }: { leaveBy: number | null; last: StopNode | undefined; endArrive: number | null }): string | null {
  if (leaveBy !== null) {
    const limit = clock(leaveBy);
    if (last && last.depart !== null && last.depart > leaveBy) {
      return `${limit}까지 공항에 가야 하는데 ${last.stop.title}에서 ${clockWithDay(last.depart)}에 나와요. 체류를 줄여 보세요.`;
    }
    if (endArrive !== null && endArrive > leaveBy) {
      return `${limit}까지 공항에 가야 하는데 ${clockWithDay(endArrive)}에 도착해요. ${duration(endArrive - leaveBy)} 일찍 움직여야 해요.`;
    }
    return null;
  }
  const finish = endArrive ?? last?.depart ?? null;
  if (finish !== null && last && finish >= 1440 && (last.arrive ?? 0) < 1440) {
    return `일정이 자정을 넘어 ${clockWithDay(finish)}에 끝나요. 체류를 줄이거나 다른 날로 옮겨 보세요.`;
  }
  if (last && last.arrive !== null && last.arrive >= 1440) {
    return `${withParticle(last.stop.title, "은", "는")} ${clockWithDay(last.arrive)}에 도착해요. 다른 날로 옮겨 보세요.`;
  }
  return null;
}

export function buildTrip(view: TripView): DayPlan[] {
  return Array.from({ length: dayCount(view) }, (_, index) => buildDay(view, index + 1));
}

export function defaultDay(view: Pick<TripView, "startsOn" | "endsOn" | "arrivesOn">, today: string): number {
  if (today >= view.startsOn && today <= view.endsOn) return diffDays(view.startsOn, today) + 1;
  return diffDays(view.startsOn, view.arrivesOn) + 1;
}
