import type { Mode } from "@/lib/trip-view";

export const DAY_COLORS = ["#1F56C2", "#C92A2A", "#2F9E44", "#7048E8", "#E8590C", "#0B7285", "#A61E4D", "#5C6B1F"];

export function dayColor(index: number): string {
  return DAY_COLORS[(index - 1) % DAY_COLORS.length] ?? "#1F56C2";
}

export const MODE_COLORS: Record<Mode, string> = { car: "#7048E8", walk: "#2F9E44", transit: "#1F56C2", taxi: "#B8860B" };
export const UNDECIDED = "#9AA0A6";
