"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { AddStop, type NewStop } from "@/components/plan/add-stop";
import { DayTabs, type DayChoice } from "@/components/plan/day-tabs";
import { HopRow } from "@/components/plan/hop-row";
import { RouteBoard } from "@/components/plan/route-board";
import { StartTimePanel } from "@/components/plan/start-time";
import { StopDialog, type StopEdit } from "@/components/plan/stop-dialog";
import { DaySummaryBar } from "@/components/plan/summary";
import { TimelineList } from "@/components/plan/timeline-list";
import { TripOverview } from "@/components/plan/trip-overview";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Toast } from "@/components/ui/toast";
import { useSavingGuard } from "@/components/use-saving-guard";
import { cx } from "@/lib/cx";
import { clock } from "@/lib/dates";
import { buildTrip } from "@/lib/timeline";
import type { StopView, TripView } from "@/lib/trip-view";
import { addStop, arrangeDay, removeStop, setDayStart, updateStop } from "@/server/plan-actions";

type Change =
  | { type: "arrange"; day: number; ids: string[] }
  | { type: "stop"; id: string; patch: Partial<StopView> }
  | { type: "remove"; id: string }
  | { type: "start"; day: number; minutes: number };

function applyChange(view: TripView, change: Change): TripView {
  if (change.type === "start") return { ...view, dayStarts: { ...view.dayStarts, [change.day]: change.minutes } };
  if (change.type === "remove") return { ...view, stops: view.stops.filter((stop) => stop.id !== change.id) };
  if (change.type === "stop") {
    return { ...view, stops: view.stops.map((stop) => (stop.id === change.id ? { ...stop, ...change.patch } : stop)) };
  }
  const moved = change.ids.flatMap((id) => view.stops.find((stop) => stop.id === id) ?? []);
  return {
    ...view,
    stops: [
      ...view.stops.filter((stop) => !change.ids.includes(stop.id)),
      ...moved.map((stop) => ({ ...stop, day_index: change.day })),
    ],
  };
}

type Outcome = { ok: true; data: unknown } | { ok: false; error: string };

