import "server-only";
import { after } from "next/server";
import { PlaceId, readDetails, type PlaceDetails } from "@/lib/places";
import { serviceDb } from "@/lib/supabase/server";
import { cached, callGoogle, googleReady } from "@/server/google";

const DETAIL_FIELDS = "location,rating,userRatingCount,businessStatus,regularOpeningHours.periods";
const DAY = 24 * 60 * 60 * 1000;

export async function detailsOf(placeId: string, user: string): Promise<PlaceDetails | null> {
  const id = PlaceId.parse(placeId);
  return readDetails(await cached(`details:${id}`, 60 * 20, () =>
    callGoogle({ service: "details", user, path: `/v1/places/${id}?languageCode=ko`, fields: DETAIL_FIELDS })));
}

type Stale = { id: string; place_id: string | null; lat: number | null };

export function keepPlacesFresh(user: string, stops: (Stale & { hours_at: string | null })[], lodgings: Stale[]) {
  if (!googleReady()) return;
  const old = stops.filter((stop) => stop.place_id && (stop.lat === null || !stop.hours_at || Date.now() - Date.parse(stop.hours_at) > DAY)).slice(0, 6);
  const lost = lodgings.filter((stay) => stay.place_id && stay.lat === null).slice(0, 3);
  if (!old.length && !lost.length) return;
  after(async () => {
    const db = serviceDb();
    if (!db) return;
    try {
      for (const stop of old) {
        const details = await detailsOf(stop.place_id!, user);
        if (!details || (!details.hours && stop.lat !== null)) continue;
        await db.rpc("store_stop_place", {
          p_stop: stop.id, p_lat: details.lat as number, p_lng: details.lng as number, p_hours: details.hours as never,
        });
      }
      for (const stay of lost) {
        const details = await detailsOf(stay.place_id!, user);
        if (details?.lat != null && details.lng != null) await db.rpc("store_lodging_place", { p_lodging: stay.id, p_lat: details.lat, p_lng: details.lng });
      }
    } catch {
      return;
    }
  });
}
