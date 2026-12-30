"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { ErrorText } from "@/components/form/fields";
import { MapBoard } from "@/components/map/map-board";
import { DayTabs, type DayChoice } from "@/components/plan/day-tabs";
import { ReadOnlyHop } from "@/components/plan/hop-row";
import { PlanLayout } from "@/components/plan/plan-layout";
import { RouteBoard } from "@/components/plan/route-board";
import { DaySummaryBar } from "@/components/plan/summary";
import { TimelineList } from "@/components/plan/timeline-list";
import { TripOverview } from "@/components/plan/trip-overview";
import { Button, buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { shortDate } from "@/lib/dates";
import { buildTrip } from "@/lib/timeline";
import type { TripView } from "@/lib/trip-view";
import { requestJoin } from "@/server/share-actions";

type Viewer = "guest" | "stranger" | "pending";

const nothing = () => undefined;

export function SharedPlan({ token, view, owner, viewer, openDay, maps }: { maps: boolean; token: string; view: TripView; owner: string; viewer: Viewer; openDay: number }) {
  const router = useRouter();
  const [selected, setSelected] = useState<DayChoice>(openDay);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const days = useMemo(() => buildTrip(view), [view]);
  const day = selected === "all" ? null : days[selected - 1]!;
  const shown = useMemo(() => (day ? [day] : days), [day, days]);

  useEffect(() => {
    const check = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [router]);

  const join = viewer === "guest" ? (
    <Link href={`/login?next=${encodeURIComponent(`/t/${token}`)}`} className={buttonClass("primary", "md", "max-lg:!h-12 max-lg:w-full")}>로그인하고 참여 요청</Link>
  ) : viewer === "stranger" ? (
    <Button
      tone="primary"
      className="max-lg:!h-12 max-lg:w-full"
      disabled={pending}
      onClick={() => startTransition(async () => {
        const result = await requestJoin(token);
        if (!result.ok) setError(result.error);
      })}
    >
      참여 요청 보내기
    </Button>
  ) : (
    <p role="status" className="rounded-[10px] bg-hair px-4 py-2.5 text-center text-sm font-bold text-body">{owner}님의 승인을 기다리고 있어요</p>
  );

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <header className="absolute inset-x-3 top-3 z-20 flex h-[54px] items-center gap-3 rounded-[10px] bg-white px-4 shadow-md lg:static lg:h-14 lg:shrink-0 lg:rounded-none lg:border-b lg:border-line lg:px-5 lg:shadow-none">
        <Link href="/" className="mr-3 hidden text-lg font-bold lg:block">짐싸</Link>
        <div className="min-w-0 flex-1 lg:flex lg:items-baseline lg:gap-2.5">
          <p className="truncate text-[15px] font-bold">{view.title}</p>
          <p className="truncate text-xs text-muted lg:text-[13px]">
            <span className="lg:hidden">{owner}님이 공유 · </span>{shortDate(view.startsOn)} – {shortDate(view.endsOn)}<span className="max-lg:hidden"> · {view.length}</span>
          </p>
        </div>
        <span className="rounded bg-hair px-2 py-1 text-xs text-muted lg:hidden">보기 전용</span>
        <span className="hidden text-[13px] text-muted lg:block">{owner}님이 공유한 여행</span>
        <div className="hidden lg:block">{join}</div>
      </header>
      <div className="min-h-0 flex-1">
        <PlanLayout
          title={view.title}
          board={maps ? <MapBoard days={shown} single={Boolean(day)} share={token} /> : <RouteBoard days={shown} single={Boolean(day)} />}
          panel={(
            <>
              <p className="hidden items-center gap-2.5 border-b border-sun/60 bg-note px-5 py-3 text-[13px] lg:flex"><Icon name="lock" size={14} className="text-taxi" />보기 전용이에요. 숙소 위치와 항공편은 일행에게만 보여요.</p>
              <DayTabs days={days} selected={selected} onSelect={setSelected} />
              <div id="day-panel" role="tabpanel" aria-labelledby={`day-tab-${selected}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {day ? (
                  <TimelineList key={day.index} day={day} readOnly renderHop={(hop) => <ReadOnlyHop key={`${hop.from}>${hop.to}`} hop={hop} view={view} />} onReorder={nothing} onStay={nothing} onEdit={nothing} />
                ) : (
                  <TripOverview days={days} onSelect={setSelected} />
                )}
              </div>
              {day && <DaySummaryBar day={day} rates={view.rates} display={view.moneyDisplay} />}
            </>
          )}
        />
      </div>
      <div className="shrink-0 border-t border-line bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
        {viewer !== "pending" && <p className="mb-2 text-[13px] text-body">함께 고치려면 {viewer === "guest" && "로그인하고 "}참여를 요청하세요.</p>}
        {join}
      </div>
      {error && <div className="fixed inset-x-0 bottom-32 z-30 mx-auto w-fit rounded-[10px] bg-white px-4 py-3 shadow-lg"><ErrorText>{error}</ErrorText></div>}
    </div>
  );
}
