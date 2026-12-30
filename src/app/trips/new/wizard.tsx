"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ErrorText, Stepper, TextField } from "@/components/form/fields";
import { BufferFields } from "@/components/trip/buffer-fields";
import { LengthFields } from "@/components/trip/length-fields";
import { AirportFields, FlightFields, LodgingFields } from "@/components/trip/schedule-fields";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { airport } from "@/lib/airports";
import { cx } from "@/lib/cx";
import { diffDays, rangeLabel, shortDate, splitLocal } from "@/lib/dates";
import { tripLength, type Flights } from "@/lib/nights";
import {
  activeLodgings, airportProblem, draftFlights, emptySchedule, flightDraftProblem, leavingAirport, lodgingProblem,
  schedulePayload, withLodgingDates, type ScheduleDraft,
} from "@/lib/schedule-draft";
import { defaultTitle } from "@/lib/trip-input";
import { createTrip } from "@/server/trip-actions";

type Draft = {
  schedule: ScheduleDraft;
  party: number;
  title: string;
  arrival: number;
  departure: number;
  nights: number | null;
  days: number | null;
};

const STORAGE = "jimssa:new-trip:2";
const STEPS = ["공항", "항공 일시", "인원", "숙소", "확인"] as const;
const HEADINGS = [
  ["어느 공항에 내리나요?", "여행지에 도착하는 공항을 골라요. 첫날 동선이 여기서 시작돼요."],
  ["비행기 시간을 알려주세요", ""],
  ["몇 명이서 가나요?", "인원은 나중에 바꿀 수 있어요."],
  ["어디서 묵나요?", "숙소 날짜로 몇 박인지 계산해요."],
  ["이렇게 만들까요?", "확인하고 나면 첫날과 마지막 날 동선이 자동으로 생겨요."],
] as const;

function initialDraft(): Draft {
  const blank = { schedule: emptySchedule(), party: 1, title: "", arrival: 60, departure: 120, nights: null, days: null };
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE) ?? "null") as Draft | null;
    return saved?.schedule?.lodgings?.length ? { ...blank, ...saved } : blank;
  } catch {
    return blank;
  }
}

function problemAt(step: number, draft: Draft): string | null {
  if (step === 1) return airportProblem(draft.schedule);
  if (step === 2) return flightDraftProblem(draft.schedule);
  if (step === 4) return lodgingProblem(draft.schedule);
  return null;
}

function flightLine(from: string, to: string) {
  const start = splitLocal(from);
  const end = splitLocal(to);
  return `${shortDate(start.date)} ${start.time} → ${start.date === end.date ? "" : `${shortDate(end.date)} `}${end.time}`;
}

function Confirm({ draft, flights, onChange }: { draft: Draft; flights: Flights; onChange: (patch: Partial<Draft>) => void }) {
  const stays = activeLodgings(draft.schedule);
  const arriving = airport(draft.schedule.airport_in);
  const leaving = airport(leavingAirport(draft.schedule));
  const rows = [
    ["공항", arriving === leaving ? `${arriving.city} ${arriving.code} 왕복` : `${arriving.city} ${arriving.code} 도착, ${leaving.city} ${leaving.code} 출발`],
    ["가는 편", flightLine(flights.out_departs_at, flights.out_arrives_at)],
    ["오는 편", flightLine(flights.back_departs_at, flights.back_arrives_at)],
    ["인원", `${draft.party}명`],
    ["숙소", stays.map((stay) => `${stay.title.trim()} ${diffDays(stay.check_in, stay.check_out)}박`).join(", ") || "아직 미정"],
  ];
  return (
    <div className="flex flex-col gap-5">
      <TextField label="여행 이름" maxLength={40} value={draft.title} onChange={(title) => onChange({ title })} />
      <LengthFields
        range={rangeLabel(flights.out_departs_at.slice(0, 10), flights.back_arrives_at.slice(0, 10))}
        auto={tripLength(flights, stays, draft.schedule.inflight)}
        nights={draft.nights}
        days={draft.days}
        onChange={(nights, days) => onChange({ nights, days })}
      />
      <dl className="divide-y divide-hair">
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-6 py-3 text-sm">
            <dt className="shrink-0 text-ink">{name}</dt>
            <dd className="text-right text-muted">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="buffers">
        <h2 id="buffers" className="mb-3 text-[15px] font-bold">공항 여유시간</h2>
        <BufferFields
          flights={flights}
          arrival={draft.arrival}
          departure={draft.departure}
          onArrival={(arrival) => onChange({ arrival })}
          onDeparture={(departure) => onChange({ departure })}
        />
      </section>
    </div>
  );
}

