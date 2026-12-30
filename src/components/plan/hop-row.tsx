"use client";

import { duration } from "@/lib/dates";
import { withParticle } from "@/lib/korean";
import type { Hop } from "@/lib/timeline";
import { MODE_NAMES } from "@/lib/trip-view";

export function HopRow({ hop }: { hop: Hop }) {
  return (
    <div className="ml-3.5 border-l-2 border-dotted border-faint py-3.5 pl-4 text-[13px]">
      <p className="font-bold">{withParticle(hop.toTitle, "으로", "로")} 이동</p>
      <p className="mt-1 text-muted">
        {hop.leg ? `${MODE_NAMES[hop.leg.mode]} ${duration(hop.leg.duration_min)}` : "이동수단을 고르면 다음 시각이 계산돼요."}
      </p>
    </div>
  );
}
