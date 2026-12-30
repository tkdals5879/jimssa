import "server-only";
import { z } from "zod";

const schema = z.object({
  SITE_URL: z.url({ protocol: /^https?$/ }),
  SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().optional().transform((value) => value || undefined),
  FX_API_BASE: z.url().default("https://cdn.jsdelivr.net/npm"),
  GOOGLE_API_BASE: z.url().optional(),
  GOOGLE_DAILY_LIMIT: z.coerce.number().int().min(0).max(100_000).default(90),
  GOOGLE_MAPS_SERVER_KEY: z.string().optional().transform((value) => value || undefined),
  GOOGLE_MAPS_BROWSER_KEY: z.string().optional().transform((value) => value || undefined),
});

let cached: z.infer<typeof schema> | undefined;

export function env() {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`환경 변수를 확인해 주세요: ${names}`);
  }
  cached = parsed.data;
  return cached;
}
