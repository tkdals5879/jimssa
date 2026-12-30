import type { CookieOptions } from "@supabase/ssr";

export function sessionCookieOptions(siteUrl: string | undefined): CookieOptions {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: siteUrl?.startsWith("https://") ?? true,
  };
}
