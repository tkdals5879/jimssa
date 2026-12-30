import { z } from "zod";
import type { Hours } from "@/lib/hours";
import type { Category } from "@/lib/trip-view";

export type PlaceHit = { id: string; title: string; address: string; category: Category; lat: number; lng: number };
export type PlaceDetails = { lat: number | null; lng: number | null; rating: number | null; ratings: number; hours: Hours | null; closed: boolean };

const Point = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) });
export const PlaceId = z.string().max(300).regex(/^[\w-]+$/);

const RawPlace = z.object({
  id: PlaceId,
  displayName: z.object({ text: z.string().min(1) }),
  formattedAddress: z.string().optional(),
  location: Point,
  types: z.array(z.string()).optional(),
});

const Moment = z.object({ day: z.number().int().min(0).max(6), hour: z.number().int().min(0).max(24).default(0), minute: z.number().int().min(0).max(59).default(0) });

const RawDetails = z.object({
  location: Point.optional(),
  rating: z.number().optional(),
  userRatingCount: z.number().optional(),
  businessStatus: z.string().optional(),
  regularOpeningHours: z.object({ periods: z.array(z.object({ open: Moment, close: Moment.optional() })).optional() }).optional(),
});

const KINDS: [Category, RegExp][] = [
  ["museum", /museum|art_gallery|planetarium/],
  ["cafe", /cafe|coffee|bakery|dessert|tea_house|ice_cream|confectionery/],
  ["food", /restaurant|food_court|^bar$|_bar$|pub|izakaya|diner|bistro|buffet|meal_/],
  ["shopping", /store|shop|mall|market/],
  ["sight", /tourist_attraction|park|temple|shrine|church|mosque|landmark|monument|garden|castle|zoo|aquarium|observation|beach|plaza|historical|place_of_worship|amusement/],
];

export function categoryOf(types: readonly string[] = []): Category {
  for (const type of types) {
    const found = KINDS.find(([, pattern]) => pattern.test(type));
    if (found) return found[0];
  }
  return "etc";
}

export function readPlaces(body: unknown): PlaceHit[] {
  const places = z.object({ places: z.array(z.unknown()).optional() }).safeParse(body).data?.places ?? [];
  return places.flatMap((raw) => {
    const place = RawPlace.safeParse(raw).data;
    if (!place) return [];
    return [{
      id: place.id, title: place.displayName.text.slice(0, 80), address: (place.formattedAddress ?? "").slice(0, 200),
      category: categoryOf(place.types), lat: place.location.latitude, lng: place.location.longitude,
    }];
  });
}

export function readDetails(body: unknown): PlaceDetails | null {
  const raw = RawDetails.safeParse(body).data;
  if (!raw) return null;
  const periods = raw.regularOpeningHours?.periods;
  const hours: Hours | null = !periods ? null : periods.some((period) => !period.close) ? { always: true, periods: [] } : {
    always: false,
    periods: periods.slice(0, 60).map(({ open, close }) => {
      const o = Math.min(1439, open.hour * 60 + open.minute);
      const span = ((close!.day - open.day + 7) % 7) * 1440 + close!.hour * 60 + close!.minute;
      return { d: open.day, o, c: Math.min(2880, Math.max(1, span <= o ? span + 1440 : span)) };
    }),
  };
  return {
    lat: raw.location?.latitude ?? null, lng: raw.location?.longitude ?? null,
    rating: raw.rating ?? null, ratings: raw.userRatingCount ?? 0, hours,
    closed: raw.businessStatus === "CLOSED_PERMANENTLY" || raw.businessStatus === "CLOSED_TEMPORARILY",
  };
}

export function around(lat: number, lng: number, meters: number) {
  const tall = meters / 111_320;
  const wide = tall / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  return { low: { latitude: lat - tall, longitude: lng - wide }, high: { latitude: lat + tall, longitude: lng + wide } };
}

export function decodePath(encoded: string): { lat: number; lng: number }[] {
  const points: { lat: number; lng: number }[] = [];
  let at = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let shift = 0;
    let value = 0;
    let byte = 32;
    while (byte >= 32 && at < encoded.length) {
      byte = encoded.charCodeAt(at++) - 63;
      value |= (byte & 31) << shift;
      shift += 5;
    }
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (at < encoded.length) {
    lat += next();
    lng += next();
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}
