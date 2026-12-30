import "server-only";
import { airport, countryOf } from "@/lib/airports";
import { countryNotes, suggestions, template, type PackItem } from "@/lib/pack";
import { diffDays, splitLocal } from "@/lib/dates";
import { userDb } from "@/lib/supabase/server";
import { loadTrip } from "@/server/trip";

export async function loadPack(id: string) {
  const { trip, me, approved, startsOn, endsOn } = await loadTrip(id);
  const db = await userDb();
  const [items, categories] = await Promise.all([
    db.from("pack_items").select("id, name, category, custom_category_id, scope, assignee_id, checked").eq("trip_id", id).order("created_at").order("id"),
    db.from("pack_categories").select("id, name").eq("trip_id", id).order("created_at"),
  ]);
  if (items.error || categories.error) throw new Error("pack load failed");
  const place = airport(trip.airport_in);
  const month = Number(splitLocal(trip.out_arrives_at).date.slice(5, 7));
  return {
    me: { id: me.id, name: me.name },
    people: approved.map(({ id: memberId, name, color }) => ({ id: memberId, name, color })),
    items: items.data.map(({ scope, category, ...item }): PackItem => ({ ...item, category: category as PackItem["category"], shared: scope === "shared" })),
    categories: categories.data,
    notes: countryNotes([...new Set([place.country, airport(trip.airport_out).country])]),
    hint: { title: `${place.city} · ${month}월에 맞춘 추천`, items: suggestions(place, month) },
    template: template(countryOf(trip.airport_in).currency, diffDays(startsOn, endsOn)),
  };
}

export type PackData = Awaited<ReturnType<typeof loadPack>>;
