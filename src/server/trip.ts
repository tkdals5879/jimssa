import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { localCurrencies } from "@/lib/airports";
import { addDays, diffDays, duration, rangeLabel, splitLocal, todayIn } from "@/lib/dates";
import { Hours } from "@/lib/hours";
import { lengthLabel, tripLength } from "@/lib/nights";
import { userDb } from "@/lib/supabase/server";
import type { Category, LegView, Mode, Step, TripView } from "@/lib/trip-view";
import { requireUser } from "@/server/auth";
import { keepPlacesFresh } from "@/server/places";
import { latestRates } from "@/server/fx";

export type Member = {
  id: string;
  name: string;
  provider: string;
  color: number;
  role: string;
  status: string;
  mine: boolean;
};

export const loadTrip = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await requireUser(`/trips/${id}`);
  const db = await userDb();
  const { data, error } = await db
    .from("trips")
    .select("*, trip_members (id, user_id, display_name, provider, color, role, status, requested_at), lodgings (*)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("trip load failed");
  if (!data) notFound();
  const { trip_members, lodgings, ...trip } = data;
  const members = trip_members
    .sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner") || a.requested_at.localeCompare(b.requested_at))
    .map((member): Member => ({
      id: member.id, name: member.display_name, provider: member.provider, color: member.color,
      role: member.role, status: member.status, mine: member.user_id === user.id,
    }));
  const stays = lodgings.sort((a, b) => a.check_in.localeCompare(b.check_in) || a.created_at.localeCompare(b.created_at));
  const startsOn = splitLocal(trip.out_departs_at).date;
  const endsOn = splitLocal(trip.back_arrives_at).date;
  return {
    trip,
    lodgings: stays,
    members,
    approved: members.filter((member) => member.status === "approved"),
    me: members.find((member) => member.mine && member.status === "approved") ?? notFound(),
    userId: user.id,
    isOwner: trip.owner_id === user.id,
    startsOn,
    endsOn,
    range: rangeLabel(startsOn, endsOn),
    length: lengthLabel(tripLength(trip, stays, trip.inflight_nights, { nights: trip.nights_override, days: trip.days_override })),
  };
});

export type LoadedTrip = Awaited<ReturnType<typeof loadTrip>>;

export function leaving(backDepartsAt: string, buffer: number, arrivesOn: string) {
  const back = splitLocal(backDepartsAt);
  const total = back.minutes - buffer;
  const wanted = addDays(back.date, Math.floor(total / 1440));
  const leavesOn = wanted < arrivesOn ? arrivesOn : wanted;
  return { leavesOn, leaveBy: total - diffDays(back.date, leavesOn) * 1440 };
}

export async function loadPlan(id: string): Promise<TripView> {
  const loaded = await loadTrip(id);
  const { trip } = loaded;
  const db = await userDb();
  const [stops, legs, starts] = await Promise.all([
    db.from("stops").select("*").eq("trip_id", id).order("day_index").order("position").order("created_at").order("id"),
    db.from("legs").select("*").eq("trip_id", id),
    db.from("day_settings").select("day_index, start_min").eq("trip_id", id),
  ]);
  if (stops.error || legs.error || starts.error) throw new Error("plan load failed");
  const arrives = splitLocal(trip.out_arrives_at);
  if (loaded.endsOn >= todayIn("Asia/Seoul")) keepPlacesFresh(loaded.userId, stops.data, loaded.lodgings);
  const currencies = localCurrencies(trip.airport_in, trip.airport_out);
  const { leavesOn, leaveBy } = leaving(trip.back_departs_at, trip.departure_buffer_min, arrives.date);
  return {
    title: trip.title,
    startsOn: loaded.startsOn,
    endsOn: loaded.endsOn,
    arrivesOn: arrives.date,
    leavesOn,
    length: loaded.length,
    airportIn: trip.airport_in,
    airportOut: trip.airport_out,
    arrivalFrom: arrives.minutes + trip.arrival_buffer_min,
    leaveBy,
    departsAt: splitLocal(trip.back_departs_at).time,
    bufferLabel: duration(trip.departure_buffer_min),
    lodgings: loaded.lodgings.map((stay) => ({
      ref: `lodging:${stay.id}`, title: stay.title, address: stay.address, lat: stay.lat, lng: stay.lng,
      check_in: stay.check_in, check_out: stay.check_out,
    })),
    dayStarts: Object.fromEntries(starts.data.map((row) => [row.day_index, row.start_min])),
    stops: stops.data.map((stop) => ({
      id: stop.id, day_index: stop.day_index, title: stop.title, address: stop.address, memo: stop.memo,
      category: stop.category as Category, stay_min: stop.stay_min, place_id: stop.place_id, lat: stop.lat, lng: stop.lng,
      hours: Hours.safeParse(stop.hours).data ?? null,
    })),
    legs: legs.data.map((leg): LegView => ({
      id: leg.id, day_index: leg.day_index, from_ref: leg.from_ref, to_ref: leg.to_ref, mode: leg.mode as Mode,
      duration_min: leg.duration_min, distance_m: leg.distance_m, fare_amount: leg.fare_amount, fare_currency: leg.fare_currency,
      fare_source: leg.fare_source as LegView["fare_source"], source: leg.source as LegView["source"], transfers: leg.transfers,
      steps: (leg.steps as Step[] | null) ?? null, path: leg.path,
    })),
    moneyDisplay: trip.money_display as TripView["moneyDisplay"],
    rates: await latestRates(legs.data.flatMap((leg) => (leg.fare_amount && leg.fare_currency ? [leg.fare_currency] : []))),
    currencies,
  };
}
