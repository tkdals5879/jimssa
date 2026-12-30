const BASE = "https://jimssa.invalid";
const ALLOWED = /^\/(trips|t)(\/|$)/;

export function safeNext(value: unknown): string {
  if (typeof value !== "string" || value.length > 300 || !value.startsWith("/")) return "/trips";
  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE || !ALLOWED.test(url.pathname)) return "/trips";
    return url.pathname + url.search;
  } catch {
    return "/trips";
  }
}
