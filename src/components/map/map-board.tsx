"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { drawMark, drawStroke, scene, type Mark, type Spot } from "@/components/map/draw";
import { FOCUS_STYLES, useMapFocus } from "@/components/map/focus";
import { liveMap, onMapFailure } from "@/components/map/loader";
import { dayColor, MODE_COLORS } from "@/components/plan/colors";
import { RouteBoard, type MapProblem } from "@/components/plan/route-board";
import type { DayPlan } from "@/lib/timeline";
import { cx } from "@/lib/cx";
import { MODE_NAMES, MODES } from "@/lib/trip-view";

const EMPTY: Mark[] = [];

function legendOf(days: DayPlan[], single: boolean) {
  if (!single) return days.filter((day) => day.nodes.length).map((day) => ({ name: `${day.index}일차`, color: dayColor(day.index) }));
  const used = new Set(days.flatMap((day) => [...day.nodes.map((node) => node.hop), day.endHop].map((hop) => hop?.leg?.mode)));
  return MODES.filter((mode) => used.has(mode)).map((mode) => ({ name: MODE_NAMES[mode], color: MODE_COLORS[mode] }));
}

export function MapBoard({ days, single, share, candidates = EMPTY, onPick }: {
  days: DayPlan[];
  single: boolean;
  share?: string;
  candidates?: Mark[];
  onPick?: (spot: Spot) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [height, setHeight] = useState(0);
  const [problem, setProblem] = useState<MapProblem | null>(null);
  const [focus, setFocus] = useMapFocus();
  const drawing = useMemo(() => scene(days, single), [days, single]);
  const marks = useMemo(() => [...drawing.marks, ...candidates], [drawing, candidates]);
  const found = candidates.filter((mark) => mark.kind === "candidate");
  const area = (found.length ? found : drawing.marks).map((mark) => `${mark.lat},${mark.lng}`).sort().join("|");

  useEffect(() => onMapFailure(setProblem), []);

  useEffect(() => {
    let gone = false;
    let node: HTMLElement | null = null;
    liveMap(share).then((live) => {
      if (gone) return;
      node = live.node;
      box.current?.append(node);
      setMap(live.map);
    }).catch(() => undefined);
    return () => {
      gone = true;
      node?.remove();
    };
  }, [share]);

  useEffect(() => {
    if (!map) return;
    const undo = [...drawing.strokes.map((stroke) => drawStroke(map, stroke, focus)), ...marks.map((mark) => drawMark(map, mark))];
    return () => undo.forEach((clear) => clear());
  }, [map, drawing, marks, focus]);

  useEffect(() => {
    map?.setOptions({ styles: focus ? FOCUS_STYLES : [] });
  }, [map, focus]);

  useEffect(() => {
    if (!box.current) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(([entry]) => {
      clearTimeout(timer);
      timer = setTimeout(() => setHeight(Math.round(entry?.contentRect.height ?? 0)), 220);
    });
    observer.observe(box.current);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!map || !area || !height) return;
    const bounds = new google.maps.LatLngBounds();
    const spots = area.split("|").map((item) => item.split(",").map(Number) as [number, number]);
    for (const [lat, lng] of spots) bounds.extend({ lat, lng });
    if (new Set(spots.map(String)).size === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(15);
      return;
    }
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    map.fitBounds(bounds, wide ? 70 : { top: 84, bottom: 40, left: 36, right: 36 });
  }, [map, area, height]);

  useEffect(() => {
    if (!map || !onPick) return;
    const listener = map.addListener("click", (event: google.maps.MapMouseEvent) => {
      if (event.latLng) onPick({ lat: event.latLng.lat(), lng: event.latLng.lng() });
    });
    map.setOptions({ draggableCursor: "crosshair" });
    return () => {
      listener.remove();
      map.setOptions({ draggableCursor: null });
    };
  }, [map, onPick]);

  if (problem) return <RouteBoard days={days} single={single} problem={problem} />;
  const legend = legendOf(days, single);
  return (
    <div className="relative h-full bg-[#ECEDE7]">
      <div ref={box} role="region" aria-label="지도" className="h-[calc(100%-16px)] w-full lg:h-full" />
      {!map && <p role="status" className="absolute inset-0 flex items-center justify-center text-sm text-muted">지도를 불러오고 있어요</p>}
      {map && height > 100 && (
        <button
          type="button"
          aria-pressed={focus}
          onClick={() => setFocus(!focus)}
          className={cx("absolute bottom-10 right-3 flex h-11 items-center rounded-lg px-3.5 text-sm font-bold shadow-md lg:bottom-auto lg:right-4 lg:top-4 lg:h-10", focus ? "bg-forest text-white" : "bg-white text-ink")}
        >
          동선 강조
        </button>
      )}
      <div className="pointer-events-none absolute right-4 top-16 hidden flex-col items-end gap-2 lg:flex">
        {legend.length > 0 && (
          <ul aria-label="선 색" className="flex flex-wrap gap-3 rounded-lg bg-white px-3 py-2 text-xs text-body shadow">
            {legend.map((item) => <li key={item.name} className="flex items-center gap-1.5"><span className="h-1 w-4 rounded" style={{ background: item.color }} />{item.name}</li>)}
          </ul>
        )}
        {drawing.missing > 0 && <p className="rounded-lg bg-white px-3 py-2 text-xs text-body shadow">위치를 모르는 장소 {drawing.missing}곳은 지도에 없어요</p>}
      </div>
    </div>
  );
}
