"use client";

import { useId, useState } from "react";
import { ErrorText, INPUT, Label } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";
import { currencyName } from "@/lib/money";
import { MODE_NAMES, type LegView, type Mode } from "@/lib/trip-view";

export function ManualLeg({ mode, leg, currencies, pending, onSave, onClose }: {
  mode: Mode;
  leg: LegView | null;
  currencies: string[];
  pending: boolean;
  onSave: (input: { mode: Mode; duration_min: number; fare_amount: number | null; fare_currency: string }) => void;
  onClose: () => void;
}) {
  const id = useId();
  const same = leg?.mode === mode ? leg : null;
  const [hours, setHours] = useState(same && same.duration_min >= 60 ? String(Math.floor(same.duration_min / 60)) : "");
  const [minutes, setMinutes] = useState(same ? String(same.duration_min % 60) : "");
  const [fare, setFare] = useState(same?.fare_amount ? String(same.fare_amount) : "");
  const [currency, setCurrency] = useState(same?.fare_currency ?? currencies[0] ?? "KRW");
  const [error, setError] = useState("");
  const digits = (value: string) => value.replace(/\D/g, "").slice(0, 3);
  const choices = [...new Set([...currencies, currency, "KRW"])];

  return (
    <form
      aria-label={`${MODE_NAMES[mode]} 직접 입력`}
      className="mt-2 flex flex-col gap-2.5 rounded-lg bg-canvas p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const total = Number(hours || 0) * 60 + Number(minutes || 0);
        const amount = Number(fare.replace(/,/g, "") || 0);
        if (total < 1) setError("걸리는 시간을 적어 주세요.");
        else if (Number.isNaN(amount) || amount < 0) setError("금액은 숫자로 적어 주세요.");
        else onSave({ mode, duration_min: total, fare_amount: mode === "walk" || !amount ? null : amount, fare_currency: currency });
      }}
    >
      <div>
        <Label>{MODE_NAMES[mode]}로 걸리는 시간</Label>
        <div className="flex items-center gap-1.5 text-sm">
          <input aria-label="시간" inputMode="numeric" value={hours} onChange={(event) => setHours(digits(event.target.value))} className={cx(INPUT, "!h-10 !w-16 text-right")} />시간
          <input aria-label="분" inputMode="numeric" value={minutes} onChange={(event) => setMinutes(digits(event.target.value))} className={cx(INPUT, "!h-10 !w-16 text-right")} />분
        </div>
      </div>
      {mode !== "walk" && (
        <div>
          <Label htmlFor={id} hint="선택, 넣으면 정산에 들어가요">요금</Label>
          <div className="flex gap-1.5">
            <select aria-label="통화" value={currency} onChange={(event) => setCurrency(event.target.value)} className={cx(INPUT, "!h-10 !w-28")}>
              {choices.map((code) => <option key={code} value={code}>{currencyName(code)}</option>)}
            </select>
            <input id={id} inputMode="decimal" value={fare} onChange={(event) => setFare(event.target.value.replace(/[^\d.,]/g, "").slice(0, 14))} className={cx(INPUT, "!h-10 text-right")} />
          </div>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-1.5">
        <Button size="sm" onClick={onClose}>취소</Button>
        <Button size="sm" tone="dark" type="submit" disabled={pending}>저장</Button>
      </div>
    </form>
  );
}
