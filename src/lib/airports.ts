import { AIRPORT_ROWS } from "@/lib/airport-rows";
import { COUNTRIES, type Country } from "@/lib/countries";

export type Airport = {
  code: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  timeZone: string;
  english: string;
};

export const AIRPORTS: readonly Airport[] = AIRPORT_ROWS.map(
  ([code, name, city, country, lat, lng, timeZone, english]) => ({ code, name, city, country, lat, lng, timeZone, english }),
);

const BY_CODE = new Map(AIRPORTS.map((airport) => [airport.code, airport]));

export const HOME_AIRPORTS = AIRPORTS.filter((airport) => airport.country === "KR");

export function findAirport(code: string | null | undefined): Airport | undefined {
  return code ? BY_CODE.get(code) : undefined;
}

export function airport(code: string): Airport {
  const found = BY_CODE.get(code);
  if (!found) throw new Error("unknown airport");
  return found;
}

export function countryOf(code: string): Country {
  return COUNTRIES[airport(code).country] ?? { name: "", currency: "USD", voltage: "", plug: "" };
}

function normalize(value: string) {
  return value.normalize("NFC").toLowerCase().replace(/[\s·.\-]/g, "");
}

export function searchAirports(query: string, limit = 8): Airport[] {
  const term = normalize(query);
  if (!term) return [];
  const scored: { airport: Airport; score: number }[] = [];
  for (const item of AIRPORTS) {
    if (item.country === "KR") continue;
    const code = item.code.toLowerCase();
    const city = normalize(item.city);
    const country = normalize(COUNTRIES[item.country]?.name ?? "");
    const english = normalize(item.english);
    const score =
      code === term ? 0
      : city.startsWith(term) ? 1
      : english.startsWith(term) ? 2
      : country.startsWith(term) ? 3
      : normalize(item.name).includes(term) || (term.length > 1 && (city + english).includes(term)) ? 4
      : -1;
    if (score >= 0) scored.push({ airport: item, score });
  }
  return scored.sort((a, b) => a.score - b.score).slice(0, limit).map((entry) => entry.airport);
}

export function localCurrencies(airportIn: string, airportOut: string): string[] {
  return [...new Set([countryOf(airportIn).currency, countryOf(airportOut).currency])];
}