function Party({ party, me, onChange }: { party: number; me: string; onChange: (party: number) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between rounded-xl border border-line p-4">
        <span className="text-[15px] font-bold">여행 인원</span>
        <Stepper
          label="여행 인원"
          text={`${party}명`}
          onMinus={() => onChange(party - 1)}
          onPlus={() => onChange(party + 1)}
          minusDisabled={party <= 1}
          plusDisabled={party >= 20}
        />
      </div>
      <ul className="divide-y divide-hair">
        <li className="flex items-center gap-2.5 py-2.5 text-sm">
          <Avatar name={me} color={0} size={32} />
          <span className="flex-1 text-ink">{me} (나)</span>
          <span className="rounded bg-ok-soft px-2 py-1 text-xs font-bold">개설자</span>
        </li>
        {Array.from({ length: party - 1 }, (_, index) => (
          <li key={index} className="flex items-center gap-2.5 py-2.5 text-sm text-muted">
            <span className="h-8 w-8 rounded-full border border-dashed border-faint" />
            <span className="flex-1">일행 자리</span>
            <span className="text-xs">링크로 초대</span>
          </li>
        ))}
      </ul>
      {party > 1 && (
        <p className="flex gap-2.5 rounded-[10px] bg-note px-3 py-3 text-[13px] leading-relaxed text-body">
          <Icon name="link" className="mt-0.5 text-taxi" />
          <span>여행을 만든 뒤 <b>공유 링크</b>로 일행을 초대해요. 내가 승인한 사람이 정산 일행과 공용 물품 담당에 들어가요.</span>
        </p>
      )}
    </div>
  );
}

