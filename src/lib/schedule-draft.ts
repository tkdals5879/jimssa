import { addDays, diffDays, splitLocal } from "@/lib/dates";
import { listNights, type Flights, type Night } from "@/lib/nights";
import { flightProblem } from "@/lib/trip-input";

export type LodgingDraft = {
  key: string;
  id: string | null;
  title: string;
  address: string;
  place_id: string | null;
  lat: number | null;
  lng: number | null;
  check_in: string;
  check_out: string;
};

export type Moment = { date: string; time: string };

export type ScheduleDraft = {
  home_out: string;
  airport_in: string;
  airport_out: string;
  home_back: string;
  sameAirport: boolean;
  outDeparts: Moment;
  outArrives: Moment;
  backDeparts: Moment;
  backArrives: Moment;
  out_flight_no: string;
  back_flight_no: string;
  sameLodging: boolean;
  lodgings: LodgingDraft[];
  inflight: string[];
  undecided: string[];
};

export function emptyLodging(check_in = "", check_out = ""): LodgingDraft {
  return { key: crypto.randomUUID(), id: null, title: "", address: "", place_id: null, lat: null, lng: null, check_in, check_out };
}

export function emptySchedule(): ScheduleDraft {
  const blank = { date: "", time: "" };
  return {
    home_out: "ICN", airport_in: "", airport_out: "", home_back: "ICN", sameAirport: true,
    outDeparts: blank, outArrives: blank, backDeparts: blank, backArrives: blank,
    out_flight_no: "", back_flight_no: "", sameLodging: true, lodgings: [emptyLodging()], inflight: [], undecided: [],
  };
}

const local = (moment: Moment) => (moment.date && moment.time ? `${moment.date}T${moment.time}` : "");

export function leavingAirport(draft: ScheduleDraft): string {
  return draft.sameAirport ? draft.airport_in : draft.airport_out;
}

export function airportProblem(draft: ScheduleDraft): string | null {
  if (!draft.airport_in) return "도착 공항을 골라 주세요.";
  if (!draft.sameAirport && !draft.airport_out) return "돌아올 때 출발하는 공항을 골라 주세요.";
  return null;
}

export function draftFlights(draft: ScheduleDraft): Flights | null {
  const flights = {
    out_departs_at: local(draft.outDeparts),
    out_arrives_at: local(draft.outArrives),
    back_departs_at: local(draft.backDeparts),
    back_arrives_at: local(draft.backArrives),
  };
  return Object.values(flights).every(Boolean) ? flights : null;
}

export function flightDraftProblem(draft: ScheduleDraft): string | null {
  const flights = draftFlights(draft);
  if (!flights) return "출발과 도착 날짜, 시간을 모두 적어 주세요.";
  if (![draft.out_flight_no, draft.back_flight_no].every((value) => /^[A-Za-z0-9 ]{0,10}$/.test(value.trim()))) {
    return "편명은 영문과 숫자로 적어 주세요.";
  }
  return flightProblem({
    ...flights,
    home_out: draft.home_out, airport_in: draft.airport_in, airport_out: leavingAirport(draft), home_back: draft.home_back,
  });
}

export function activeLodgings(draft: ScheduleDraft): LodgingDraft[] {
  return (draft.sameLodging ? draft.lodgings.slice(0, 1) : draft.lodgings).filter((stay) => stay.title.trim());
}

export function lodgingProblem(draft: ScheduleDraft): string | null {
  const shown = draft.sameLodging ? draft.lodgings.slice(0, 1) : draft.lodgings;
  for (const stay of shown) {
    if (!stay.title.trim()) {
      if (stay.address.trim()) return "숙소 이름을 적어 주세요.";
      continue;
    }
    if (!stay.check_in || !stay.check_out) return "체크인과 체크아웃 날짜를 골라 주세요.";
    if (stay.check_out <= stay.check_in) return "체크아웃은 체크인 다음 날부터 고를 수 있어요.";
  }
  return null;
}

export function draftNights(draft: ScheduleDraft, flights: Flights): Night[] {
  const stays = activeLodgings(draft).filter((stay) => stay.check_in && stay.check_out);
  return listNights(flights, stays, draft.inflight);
}

export function withLodgingDates(draft: ScheduleDraft): ScheduleDraft {
  const flights = draftFlights(draft);
  if (!flights) return draft;
  const arrives = splitLocal(flights.out_arrives_at).date;
  const leaves = splitLocal(flights.back_departs_at).date;
  const checkOut = leaves > arrives ? leaves : addDays(arrives, 1);
  return {
    ...draft,
    lodgings: draft.lodgings.map((stay, index) =>
      index === 0 && !stay.check_in && !stay.check_out ? { ...stay, check_in: arrives, check_out: checkOut } : stay,
    ),
  };
}

export function schedulePayload(draft: ScheduleDraft) {
  const flights = draftFlights(draft);
  if (!flights) return null;
  const nights = draftNights(draft, flights);
  return {
    home_out: draft.home_out,
    airport_in: draft.airport_in,
    airport_out: leavingAirport(draft),
    home_back: draft.home_back,
    ...flights,
    out_flight_no: draft.out_flight_no,
    back_flight_no: draft.back_flight_no,
    inflight_nights: nights.filter((night) => night.kind === "inflight").map((night) => night.date),
    lodgings: activeLodgings(draft).map((stay) => ({
      id: stay.id, title: stay.title, address: stay.address, place_id: stay.place_id,
      lat: stay.lat, lng: stay.lng, check_in: stay.check_in, check_out: stay.check_out,
    })),
  };
}

export function shiftStays(draft: ScheduleDraft, previousArrival: string): ScheduleDraft {
  const days = diffDays(previousArrival, draft.outArrives.date);
  if (!days) return draft;
  const move = (date: string) => (date ? addDays(date, days) : date);
  return {
    ...draft,
    lodgings: draft.lodgings.map((stay) => ({ ...stay, check_in: move(stay.check_in), check_out: move(stay.check_out) })),
    inflight: draft.inflight.map(move),
    undecided: draft.undecided.map(move),
  };
}
