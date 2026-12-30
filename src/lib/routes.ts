import { z } from "zod";
import { addDays, diffDays, zonedToUtc } from "@/lib/dates";
import type { Mode, Step } from "@/lib/trip-view";

export type RouteOption = {
  duration_min: number;
  distance_m: number | null;
  fare_amount: number | null;
  fare_currency: string | null;
  fare_source: "google" | "estimate" | "free" | "none";
  transfers: number | null;
  steps: Step[] | null;
  path: string | null;
};

const Seconds = z.string().regex(/^\d+(\.\d+)?s$/).transform((value) => Number.parseFloat(value));
const Line = z.object({ encodedPolyline: z.string().max(60_000) }).partial();
const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().catch(undefined);

const GoogleStep = z.object({
  travelMode: z.string().optional(),
  staticDuration: Seconds.optional(),
  polyline: Line.optional(),
  transitDetails: z.object({
    stopDetails: z.object({
      departureStop: z.object({ name: z.string() }).partial(),
      arrivalStop: z.object({ name: z.string() }).partial(),
    }).partial().optional(),
    transitLine: z.object({ name: z.string(), nameShort: z.string(), color: Color, textColor: Color }).partial().optional(),
    stopCount: z.number().optional(),
  }).optional(),
});

const GoogleRoute = z.object({
  duration: Seconds,
  distanceMeters: z.number().optional(),
  polyline: Line.optional(),
  travelAdvisory: z.object({
    transitFare: z.object({ currencyCode: z.string().length(3), units: z.string().optional(), nanos: z.number().optional() }).optional(),
  }).optional(),
  legs: z.array(z.object({ steps: z.array(GoogleStep).optional() })).optional(),
});

export const GoogleRoutes = z.object({ routes: z.array(z.unknown()).optional() });

const minutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

function toSteps(raw: z.infer<typeof GoogleStep>[]): Step[] {
  const steps: Step[] = [];
  for (const step of raw) {
    const seconds = step.staticDuration ?? 0;
    const path = step.polyline?.encodedPolyline;
    if (step.transitDetails) {
      const { transitLine: line, stopDetails: stop, stopCount } = step.transitDetails;
      steps.push({
        kind: "ride", minutes: minutes(seconds), line: (line?.nameShort ?? line?.name ?? "대중교통").slice(0, 60),
        color: line?.color, textColor: line?.textColor, from: stop?.departureStop?.name?.slice(0, 80), to: stop?.arrivalStop?.name?.slice(0, 80),
        stops: stopCount, path,
      });
    } else if (seconds > 0) {
      const last = steps.at(-1);
      if (last?.kind === "walk") last.minutes += seconds / 60;
      else steps.push({ kind: "walk", minutes: seconds / 60, path });
    }
  }
  return steps.map((step) => ({ ...step, minutes: Math.max(1, Math.round(step.minutes)) }));
}

export function readRoutes(body: unknown, mode: Mode): RouteOption[] {
  const parsed = GoogleRoutes.safeParse(body);
  if (!parsed.success) return [];
  const seen = new Set<string>();
  const options: RouteOption[] = [];
  for (const raw of parsed.data.routes ?? []) {
    const route = GoogleRoute.safeParse(raw);
    if (!route.success) continue;
    const { data } = route;
    const steps = mode === "transit" ? toSteps((data.legs ?? []).flatMap((leg) => leg.steps ?? [])) : null;
    const rides = steps?.filter((step) => step.kind === "ride") ?? [];
    if (mode === "transit" && !rides.length) continue;
    const fare = data.travelAdvisory?.transitFare;
    const amount = fare ? Number(fare.units ?? 0) + (fare.nanos ?? 0) / 1e9 : 0;
    const option: RouteOption = {
      duration_min: minutes(data.duration),
      distance_m: data.distanceMeters ?? null,
      fare_amount: mode === "transit" && amount > 0 ? Math.round(amount * 100) / 100 : null,
      fare_currency: mode === "transit" && amount > 0 ? (fare?.currencyCode ?? null) : null,
      fare_source: mode === "walk" ? "free" : mode === "transit" && amount > 0 ? "google" : "none",
      transfers: mode === "transit" ? rides.length - 1 : null,
      steps,
      path: data.polyline?.encodedPolyline ?? null,
    };
    const key = `${option.duration_min}|${rides.map((ride) => `${ride.line}:${ride.from}:${ride.to}`).join(">")}`;
    if (!seen.has(key)) {
      seen.add(key);
      options.push(option);
    }
  }
  return options.sort((a, b) => a.duration_min - b.duration_min).slice(0, 9);
}

export function searchableDeparture(date: string, minute: number, timeZone: string, now = Date.now()): string {
  const today = new Date(now).toISOString().slice(0, 10);
  let day = addDays(date, Math.floor(minute / 1440));
  const inDay = ((minute % 1440) + 1440) % 1440;
  const ahead = diffDays(today, day);
  if (ahead > 90) day = addDays(day, -7 * Math.ceil((ahead - 90) / 7));
  if (ahead < 1) day = addDays(day, 7 * Math.ceil((1 - ahead) / 7));
  const time = `${String(Math.floor(inDay / 60)).padStart(2, "0")}:${String(inDay % 60).padStart(2, "0")}`;
  return new Date(zonedToUtc(`${day}T${time}`, timeZone)).toISOString();
}

export function mapsLink(from: string, to: string, mode: Mode): string {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("origin", from);
  url.searchParams.set("destination", to);
  url.searchParams.set("travelmode", mode === "walk" ? "walking" : mode === "transit" ? "transit" : "driving");
  return url.toString();
}
