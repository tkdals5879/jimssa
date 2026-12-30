"use client";

import { useSyncExternalStore } from "react";

const KEY = "jimssa-map-focus";
const listeners = new Set<() => void>();
let chosen: boolean | null = null;

function read(): boolean {
  if (chosen !== null) return chosen;
  try {
    chosen = window.localStorage.getItem(KEY) === "1";
  } catch {
    chosen = false;
  }
  return chosen;
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

function change(next: boolean) {
  chosen = next;
  try {
    window.localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    chosen = next;
  }
  for (const notify of listeners) notify();
}

export function useMapFocus(): [boolean, (next: boolean) => void] {
  return [useSyncExternalStore(subscribe, read, () => false), change];
}

export const FOCUS_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#F4F5F3" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8A9190" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#F4F5F3" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "administrative.land_parcel", stylers: [{ visibility: "off" }] },
  { featureType: "administrative.neighborhood", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#E3E6E3" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#D8DCD9" }] },
  { featureType: "road", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "transit.station", elementType: "labels.text", stylers: [{ visibility: "on" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#DCE5E8" }] },
];