export function PlanView({ tripId, view: saved, openDay, google }: { tripId: string; view: TripView; openDay: number; google: boolean }) {
  const params = useSearchParams();
  const [view, change] = useOptimistic(saved, applyChange);
  const [pending, startTransition] = useTransition();
  useSavingGuard(pending);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [timing, setTiming] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const swipe = useRef<number | null>(null);
  const clearMessage = useCallback(() => setMessage(null), []);

  const days = useMemo(() => buildTrip(view), [view]);
  const wanted = params.get("day");
  const selected: DayChoice = wanted === "all" ? "all" : (days.find((day) => String(day.index) === wanted)?.index ?? openDay);
  const day = selected === "all" ? null : days[selected - 1]!;
  const editingStop = view.stops.find((stop) => stop.id === editing);

  const select = (choice: DayChoice) => {
    const next = new URLSearchParams(params);
    next.set("day", String(choice));
    window.history.replaceState(null, "", `?${next}`);
    setAdding(false);
    setTiming(false);
  };

  const run = (work: () => Promise<Outcome>, optimistic?: Change, done?: () => void) =>
    startTransition(async () => {
      if (optimistic) change(optimistic);
      const result = await work().catch(() => ({ ok: false as const, error: "인터넷 연결을 확인하고 다시 시도해 주세요." }));
      if (result.ok) done?.();
      else setMessage(result.error);
    });

  const add = (stop: NewStop) => {
    if (!day) return;
    run(() => addStop(tripId, day.index, stop), undefined, () => {
      setAdding(false);
      setQuery("");
    });
  };

  const save = (stop: StopView, edit: StopEdit) => {
    const { day: target, ...patch } = edit;
    startTransition(async () => {
      change({ type: "stop", id: stop.id, patch });
      const targetIds = view.stops.filter((item) => item.day_index === target && item.id !== stop.id).map((item) => item.id);
      if (target !== stop.day_index) change({ type: "arrange", day: target, ids: [...targetIds, stop.id] });
      const saveResult = await updateStop(stop.id, patch);
      const moveResult = saveResult.ok && target !== stop.day_index ? await arrangeDay(tripId, target, [...targetIds, stop.id]) : saveResult;
      if (!moveResult.ok) setMessage(moveResult.error);
      else if (target !== stop.day_index) setMessage(`${edit.title}, ${target}일차로 옮겼어요.`);
    });
  };

  const panel = (
    <>
      <DayTabs days={days} selected={selected} onSelect={select} />
      {day && !adding && (
        <>
          {!day.flightOnly && (
            <form
              className="flex shrink-0 gap-1.5 border-b border-line px-3.5 py-2.5 lg:px-5"
              onSubmit={(event) => {
                event.preventDefault();
                setTiming(false);
                setAdding(true);
              }}
            >
              <div className="relative min-w-0 flex-1">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={14} />
                <input
                  aria-label={`${day.index}일차에 장소 추가`}
                  placeholder="장소 이름이나 주소"
                  value={query}
                  maxLength={80}
                  autoComplete="off"
                  onChange={(event) => setQuery(event.target.value)}
                  className="h-10 w-full rounded-lg border border-edge bg-white pl-8 pr-2 !text-[14px] text-ink placeholder:text-faint max-lg:!text-[16px]"
                />
              </div>
              <Button aria-expanded={timing} aria-label={`출발 시간 ${clock(day.startAt)}, 바꾸기`} className="!px-2.5" onClick={() => setTiming(!timing)}>
                <Icon name="clock" size={14} />{clock(day.startAt)}
              </Button>
              <Button type="submit" tone="primary">추가</Button>
            </form>
          )}
          {timing && (
            <StartTimePanel
              key={day.index}
              day={day}
              onClose={() => setTiming(false)}
              onSave={(minutes) => run(() => setDayStart(tripId, day.index, minutes), { type: "start", day: day.index, minutes })}
            />
          )}
        </>
      )}
      {day && adding ? (
        <AddStop key={day.index} day={day} initial={query} pending={pending} onAdd={add} onClose={() => setAdding(false)} />
      ) : (
        <div id="day-panel" role="tabpanel" aria-labelledby={`day-tab-${selected}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {day ? (
            <TimelineList
              key={day.index}
              day={day}
              readOnly={false}
              renderHop={(hop) => (
                <HopRow key={`${hop.from}>${hop.to}`} hop={hop} tripId={tripId} day={day.index} view={view} google={google} onMessage={setMessage} />
              )}
              onReorder={(ids) => run(() => arrangeDay(tripId, day.index, ids), { type: "arrange", day: day.index, ids })}
              onStay={(id, minutes) => run(() => updateStop(id, { stay_min: minutes }), { type: "stop", id, patch: { stay_min: minutes } })}
              onEdit={setEditing}
            />
          ) : (
            <TripOverview days={days} onSelect={select} />
          )}
        </div>
      )}
      {day && !adding && <DaySummaryBar day={day} rates={view.rates} display={view.moneyDisplay} />}
    </>
  );

  return (
    <div className="flex h-full flex-col lg:flex-row-reverse">
      <h1 className="sr-only">{view.title} 일정</h1>
      <section aria-label="동선" className={cx("shrink-0 transition-[height] duration-200 lg:h-full lg:min-w-0 lg:flex-1", expanded || adding ? "h-[78px]" : "h-[256px]")}>
        <RouteBoard days={day ? [day] : days} single={Boolean(day)} />
      </section>
      <div className="relative z-10 -mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-4px_16px_rgb(0_0_0/0.08)] lg:mt-0 lg:w-[460px] lg:flex-none lg:rounded-none lg:border-r lg:border-line lg:shadow-none">
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? "지도 보기" : "일정 크게 보기"}
          onClick={() => setExpanded(!expanded)}
          onTouchStart={(event) => {
            swipe.current = event.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(event) => {
            const moved = (event.changedTouches[0]?.clientY ?? 0) - (swipe.current ?? 0);
            if (Math.abs(moved) < 24) return;
            event.preventDefault();
            setExpanded(moved < 0);
          }}
          className="flex h-5 w-full shrink-0 touch-none items-center justify-center lg:hidden"
        >
          <span className="h-1 w-10 rounded-full bg-edge" />
        </button>
        {panel}
      </div>
      {editingStop && (
        <StopDialog
          key={editingStop.id}
          stop={editingStop}
          days={days.filter((item) => !item.flightOnly || item.index === editingStop.day_index)}
          onClose={() => setEditing(null)}
          onSave={(edit) => save(editingStop, edit)}
          onRemove={() => run(() => removeStop(editingStop.id), { type: "remove", id: editingStop.id })}
        />
      )}
      <Toast text={message} onDone={clearMessage} />
    </div>
  );
}
