"use client";

import { useState } from "react";
import { TimeInput } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { clock, toMinutes } from "@/lib/dates";
import type { DayPlan } from "@/lib/timeline";

export function StartTimePanel({ day, onSave, onClose }: { day: DayPlan; onSave: (minutes: number) => void; onClose: () => void }) {
  const [value, setValue] = useState(clock(day.startAt));
  const [error, setError] = useState("");
  const save = (minutes: number) => {
    if (minutes < day.earliest) {
      setError(`착륙과 공항 여유시간 때문에 ${clock(day.earliest)}부터 출발할 수 있어요.`);
      return;
    }
    onSave(minutes);
    onClose();
  };
  return (
    <form
      aria-label={`${day.index}일차 출발 시간`}
      className="border-b border-line bg-forest-soft px-3.5 py-3 lg:px-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (value) save(toMinutes(value));
      }}
    >
      <p className="mb-2 text-[13px] font-bold">{day.index}일차에 몇 시에 출발하나요?</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <TimeInput label="출발 시간" value={value} onChange={setValue} className="h-10" />
        {[480, 540, 600].filter((minutes) => minutes >= day.earliest).map((minutes) => (
          <Button key={minutes} size="sm" onClick={() => save(minutes)}>{clock(minutes)}</Button>
        ))}
        <Button type="submit" tone="dark" size="sm" className="ml-auto">저장</Button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
    </form>
  );
}
