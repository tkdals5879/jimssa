import type { Hours } from "@/lib/hours";

export const MODES = ["car", "walk", "transit", "taxi"] as const;
export type Mode = (typeof MODES)[number];
export const MODE_NAMES: Record<Mode, string> = { car: "자동차", walk: "도보", transit: "대중교통", taxi: "택시" };

export const CATEGORIES = ["food", "cafe", "sight", "museum", "shopping", "etc"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_NAMES: Record<Category, string> = {
  food: "식사", cafe: "카페", sight: "관광", museum: "전시", shopping: "쇼핑", etc: "기타",
};
export const DEFAULT_STAY: Record<Category, number> = { food: 60, cafe: 60, sight: 60, museum: 120, shopping: 90, etc: 60 };

export type Step = {
  kind: "walk" | "ride";
  minutes: number;
  line?: string;
  color?: string;
  textColor?: string;
  from?: string;
  to?: string;
  stops?: number;
  path?: string;
};

export type LegView = {
  id: string | null;
  day_index: number;
  from_ref: string;
  to_ref: string;
  mode: Mode;
  duration_min: number;
  distance_m: number | null;
  fare_amount: number | null;
  fare_currency: string | null;
  fare_source: "google" | "estimate" | "manual" | "free" | "none";
  source: "google" | "manual";
  transfers: number | null;
  steps: Step[] | null;
  path: string | null;
};

export type StopView = {
  id: string;
  day_index: number;
  title: string;
  address: string | null;
  memo: string | null;
  category: Category;
  stay_min: number;
  place_id: string | null;
  lat: number | null;
  lng: number | null;
  hours: Hours | null;
};

export type LodgingView = {
  ref: string;
  title: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  check_in: string;
  check_out: string;
};

export type TripView = {
  title: string;
  startsOn: string;
  endsOn: string;
  arrivesOn: string;
  leavesOn: string;
  length: string;
  airportIn: string;
  airportOut: string;
  arrivalFrom: number;
  leaveBy: number | null;
  departsAt: string | null;
  bufferLabel: string | null;
  lodgings: LodgingView[];
  dayStarts: Record<number, number>;
  stops: StopView[];
  legs: LegView[];
  moneyDisplay: "both" | "local" | "krw";
  rates: Record<string, number>;
  currencies: string[];
};
