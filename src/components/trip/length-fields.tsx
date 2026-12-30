"use client";

import { useState } from "react";
import { Stepper } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import type { TripLength } from "@/lib/nights";

export function LengthFields({ range, auto, nights, days, onChange }: {
  range: string;
  auto: TripLength;
  nights: number | null;
  days: number | null;
  onChange: (nights: number | null, days: number | null) => void;
}) {
  const [editing, setEditing] = useState(nights !== null || days !== null);
  const shownNights = nights ?? auto.nights;
  const shownDays = days ?? auto.days;
  return (
    <div className="rounded-xl bg-forest-soft p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted">{range}</p>
          <p className="mt-0.5 text-[22px] font-bold">
            {shownNights > 0 ? `${shownNights}박 ` : ""}{shownDays}일
            {auto.inflight > 0 && <span className="ml-1.5 text-[15px] font-normal text-muted">(기내 {auto.inflight}박)</span>}
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            if (editing) onChange(null, null);
            setEditing(!editing);
          }}
        >
          {editing ? "자동 계산으로" : "직접 고치기"}
        </Button>
      </div>
      {editing && (
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-3">
          <Stepper
            label="박"
            text={`${shownNights}박`}
            onMinus={() => onChange(shownNights - 1, days)}
            onPlus={() => onChange(shownNights + 1, days)}
            minusDisabled={shownNights <= 0}
            plusDisabled={shownNights >= 90}
          />
          <Stepper
            label="일"
            text={`${shownDays}일`}
            onMinus={() => onChange(nights, shownDays - 1)}
            onPlus={() => onChange(nights, shownDays + 1)}
            minusDisabled={shownDays <= 1}
            plusDisabled={shownDays >= 91}
          />
          <p className="w-full text-xs text-muted">화면에 보이는 숫자만 바뀌고, 일정 날짜는 항공편 그대로예요.</p>
        </div>
      )}
    </div>
  );
}
