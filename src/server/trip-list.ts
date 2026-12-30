import "server-only";
import { rangeLabel, todayIn } from "@/lib/dates";
import { lengthLabel, tripLength } from "@/lib/nights";
import { userDb } from "@/lib/supabase/server";

export type TripCard = {
  id: string;
  title: string;
  startsOn: string;
  endsOn: string;
  range: string;
  length: string;
  people: { id: string; name: string; color: number }[];
  stops: number;
  packed: number;
  packTotal: number;
  spent: number;
};

export type PendingCard = { id: string; title: string; startsOn: string; range: string; owner: string; ownerColor: number };

const COLUMNS = `
  id, title, out_departs_at, out_arrives_at, back_departs_at, back_arrives_at,
  nights_override, days_override, inflight_nights,
  trip_members (id, display_name, color, status, role, requested_at),
  lodgings (check_in, check_out),
  stops (count),
  pack_items (checked),
  expenses (krw_amount)
` as const;

export async function listTrips() {
  const db = await userDb();
  const [trips, pending] = await Promise.all([
    db.from("trips").select(COLUMNS).order("out_departs_at").limit(200),
    db.rpc("my_pending_trips"),
  ]);
  if (trips.error || pending.error) throw new Error("trip list failed");
  const today = todayIn("Asia/Seoul");

  const cards = trips.data.map((trip): TripCard => {
    const startsOn = trip.out_departs_at.slice(0, 10);
    const endsOn = trip.back_arrives_at.slice(0, 10);
    const members = trip.trip_members
      .filter((member) => member.status === "approved")
      .sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner") || a.requested_at.localeCompare(b.requested_at));
    return {
      id: trip.id,
      title: trip.title,
      startsOn,
      endsOn,
      range: rangeLabel(startsOn, endsOn, today),
      length: lengthLabel(
        tripLength(trip, trip.lodgings, trip.inflight_nights, { nights: trip.nights_override, days: trip.days_override }),
      ),
      people: members.map((member) => ({ id: member.id, name: member.display_name, color: member.color })),
      stops: trip.stops[0]?.count ?? 0,
      packed: trip.pack_items.filter((item) => item.checked).length,
      packTotal: trip.pack_items.length,
      spent: trip.expenses.reduce((sum, expense) => sum + expense.krw_amount, 0),
    };
  });

  return {
    upcoming: cards.filter((trip) => trip.endsOn >= today),
    past: cards.filter((trip) => trip.endsOn < today).reverse(),
    pending: pending.data.map(
      (trip): PendingCard => ({
        id: trip.id,
        title: trip.title,
        startsOn: trip.starts_on,
        range: rangeLabel(trip.starts_on, trip.ends_on, today),
        owner: trip.owner_name,
        ownerColor: trip.owner_color,
      }),
    ),
  };
}
