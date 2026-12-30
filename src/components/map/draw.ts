"use client";

import { dayColor, MODE_COLORS, UNDECIDED } from "@/components/plan/colors";
import { decodePath } from "@/lib/places";
import type { DayPlan, Hop } from "@/lib/timeline";

export type Spot = { lat: number; lng: number };
export type Mark = Spot & { key: string; text: string; title: string; kind: "stop" | "base" | "candidate" | "pick"; color?: string };
export type Stroke = { path: Spot[]; color: string; dotted: boolean; weight: number };

const WALK_GRAY = "#868E96";

const at = (item: { lat: number | null; lng: number | null } | null): Spot | null =>
  item && item.lat !== null && item.lng !== null ? { lat: item.lat, lng: item.lng } : null;

export function scene(days: DayPlan[], single: boolean): { marks: Mark[]; strokes: Stroke[]; missing: number } {
  const marks = new Map<string, Mark>();
  const strokes: Stroke[] = [];
  let missing = 0;
  for (const day of days) {
    const ink = single ? undefined : dayColor(day.index);
    const spots = new Map<string, Spot | null>();
    for (const anchor of [day.start, day.end]) {
      if (!anchor) continue;
      const spot = at(anchor);
      const airport = anchor.kind === "airport";
      spots.set(anchor.ref, spot);
      if (spot) marks.set(anchor.ref, { ...spot, key: anchor.ref, text: airport ? "공" : "숙", title: airport ? anchor.title : "숙소", kind: "base" });
    }
    for (const node of day.nodes) {
      const spot = at(node.stop);
      const ref = `stop:${node.stop.id}`;
      spots.set(ref, spot);
      if (spot) marks.set(ref, { ...spot, key: ref, text: String(node.number), title: node.stop.title, kind: "stop", color: ink });
      else missing += 1;
    }
    for (const hop of [...day.nodes.map((node) => node.hop), day.endHop]) {
      if (hop) strokes.push(...strokesOf(hop, spots, ink));
    }
  }
  return { marks: [...marks.values()], strokes, missing };
}

function strokesOf(hop: Hop, spots: Map<string, Spot | null>, ink: string | undefined): Stroke[] {
  const from = spots.get(hop.from);
  const to = spots.get(hop.to);
  const { leg } = hop;
  const path = leg?.path ? decodePath(leg.path) : from && to ? [from, to] : [];
  if (path.length < 2) return [];
  if (ink) return [{ path, color: ink, dotted: !leg, weight: 4 }];
  if (!leg) return [{ path, color: UNDECIDED, dotted: true, weight: 3 }];
  const rides = (leg.steps ?? []).flatMap((step) => (step.kind === "ride" && step.path ? [{ path: decodePath(step.path), color: step.color }] : []));
  if (leg.mode === "transit" && rides.length) {
    return [
      { path, color: WALK_GRAY, dotted: true, weight: 3 },
      ...rides.map((ride) => ({ path: ride.path, color: ride.color ?? MODE_COLORS.transit, dotted: false, weight: 5 })),
    ];
  }
  return [{ path, color: MODE_COLORS[leg.mode], dotted: leg.mode === "walk", weight: 5 }];
}

const SHAPES: Record<Mark["kind"], string> = {
  stop: "h-[30px] w-[30px] rounded-full border-2 border-white bg-coral text-ink",
  base: "h-7 w-7 rounded-md border-2 border-ink bg-white text-ink",
  candidate: "h-[30px] w-[30px] rounded-full border-2 border-forest bg-white text-forest",
  pick: "h-[30px] w-[30px] rounded-full border-2 border-white bg-forest text-white",
};

function markElement(mark: Mark): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", mark.title);
  element.title = mark.title;
  element.textContent = mark.text;
  element.className = `absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center text-sm font-bold shadow-md ${SHAPES[mark.kind]}`;
  if (mark.color) {
    element.style.background = mark.color;
    element.style.color = "#fff";
  }
  return element;
}

export function drawMark(map: google.maps.Map, mark: Mark): () => void {
  const element = markElement(mark);
  const overlay = new google.maps.OverlayView();
  overlay.onAdd = () => {
    overlay.getPanes()?.overlayMouseTarget.append(element);
  };
  overlay.draw = () => {
    const point = overlay.getProjection()?.fromLatLngToDivPixel(new google.maps.LatLng(mark.lat, mark.lng));
    if (!point) return;
    element.style.left = `${point.x}px`;
    element.style.top = `${point.y}px`;
  };
  overlay.onRemove = () => element.remove();
  overlay.setMap(map);
  return () => overlay.setMap(null);
}

export function drawStroke(map: google.maps.Map, stroke: Stroke, focus: boolean): () => void {
  const weight = focus ? stroke.weight + 2 : stroke.weight;
  const base = { map, path: stroke.path, clickable: false };
  const lines = [new google.maps.Polyline({
    ...base, strokeColor: stroke.color, strokeWeight: weight, strokeOpacity: stroke.dotted ? 0 : focus ? 1 : 0.95, zIndex: 2,
    icons: stroke.dotted
      ? [{
        icon: {
          path: google.maps.SymbolPath.CIRCLE, scale: weight / 1.8, fillColor: stroke.color, fillOpacity: 1,
          strokeColor: "#FFFFFF", strokeOpacity: focus ? 1 : 0, strokeWeight: 1.5,
        },
        offset: "0", repeat: focus ? "14px" : "11px",
      }]
      : undefined,
  })];
  if (focus && !stroke.dotted) {
    lines.push(new google.maps.Polyline({ ...base, strokeColor: "#FFFFFF", strokeWeight: weight + 5, strokeOpacity: 1, zIndex: 1 }));
  }
  return () => lines.forEach((line) => line.setMap(null));
}
