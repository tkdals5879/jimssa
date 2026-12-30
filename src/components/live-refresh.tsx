"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type Ticket = { url: string; key: string; token: string; expiresAt: number };

async function ticket(): Promise<Ticket | null> {
  const response = await fetch("/api/live", { cache: "no-store" }).catch(() => null);
  return response?.ok ? ((await response.json()) as Ticket) : null;
}

export function LiveRefresh({ tripId }: { tripId: string }) {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let tokenTimer: ReturnType<typeof setTimeout> | undefined;
    let hiddenAt = 0;
    let close = () => {};

    const refreshSoon = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => router.refresh(), 400);
    };

    const connect = async () => {
      const [first, { RealtimeClient }] = await Promise.all([ticket(), import("@supabase/realtime-js")]);
      if (!first || stopped) return;
      let current = first;
      const client = new RealtimeClient(first.url, { params: { apikey: first.key }, accessToken: async () => current.token });
      await client.setAuth();
      if (stopped) return;
      client.channel(`trip:${tripId}`, { config: { private: true } }).on("broadcast", { event: "changed" }, refreshSoon).subscribe();
      const renewLater = () => {
        const wait = Math.max(30_000, current.expiresAt * 1000 - Date.now() - 60_000);
        tokenTimer = setTimeout(async () => {
          const renewed = await ticket();
          if (stopped) return;
          if (renewed) {
            current = renewed;
            await client.setAuth();
          }
          renewLater();
        }, wait);
      };
      renewLater();
      close = () => {
        void client.removeAllChannels();
        void client.disconnect();
      };
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 30_000) refreshSoon();
    };

    connect().catch(() => undefined);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      clearTimeout(refreshTimer);
      clearTimeout(tokenTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      close();
    };
  }, [router, tripId]);

  return null;
}
