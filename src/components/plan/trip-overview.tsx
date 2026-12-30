import { dayColor } from "@/components/plan/colors";
import { Icon } from "@/components/ui/icon";
import { clock, duration } from "@/lib/dates";
import type { DayPlan } from "@/lib/timeline";

export function TripOverview({ days, onSelect }: { days: DayPlan[]; onSelect: (day: number) => void }) {
  return (
    <ul className="divide-y divide-hair px-3.5 lg:px-5">
      {days.map((day) => (
        <li key={day.index}>
          <button type="button" onClick={() => onSelect(day.index)} className="flex w-full items-start gap-3 py-3.5 text-left">
            <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dayColor(day.index) }} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">
                {day.index}일차 <span className="text-[13px] font-normal text-muted">{day.label}</span>
              </span>
              <span className="mt-1 block text-[13px] leading-relaxed text-body">
                {day.nodes.length ? day.nodes.map((node) => node.stop.title).join(" · ") : day.flightOnly ? "비행기로 이동" : "아직 넣은 장소가 없어요"}
              </span>
              {day.nodes.length > 0 && (
                <span className="mt-1 block text-xs text-muted">
                  {clock(day.startAt)} 출발 · 체류 {duration(day.summary.stayMin)} · 이동 {duration(day.summary.moveMin)}
                  {day.summary.undecided > 0 && ` + 미정 ${day.summary.undecided}구간`}
                  {day.summary.warnings > 0 && <b className="text-alert"> · 경고 {day.summary.warnings}</b>}
                </span>
              )}
            </span>
            <Icon name="next" className="mt-1 text-muted" />
          </button>
        </li>
      ))}
    </ul>
  );
}
