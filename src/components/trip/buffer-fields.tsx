"use client";

import { Stepper } from "@/components/form/fields";
import { clock, diffDays, duration, splitLocal } from "@/lib/dates";
import type { Flights } from "@/lib/nights";

function dayAndTime(flights: Flights, at: string, shift: number) {
  const moment = splitLocal(at);
  const total = moment.minutes + shift;
  const day = diffDays(splitLocal(flights.out_departs_at).date, moment.date) + 1 + Math.floor(total / 1440);
  return `${day}일차 ${clock(total)}`;
}

function Row({ label, detail, value, onChange }: { label: string; detail: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 text-sm">
        {label}
        <span className="block text-xs text-muted">{detail}</span>
      </div>
      <Stepper
        wide
        label={`${label} 여유시간`}
        text={value ? duration(value) : "없음"}
        onMinus={() => onChange(Math.max(0, value - 30))}
        onPlus={() => onChange(Math.min(360, value + 30))}
        minusDisabled={value <= 0}
        plusDisabled={value >= 360}
      />
    </div>
  );
}

export function BufferFields({ flights, arrival, departure, onArrival, onDeparture }: {
  flights: Flights;
  arrival: number;
  departure: number;
  onArrival: (value: number) => void;
  onDeparture: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Row
        label="착륙 후"
        detail={`입국심사·짐 찾기, ${dayAndTime(flights, flights.out_arrives_at, arrival)}부터 일정`}
        value={arrival}
        onChange={onArrival}
      />
      <Row
        label="출발 전"
        detail={`${dayAndTime(flights, flights.back_departs_at, -departure)}까지 공항 도착`}
        value={departure}
        onChange={onDeparture}
      />
    </div>
  );
}
