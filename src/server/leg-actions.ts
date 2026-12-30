"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { airport } from "@/lib/airports";
import { CURRENCIES } from "@/lib/countries";
import { addDays, splitLocal } from "@/lib/dates";
import { readRoutes, searchableDeparture, type RouteOption } from "@/lib/routes";
import { userDb } from "@/lib/supabase/server";
import { estimateTaxi } from "@/lib/taxi";
import { MODE_NAMES, MODES, type Mode } from "@/lib/trip-view";
import { currentUser } from "@/server/auth";
import { rateOn } from "@/server/fx";
import { cached, callGoogle, googleReady, GoogleUnavailable, LIMIT_MESSAGE } from "@/server/google";
import { dbFailure, failure, invalid, type Result } from "@/server/result";

const Ref = z.string().regex(/^(airport_in|airport_out|(lodging|stop):[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/);
const Hop = z.object({ trip: z.uuid(), day: z.number().int().min(1).max(61), from: Ref, to: Ref });
const Minutes = z.number().int().min(1, "걸리는 시간을 적어 주세요.").max(2880, "걸리는 시간을 확인해 주세요.");
const Currency = z.string().refine((code) => Boolean(CURRENCIES[code]));
const Fare = z.number().positive().max(100_000_000, "금액을 확인해 주세요.").transform((value) => Math.round(value * 100) / 100);

const StepInput = z.object({
  kind: z.enum(["walk", "ride"]),
  minutes: z.number().int().min(0).max(2880),
  line: z.string().max(60).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  from: z.string().max(80).optional(),
  to: z.string().max(80).optional(),
  stops: z.number().int().min(0).max(500).optional(),
  path: z.string().max(30_000).optional(),
});

const Option = z.object({
  duration_min: Minutes,
  distance_m: z.number().int().min(0).max(5_000_000).nullable(),
  fare_amount: Fare.nullable(),
  fare_currency: Currency.nullable(),
  fare_source: z.enum(["google", "estimate", "free", "none"]),
  transfers: z.number().int().min(0).max(20).nullable(),
  steps: z.array(StepInput).max(40).nullable(),
  path: z.string().max(60_000).nullable(),
});

const Manual = z.object({
  mode: z.enum(MODES),
  duration_min: Minutes,
  fare_amount: Fare.nullable(),
  fare_currency: Currency,
});

type HopInput = z.infer<typeof Hop>;
type Db = Awaited<ReturnType<typeof userDb>>;
type Place = { title: string; placeId: string | null; lat: number | null; lng: number | null };
export type Saved = { notice: string | null };
export type Found = Saved & { options: RouteOption[] };

async function tripOf(db: Db, id: string) {
  const { data } = await db.from("trips").select("airport_in, airport_out, out_departs_at").eq("id", id).maybeSingle();
  return data;
}

type Trip = NonNullable<Awaited<ReturnType<typeof tripOf>>>;

async function placeOf(db: Db, trip: Trip, tripId: string, ref: string): Promise<Place | null> {
  if (ref === "airport_in" || ref === "airport_out") {
    const item = airport(ref === "airport_in" ? trip.airport_in : trip.airport_out);
    return { title: "공항", placeId: null, lat: item.lat, lng: item.lng };
  }
  const [table, id] = ref.split(":") as ["lodging" | "stop", string];
  const { data } = await db
    .from(table === "stop" ? "stops" : "lodgings").select("title, place_id, lat, lng").eq("id", id).eq("trip_id", tripId).maybeSingle();
  return data ? { title: table === "stop" ? data.title : "숙소", placeId: data.place_id, lat: data.lat, lng: data.lng } : null;
}

async function store(db: Db, hop: HopInput, trip: Trip, from: Place, to: Place, leg: {
  mode: Mode; source: "google" | "manual"; duration_min: number; fare_amount: number | null; fare_currency: string | null;
  fare_source: string; distance_m?: number | null; transfers?: number | null; steps?: unknown; path?: string | null;
}): Promise<Result<Saved>> {
  const date = addDays(splitLocal(trip.out_departs_at).date, hop.day - 1);
  const rate = leg.fare_amount && leg.fare_currency ? await rateOn(leg.fare_currency, date) : null;
  const { error } = await db.rpc("set_leg", {
    p_trip: hop.trip,
    p_day: hop.day,
    p: {
      ...leg,
      steps: (leg.steps ?? null) as never,
      from_ref: hop.from,
      to_ref: hop.to,
      fx_rate: rate?.rate ?? null,
      fx_date: rate?.date ?? null,
      expense_title: `${from.title.slice(0, 22)} → ${to.title.slice(0, 22)} ${MODE_NAMES[leg.mode]}`,
    },
  });
  refresh();
  if (error) return dbFailure(error);
  const notice = leg.fare_amount && !rate ? "환율을 가져오지 못해 이 교통비는 정산에 넣지 못했어요. 정산에서 직접 추가해 주세요." : null;
  return { ok: true, data: { notice } };
}

function waypoint(place: Place) {
  if (place.placeId) return { placeId: place.placeId };
  if (place.lat !== null && place.lng !== null) return { location: { latLng: { latitude: place.lat, longitude: place.lng } } };
  return null;
}

const FIELDS = [
  "routes.duration", "routes.distanceMeters", "routes.polyline.encodedPolyline",
];
const TRANSIT_FIELDS = [
  "routes.travelAdvisory.transitFare", "routes.legs.steps.travelMode", "routes.legs.steps.staticDuration",
  "routes.legs.steps.polyline.encodedPolyline", "routes.legs.steps.transitDetails.stopDetails.departureStop.name",
  "routes.legs.steps.transitDetails.stopDetails.arrivalStop.name", "routes.legs.steps.transitDetails.stopCount",
  "routes.legs.steps.transitDetails.transitLine.name", "routes.legs.steps.transitDetails.transitLine.nameShort",
  "routes.legs.steps.transitDetails.transitLine.color", "routes.legs.steps.transitDetails.transitLine.textColor",
];

async function search(user: string, trip: Trip, hop: HopInput, mode: Mode, from: Place, to: Place, departAt: number | null) {
  const origin = waypoint(from);
  const destination = waypoint(to);
  if (!origin || !destination) return null;
  const home = airport(trip.airport_in);
  const date = addDays(splitLocal(trip.out_departs_at).date, hop.day - 1);
  const minute = Math.floor((departAt ?? 720) / 10) * 10;
  const departure = mode === "transit" ? searchableDeparture(date, minute, home.timeZone) : null;
  const google = mode === "walk" ? "WALK" : mode === "transit" ? "TRANSIT" : "DRIVE";
  const spot = (place: Place) => place.placeId ?? `${place.lat},${place.lng}`;
  const body = await cached(`route:${google}:${spot(from)}:${spot(to)}:${departure ?? ""}`, 60 * 12, () =>
    callGoogle({
      service: "routes",
      user,
      path: "/directions/v2:computeRoutes",
      fields: (mode === "transit" ? [...FIELDS, ...TRANSIT_FIELDS] : FIELDS).join(","),
      body: {
        origin, destination, travelMode: google, languageCode: "ko", units: "METRIC",
        ...(departure ? { departureTime: departure, computeAlternativeRoutes: true } : {}),
        ...(google === "DRIVE" ? { routingPreference: "TRAFFIC_UNAWARE" } : {}),
      },
    }),
  );
  const options = readRoutes(body, mode);
  if (mode !== "taxi") return options;
  return options.map((option): RouteOption => {
    const fare = estimateTaxi({
      country: home.country, lat: from.lat ?? home.lat, lng: from.lng ?? home.lng,
      meters: option.distance_m ?? 0, seconds: option.duration_min * 60, departAt,
    });
    return fare ? { ...option, fare_amount: fare.amount, fare_currency: fare.currency, fare_source: "estimate" } : option;
  });
}

export async function findRoutes(hop: unknown, mode: unknown, departAt: unknown, save: unknown): Promise<Result<Found>> {
  const parsed = z
    .object({ hop: Hop, mode: z.enum(MODES), departAt: z.number().int().min(0).max(4320).nullable(), save: z.boolean() })
    .safeParse({ hop, mode, departAt, save });
  if (!parsed.success) return invalid(parsed.error);
  const user = await currentUser();
  if (!user) return failure("다시 로그인해 주세요.");
  const { data } = parsed;
  const db = await userDb();
  const trip = await tripOf(db, data.hop.trip);
  if (!trip) return failure("이 여행을 고칠 수 있는 권한이 없어요.");
  const [from, to] = await Promise.all([placeOf(db, trip, data.hop.trip, data.hop.from), placeOf(db, trip, data.hop.trip, data.hop.to)]);
  if (!from || !to) return failure("그사이 일정이 바뀌었어요. 새로 불러온 일정에서 다시 해 주세요.");
  if (!googleReady()) return { ok: true, data: { options: [], notice: null } };
  let options: RouteOption[] | null;
  try {
    options = await search(user.id, trip, data.hop, data.mode, from, to, data.departAt);
  } catch (error) {
    if (!(error instanceof GoogleUnavailable)) throw error;
    return { ok: true, data: { options: [], notice: error.reason === "limit" ? LIMIT_MESSAGE : "구글 경로를 불러오지 못했어요. 걸리는 시간을 직접 적어 주세요." } };
  }
  const best = options?.[0];
  if (!best) {
    return {
      ok: true,
      data: { options: [], notice: options ? null : "주소가 정확하지 않은 장소라 경로를 찾을 수 없어요. 걸리는 시간을 직접 적어 주세요." },
    };
  }
  if (!data.save) return { ok: true, data: { options: options ?? [], notice: null } };
  const saved = await store(db, data.hop, trip, from, to, { ...best, mode: data.mode, source: "google" });
  return saved.ok ? { ok: true, data: { options: options ?? [], notice: saved.data.notice } } : saved;
}

async function save(hop: unknown, build: () => Parameters<typeof store>[5] | null): Promise<Result<Saved>> {
  const parsed = Hop.safeParse(hop);
  const leg = build();
  if (!parsed.success || !leg) return failure("입력한 내용을 확인해 주세요.");
  const db = await userDb();
  const trip = await tripOf(db, parsed.data.trip);
  if (!trip) return failure("이 여행을 고칠 수 있는 권한이 없어요.");
  const [from, to] = await Promise.all([
    placeOf(db, trip, parsed.data.trip, parsed.data.from), placeOf(db, trip, parsed.data.trip, parsed.data.to),
  ]);
  if (!from || !to) return failure("그사이 일정이 바뀌었어요. 새로 불러온 일정에서 다시 해 주세요.");
  return store(db, parsed.data, trip, from, to, leg);
}

export async function saveRoute(hop: unknown, mode: unknown, option: unknown): Promise<Result<Saved>> {
  return save(hop, () => {
    const parsed = z.object({ mode: z.enum(MODES), option: Option }).safeParse({ mode, option });
    return parsed.success ? { ...parsed.data.option, mode: parsed.data.mode, source: "google" } : null;
  });
}

export async function saveManualLeg(hop: unknown, input: unknown): Promise<Result<Saved>> {
  const parsed = Manual.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { mode, duration_min, fare_amount, fare_currency } = parsed.data;
  return save(hop, () => ({
    mode, duration_min, source: "manual", fare_amount, fare_currency: fare_amount ? fare_currency : null,
    fare_source: fare_amount ? "manual" : mode === "walk" ? "free" : "none",
  }));
}

export async function clearLeg(id: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.from("legs").delete().eq("id", parsed.data);
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, data: undefined };
}
