import { duration } from "@/lib/dates";
import { moneyParts, type MoneyDisplay } from "@/lib/money";
import type { LegView } from "@/lib/trip-view";

function distance(meters: number) {
  return meters < 1000 ? `${meters}m` : `${(meters / 1000).toFixed(1)}km`;
}

export function LegLine({ leg, rates, display }: { leg: LegView; rates: Record<string, number>; display: MoneyDisplay }) {
  const detail = leg.mode === "transit" && leg.transfers !== null ? `환승 ${leg.transfers}회` : leg.distance_m ? distance(leg.distance_m) : null;
  const fare = leg.fare_amount && leg.fare_currency ? moneyParts(leg.fare_amount, leg.fare_currency, display, rates[leg.fare_currency]) : null;
  return (
    <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px] text-body">
      <span>
        총 <b className="text-[15px] text-forest">{duration(leg.duration_min)}</b>
        {detail && <span className="text-muted"> · {detail}</span>}
      </span>
      {fare ? (
        <span>
          {leg.fare_source === "estimate" && "예상 "}
          <b className="text-[15px] text-forest">{fare.main}</b>
          {fare.sub && <span className="text-xs text-muted"> ({fare.sub})</span>}
        </span>
      ) : (
        <span className="text-muted">{leg.fare_source === "free" ? <b className="text-[15px] text-forest">무료</b> : "요금 정보 없음"}</span>
      )}
    </p>
  );
}
