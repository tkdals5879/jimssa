import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { duration } from "@/lib/dates";
import type { DayPlan } from "@/lib/timeline";

export function DaySummaryBar({ day, fare }: { day: DayPlan; fare: ReactNode }) {
  const { summary } = day;
  const total = summary.stayMin + summary.moveMin;
  if (summary.alert) {
    return (
      <section aria-label={`${day.index}일차 요약`} className="shrink-0 bg-warn px-3.5 py-3 text-[13px] text-white lg:px-5">
        <div className="flex justify-between gap-3">
          <b className="text-sun">{day.index}일차 요약 · 방문 {summary.visits}곳 · 경고 {summary.warnings}</b>
          {summary.activeMin !== null && <span>{day.leaveBy !== null ? "공항 이동 전까지 " : "밖에 있는 시간 "}{duration(summary.activeMin)}</span>}
        </div>
        <p role="status" className="mt-1.5 leading-relaxed text-[#FBE9DD]">{summary.alert}</p>
      </section>
    );
  }
  return (
    <section aria-label={`${day.index}일차 요약`} className="shrink-0 bg-forest px-3.5 py-3 text-[13px] text-white lg:px-5">
      <div className="flex items-baseline justify-between gap-3">
        <b className="text-sun">
          {day.index}일차 요약 · 방문 {summary.visits}곳{summary.warnings > 0 && ` · 경고 ${summary.warnings}`}
        </b>
        {total ? fare : <span>체류·이동 0분</span>}
      </div>
      {total ? (
        <>
          <div aria-hidden="true" className="my-2 flex h-1.5 overflow-hidden rounded-full bg-[#8FB3A3]">
            <span className="bg-sun" style={{ width: `${(summary.stayMin / total) * 100}%` }} />
          </div>
          <div className="flex justify-between gap-3">
            <span>체류 <b>{duration(summary.stayMin)}</b></span>
            <span>
              이동 <b>{duration(summary.moveMin)}</b>
              {summary.undecided > 0 && <span className={cx("text-sun")}> + 미정 {summary.undecided}구간</span>}
            </span>
          </div>
        </>
      ) : (
        <p className="mt-1.5 text-[#D8E3DD]">장소를 넣으면 이동 시간과 교통비를 계산해요.</p>
      )}
    </section>
  );
}