export default function Wizard({ me, google }: { me: string; google: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [draft, setDraft] = useState(initialDraft);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);

  const wanted = Math.min(5, Math.max(1, Number.parseInt(params.get("step") ?? "1", 10) || 1));
  let step = 1;
  while (step < wanted && !problemAt(step, draft)) step += 1;
  const flights = draftFlights(draft.schedule);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE, JSON.stringify(draft));
    } catch {
      return;
    }
  }, [draft]);

  const patch = (value: Partial<Draft>) => {
    setError(null);
    setDraft((current) => ({ ...current, ...value }));
  };
  const patchSchedule = (value: Partial<ScheduleDraft>) => {
    setError(null);
    setDraft((current) => ({ ...current, schedule: { ...current.schedule, ...value }, nights: null, days: null }));
  };

  const go = (target: number) => {
    setError(null);
    window.history.pushState(null, "", `/trips/new?step=${target}`);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => heading.current?.focus());
  };

  const submit = () =>
    startTransition(async () => {
      const result = await createTrip({
        ...schedulePayload(draft.schedule),
        title: draft.title,
        party_size: draft.party,
        arrival_buffer_min: draft.arrival,
        departure_buffer_min: draft.departure,
        nights_override: draft.nights,
        days_override: draft.days,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      sessionStorage.removeItem(STORAGE);
      router.replace(`/trips/${result.data}`);
    });

  const forward = () => {
    const problem = problemAt(step, draft);
    if (problem) {
      setError(problem);
      return;
    }
    if (step === 5) {
      if (draft.title.trim()) submit();
      else setError("여행 이름을 적어 주세요.");
      return;
    }
    if (step === 2) setDraft((current) => ({ ...current, schedule: withLodgingDates(current.schedule) }));
    if (step === 4 && !draft.title.trim()) {
      setDraft((current) => ({ ...current, title: defaultTitle(current.schedule.airport_in, leavingAirport(current.schedule)) }));
    }
    go(step + 1);
  };

  const [title, detail] = HEADINGS[step - 1]!;

  return (
    <div className="flex min-h-dvh flex-col bg-white lg:bg-canvas">
      <header className="flex h-14 items-center gap-3 border-b border-line bg-white px-3 lg:px-5">
        {step > 1 ? (
          <button type="button" aria-label="이전 단계" onClick={() => go(step - 1)} className="p-2 lg:hidden">
            <Icon name="back" size={20} />
          </button>
        ) : (
          <Link href="/trips" aria-label="나가기" className="p-2 lg:hidden"><Icon name="close" size={18} /></Link>
        )}
        <Link href="/trips" className="hidden text-lg font-bold lg:block">짐싸</Link>
        <p className="flex-1 text-base font-bold lg:text-right lg:text-sm lg:font-normal lg:text-muted">새 여행 만들기</p>
        <span className="pr-1 text-[13px] text-muted lg:hidden">{step} / 5</span>
        <Link href="/trips" className={buttonClass("line", "sm", "max-lg:hidden")}>나가기</Link>
      </header>

      <main className="mx-auto w-full max-w-[664px] flex-1 px-4 pb-32 pt-4 lg:pb-12 lg:pt-8">
        <div className="lg:hidden" aria-hidden="true">
          <div className="flex gap-1">
            {STEPS.map((name, index) => <span key={name} className={cx("h-1 flex-1 rounded-full", index < step ? "bg-coral" : "bg-line")} />)}
          </div>
          <p className="mt-2 text-xs text-muted">{step}. {STEPS[step - 1]}</p>
        </div>
        <ol className="mb-6 hidden items-center gap-2.5 lg:flex">
          {STEPS.map((name, index) => {
            const number = index + 1;
            return (
              <li key={name} aria-current={number === step ? "step" : undefined} className={cx("flex items-center gap-1.5 text-[13px]", index < 4 && "flex-1", number === step && "font-bold", number > step && "text-faint")}>
                <span className={cx("flex h-[22px] w-[22px] items-center justify-center rounded-full text-xs font-bold", number < step ? "bg-forest text-white" : number === step ? "bg-coral text-ink" : "bg-line text-muted")}>
                  {number}
                </span>
                {name}
                {index < 4 && <span className="ml-1 h-px flex-1 bg-edge" />}
              </li>
            );
          })}
        </ol>

        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            forward();
          }}
        >
          <div className="mt-5 lg:mt-0 lg:rounded-[14px] lg:border lg:border-line lg:bg-white lg:p-8">
            <h1 ref={heading} tabIndex={-1} className="text-[22px] font-bold outline-none">{title}</h1>
            {detail && <p className="mt-1 text-sm leading-relaxed text-muted">{detail}</p>}
            <div className={detail ? "mt-5" : "mt-1"}>
              {step === 1 && <AirportFields draft={draft.schedule} onChange={patchSchedule} />}
              {step === 2 && <FlightFields draft={draft.schedule} onChange={patchSchedule} />}
              {step === 3 && <Party party={draft.party} me={me} onChange={(party) => patch({ party })} />}
              {step === 4 && <LodgingFields google={google} draft={draft.schedule} onChange={patchSchedule} />}
              {step === 5 && flights && <Confirm draft={draft} flights={flights} onChange={patch} />}
            </div>
          </div>
          <div className="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2 border-t border-line bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0">
            <ErrorText>{error}</ErrorText>
            <div className="flex justify-between gap-3">
              {step > 1 ? <Button size="lg" className="max-lg:hidden" onClick={() => go(step - 1)}>이전</Button> : <span className="hidden lg:block" />}
              <Button type="submit" tone="primary" size="lg" disabled={pending} className="flex-1 lg:flex-none">
                {step < 5 ? "다음" : pending ? "만드는 중" : "여행 만들기"}
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
