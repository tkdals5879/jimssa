import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp } from "@/lib/csp";
import { sessionCookieOptions } from "@/lib/supabase/cookies";

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === "development", realtimeUrl: url });

  const build = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    return NextResponse.next({ request: { headers } });
  };

  let response = build();
  const hasSession = request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"));
  if (url && key && hasSession && request.nextUrl.pathname !== "/auth/callback") {
    const options = sessionCookieOptions(process.env.SITE_URL);
    const db = createServerClient(url, key, {
      cookieOptions: options,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (items) => {
          for (const item of items) request.cookies.set(item.name, item.value);
          response = build();
          for (const item of items) response.cookies.set(item.name, item.value, { ...item.options, ...options });
          response.headers.set("Cache-Control", "private, no-store");
        },
      },
    });
    await db.auth.getClaims();
  }
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
