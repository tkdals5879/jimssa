"use client";

import { Stepper } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";
import { duration } from "@/lib/dates";

const PRESETS = [30, 60, 90, 120, 180];

export function StayEditor({ title, value, onChange, onClose }: { title: string; value: number; onChange: (minutes: number) => void; onClose: () => void }) {
  return (
    <div role="group" aria-label={`${title} 체류 시간 바꾸기`} className="mt-2 flex flex-col gap-2.5 rounded-lg bg-canvas p-2.5">
      <div className="flex items-center justify-between">
        <Stepper
          wide
          label="체류 시간"
          text={duration(value)}
          onMinus={() => onChange(Math.max(10, value - 10))}
          onPlus={() => onChange(Math.min(900, value + 10))}
          minusDisabled={value <= 10}
          plusDisabled={value >= 900}
        />
        <Button size="sm" tone="dark" onClick={onClose}>완료</Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((minutes) => (
          <button
            key={minutes}
            type="button"
            aria-pressed={minutes === value}
            onClick={() => onChange(minutes)}
            className={cx("h-8 rounded-lg border px-2.5 text-xs", minutes === value ? "border-forest bg-forest font-bold text-white" : "border-edge bg-white hover:bg-hair")}
          >
            {duration(minutes)}
          </button>
        ))}
      </div>
    </div>
  );
}
