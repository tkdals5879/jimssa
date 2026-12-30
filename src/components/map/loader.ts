"use client";

import type { MapProblem } from "@/components/plan/route-board";

type Live = { node: HTMLDivElement; map: google.maps.Map };
type MapWindow = Window & { jimssaMapReady?: () => void; gm_authFailure?: () => void };

let loading: Promise<Live> | null = null;
let broken: MapProblem | null = null;
const watchers = new Set<(problem: MapProblem) => void>();

class MapError extends Error {
  constructor(readonly problem: MapProblem) {
    super(problem);
  }
}

function fail(problem: MapProblem) {
  broken ??= problem;
  for (const notify of watchers) notify(broken);
}

export function onMapFailure(notify: (problem: MapProblem) => void) {
  watchers.add(notify);
  if (broken) notify(broken);
  return () => {
    watchers.delete(notify);
  };
}

async function start(share: string | undefined): Promise<Live> {
  const response = await fetch(`/api/map${share ? `?t=${encodeURIComponent(share)}` : ""}`, { method: "POST", cache: "no-store" });
  if (!response.ok) throw new MapError(response.status === 429 ? "limit" : response.status === 404 ? "off" : "load");
  const { src } = (await response.json()) as { src: string };
  const page = window as MapWindow;
  const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? "";
  const style = document.createElement("style");
  style.nonce = nonce;
  style.setAttribute("nonce", nonce);
  document.head.append(style);
  await new Promise<void>((resolve, reject) => {
    page.jimssaMapReady = resolve;
    page.gm_authFailure = () => fail("key");
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.nonce = nonce;
    script.onerror = () => reject(new Error("map script"));
    document.head.append(script);
    setTimeout(() => reject(new Error("map timeout")), 15_000);
  });
  await google.maps.importLibrary("maps");
  const node = document.createElement("div");
  node.className = "h-full w-full";
  const map = new google.maps.Map(node, {
    center: { lat: 35, lng: 135 }, zoom: 5, gestureHandling: "greedy", clickableIcons: false, disableDefaultUI: true,
    zoomControl: window.matchMedia("(min-width: 1024px)").matches, backgroundColor: "#ECEDE7",
  });
  return { node, map };
}

export function liveMap(share?: string): Promise<Live> {
  loading ??= start(share).catch((error) => {
    fail(error instanceof MapError ? error.problem : "load");
    throw error;
  });
  return loading;
}
