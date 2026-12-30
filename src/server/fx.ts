import "server-only";
import { z } from "zod";
import { CURRENCIES } from "@/lib/countries";
import { addDays, todayIn } from "@/lib/dates";
import { env } from "@/lib/env";
import { serviceDb } from "@/lib/supabase/server";

export type Rate = { rate: number; date: string };

const Primary = z.object({ date: z.string() }).catchall(z.unknown());
const Backup = z.object({ date: z.string(), rates: z.object({ KRW: z.number().positive() }) });

async function fetchJson(url: string): Promise<unknown> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000), next: { revalidate: 21_600 } });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

async function fromPrimary(currency: string, version: string): Promise<Rate | null> {
  const code = currency.toLowerCase();
  const parsed = Primary.safeParse(
    await fetchJson(`${env().FX_API_BASE}/@fawazahmed0/currency-api@${version}/v1/currencies/${code}.min.json`),
  );
  if (!parsed.success) return null;
  const table = z.object({ krw: z.number().positive() }).safeParse(parsed.data[code]);
  return table.success ? { rate: table.data.krw, date: parsed.data.date } : null;
}

async function fromBackup(currency: string, date: string): Promise<Rate | null> {
  if (env().FX_API_BASE !== "https://cdn.jsdelivr.net/npm") return null;
  const parsed = Backup.safeParse(await fetchJson(`https://api.frankfurter.dev/v1/${date}?base=${currency}&symbols=KRW`));
  return parsed.success ? { rate: parsed.data.rates.KRW, date: parsed.data.date } : null;
}

export async function rateOn(currency: string, wanted: string): Promise<Rate | null> {
  if (currency === "KRW") return { rate: 1, date: wanted };
  if (!CURRENCIES[currency]) return null;
  const today = todayIn("Asia/Seoul");
  const date = wanted > today ? today : wanted;
  const db = serviceDb();
  if (db) {
    const saved = await db.from("fx_rates").select("krw_rate").eq("currency", currency).eq("rate_date", date).maybeSingle();
    if (saved.data) return { rate: saved.data.krw_rate, date };
  }
  const found =
    (await fromPrimary(currency, date)) ??
    (await fromPrimary(currency, addDays(date, -1))) ??
    (await fromBackup(currency, date));
  if (found && db) {
    await db.from("fx_rates").upsert({ currency, rate_date: found.date, krw_rate: found.rate }, { ignoreDuplicates: true });
  }
  if (found) return found;
  if (!db) return null;
  const nearest = await db
    .from("fx_rates").select("krw_rate, rate_date").eq("currency", currency)
    .lte("rate_date", date).gte("rate_date", addDays(date, -10)).order("rate_date", { ascending: false }).limit(1).maybeSingle();
  return nearest.data ? { rate: nearest.data.krw_rate, date: nearest.data.rate_date } : null;
}

export async function latestRates(currencies: Iterable<string>): Promise<Record<string, number>> {
  const today = todayIn("Asia/Seoul");
  const entries = await Promise.all(
    [...new Set(currencies)].map(async (currency) => [currency, (await rateOn(currency, today))?.rate] as const),
  );
  return Object.fromEntries(entries.filter((entry): entry is [string, number] => entry[1] !== undefined));
}
