import "server-only";
import { z } from "zod";
import { localCurrencies } from "@/lib/airports";
import { env } from "@/lib/env";
import { Hours } from "@/lib/hours";
import { lengthLabel, tripLength } from "@/lib/nights";
import { userDb } from "@/lib/supabase/server";
import { CATEGORIES, MODES, type TripView } from "@/lib/trip-view";
import { latestRates } from "@/server/fx";
import { loadTrip } from "@/server/trip";

export async function loadShare(id: string) {
  const { members, me, isOwner, trip } = await loadTrip(id);
  const db = await userDb();
  const { data } = await db.from("share_links").select("token").eq("trip_id", id).maybeSingle();
  return {
    tripId: id,
    url: data ? new URL(`/t/${data.token}`, env().SITE_URL).toString() : null,
    isOwner,
    me: me.id,
    partySize: trip.party_size,
    approved: members.filter((member) => member.status === "approved"),
    waiting: isOwner ? members.filter((member) => member.status === "pending") : [],
  };
}

export type ShareData = Awaited<ReturnType<typeof loadShare>>;

const Night = z.object({ check_in: z.string(), check_out: z.string() });

const Shared = z.object({
  title: z.string(),
  viewer_status: z.string().nullable(),
  trip_id: z.string().nullable(),
  owner_name: z.string(),
  starts_on: z.string(),
  ends_on: z.string(),
  arrives_on: z.string(),
  departs_on: z.string(),
  airport_in: z.string(),
  airport_out: z.string(),
  first_start_min: z.number(),
  nights_override: z.number().nullable(),
  days_override: z.number().nullable(),
  inflight_nights: z.array(z.string()),
  money_display: z.enum(["both", "local", "krw"]),
  lodging_nights: z.array(Night),
  day_settings: z.array(z.object({ day_index: z.number(), start_min: z.number() })),
  stops: z.array(z.object({
    id: z.string(), day_index: z.number(), title: z.string(), address: z.string().nullable(), category: z.enum(CATEGORIES),
    stay_min: z.number(), lat: z.number().nullable(), lng: z.number().nullable(), hours: z.unknown(),
  })),
  legs: z.array(z.object({
    day_index: z.number(), from_ref: z.string(), to_ref: z.string(), mode: z.enum(MODES), duration_min: z.number(),
    fare_amount: z.number().nullable(), fare_currency: z.string().nullable(),
    fare_source: z.enum(["google", "estimate", "manual", "free", "none"]), transfers: z.number().nullable(), path: z.string().nullable(),
  })),
});

export async function loadShared(token: string) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return null;
  const db = await userDb();
  const { data, error } = await db.rpc("get_shared_trip", { p_token: token });
  if (error) throw new Error("shared trip load failed");
  if (!data) return null;
  const trip = Shared.parse(data);
  const flights = {
    out_departs_at: `${trip.starts_on}T00:00`, out_arrives_at: `${trip.arrives_on}T00:00`,
    back_departs_at: `${trip.departs_on}T00:00`, back_arrives_at: `${trip.ends_on}T00:00`,
  };
  const view: TripView = {
    title: trip.title,
    startsOn: trip.starts_on,
    endsOn: trip.ends_on,
    arrivesOn: trip.arrives_on,
    leavesOn: trip.departs_on,
    length: lengthLabel(tripLength(flights, trip.lodging_nights, trip.inflight_nights, { nights: trip.nights_override, days: trip.days_override })),
    airportIn: trip.airport_in,
    airportOut: trip.airport_out,
    arrivalFrom: trip.first_start_min,
    leaveBy: null,
    departsAt: null,
    bufferLabel: null,
    lodgings: trip.lodging_nights.map((night) => ({ ref: "lodging", title: "위치는 일행에게만 보여요", address: null, lat: null, lng: null, ...night })),
    dayStarts: Object.fromEntries(trip.day_settings.map((row) => [row.day_index, row.start_min])),
    stops: trip.stops.map((stop) => ({ ...stop, memo: null, place_id: null, hours: Hours.safeParse(stop.hours).data ?? null })),
    legs: trip.legs.map((leg) => ({ ...leg, id: null, distance_m: null, source: "manual", steps: null })),
    moneyDisplay: trip.money_display,
    rates: await latestRates(trip.legs.flatMap((leg) => (leg.fare_amount && leg.fare_currency ? [leg.fare_currency] : []))),
    currencies: localCurrencies(trip.airport_in, trip.airport_out),
  };
  return { view, owner: trip.owner_name, status: trip.viewer_status, tripId: trip.trip_id };
}
