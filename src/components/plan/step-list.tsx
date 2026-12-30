import { Icon } from "@/components/ui/icon";
import { cx } from "@/lib/cx";
import type { Step } from "@/lib/trip-view";

export function StepList({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col gap-2 rounded-lg bg-canvas px-3 py-2.5 text-[13px]">
      {steps.map((step, index) => {
        const last = index === steps.length - 1;
        if (step.kind === "walk") {
          return (
            <li key={index} className={cx("flex items-center gap-2", last ? "text-ink" : "text-muted")}>
              <Icon name="walk" size={14} />
              <span className={cx(last && "font-bold")}>도보 {step.minutes}분</span>
              <span className="text-muted">{index === 0 ? "역까지" : last ? "하차 후 목적지까지" : "갈아타기"}</span>
            </li>
          );
        }
        return (
          <li key={index}>
            <span className="rounded px-1.5 py-0.5 text-xs font-bold" style={{ background: step.color ?? "#1F56C2", color: step.textColor ?? "#fff" }}>
              {step.line}
            </span>
            <b className="ml-2">{step.minutes}분</b>
            {step.stops ? <span className="text-muted"> ({step.stops}정거장)</span> : null}
            {step.from && step.to && <span className="mt-1 block text-body">{step.from} → {step.to}</span>}
          </li>
        );
      })}
    </ol>
  );
}
