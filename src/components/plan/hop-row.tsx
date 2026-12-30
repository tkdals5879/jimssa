"use client";

import { useState, useTransition } from "react";
import { LegLine } from "@/components/plan/leg-line";
import { ManualLeg } from "@/components/plan/manual-leg";
import { RouteCards, sameRoute } from "@/components/plan/route-cards";
import { StepList } from "@/components/plan/step-list";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/lib/cx";
import { clock, duration } from "@/lib/dates";
import { withParticle } from "@/lib/korean";
import { mapsLink, type RouteOption } from "@/lib/routes";
import type { Hop } from "@/lib/timeline";
import { MODE_NAMES, MODES, type Mode, type TripView } from "@/lib/trip-view";
import { clearLeg, findRoutes, saveManualLeg, saveRoute } from "@/server/leg-actions";

const TONES: Record<Mode, string> = {
  car: "border-car bg-[#F3F0FE]", walk: "border-walk bg-[#EBFBEE]", transit: "border-transit bg-[#EEF3FC]", taxi: "border-taxi bg-[#FBF5E6]",
};
const INKS: Record<Mode, string> = { car: "text-car", walk: "text-walk", transit: "text-transit", taxi: "text-taxi" };
const FAILED = "인터넷 연결을 확인하고 다시 시도해 주세요.";

export function ReadOnlyHop({ hop, view }: { hop: Hop; view: TripView }) {
  return (
    <div className="ml-3.5 border-l-2 border-dotted border-faint py-3.5 pl-4 text-[13px]">
      <p className="mb-1 flex items-center gap-1.5 font-bold">
        {hop.leg && <Icon name={hop.leg.mode} className={INKS[hop.leg.mode]} />}
        {withParticle(hop.toTitle, "으로", "로")} 이동{hop.leg && ` · ${MODE_NAMES[hop.leg.mode]}`}
      </p>
      {hop.leg ? <LegLine leg={hop.leg} rates={view.rates} display={view.moneyDisplay} /> : <p className="text-muted">이동수단을 아직 고르지 않았어요.</p>}
    </div>
  );
}

export function HopRow({ hop, tripId, day, view, google, onMessage }: {
  hop: Hop;
  tripId: string;
  day: number;
  view: TripView;
  google: boolean;
  onMessage: (text: string) => void;
}) {
  const [options, setOptions] = useState<RouteOption[]>([]);
  const [manual, setManual] = useState<Mode | null>(null);
  const [trouble, setTrouble] = useState<{ mode: Mode; text: string | null } | null>(null);
  const [asking, setAsking] = useState<Mode | null>(null);
  const [pending, startTransition] = useTransition();
  const { leg } = hop;
  const key = { trip: tripId, day, from: hop.from, to: hop.to };
  const choosing = options.length > 0 && leg?.mode === "transit" && leg.source === "google";

  const nameOf = (ref: string) => {
    const stop = view.stops.find((item) => `stop:${item.id}` === ref);
    const stay = view.lodgings.find((item) => item.ref === ref);
    const place = stop ?? stay;
    if (place) return [place.title, place.address].filter(Boolean).join(", ");
    return ref === "airport_in" ? `${view.airportIn} airport` : `${view.airportOut} airport`;
  };

  const ask = (mode: Mode, save: boolean) =>
    startTransition(async () => {
      setAsking(mode);
      setManual(null);
      setTrouble(null);
      const result = await findRoutes(key, mode, hop.departAt, save).catch(() => ({ ok: false as const, error: FAILED }));
      setAsking(null);
      if (!result.ok) {
        onMessage(result.error);
        return;
      }
      setOptions(mode === "transit" ? result.data.options : []);
      if (result.data.options.length) {
        if (result.data.notice) onMessage(result.data.notice);
      } else {
        setTrouble({ mode, text: result.data.notice });
        setManual(mode);
      }
    });

  const press = (mode: Mode) => {
    if (leg?.mode === mode) {
      if (mode === "transit" && leg.source === "google") {
        if (options.length) setOptions([]);
        else ask(mode, false);
      } else {
        setManual(manual === mode ? null : mode);
      }
    } else if (google) {
      ask(mode, true);
    } else {
      setTrouble(null);
      setManual(mode);
    }
  };

  const commit = (work: () => Promise<{ ok: true; data: { notice: string | null } } | { ok: false; error: string }>) =>
    startTransition(async () => {
      const result = await work().catch(() => ({ ok: false as const, error: FAILED }));
      if (!result.ok) {
        onMessage(result.error);
        return;
      }
      setManual(null);
      setTrouble(null);
      if (result.data.notice) onMessage(result.data.notice);
    });

  const late = hop.departAt !== null && (hop.departAt % 1440 >= 1380 || hop.departAt % 1440 < 300);

  return (
    <div className="ml-3.5 border-l-2 border-dotted border-faint py-3.5 pl-4">
      <p className="mb-2 text-[13px] font-bold">{withParticle(hop.toTitle, "으로", "로")} 이동</p>
      <div role="group" aria-label={`${withParticle(hop.toTitle, "으로", "로")} 가는 이동수단`} className="grid grid-cols-4 gap-1.5">
        {MODES.map((mode) => {
          const active = asking ? asking === mode : leg?.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              aria-pressed={leg?.mode === mode}
              disabled={pending}
              onClick={() => press(mode)}
              className={cx(
                "flex h-11 flex-col items-center justify-center gap-0.5 rounded-lg border text-[11px] disabled:cursor-wait lg:h-9 lg:flex-row lg:gap-1.5 lg:text-xs",
                active ? `${TONES[mode]} font-bold` : "border-line bg-white hover:bg-hair",
                asking === mode && "animate-pulse",
              )}
            >
              <Icon name={mode} size={15} className={INKS[mode]} />
              {MODE_NAMES[mode]}
            </button>
          );
        })}
      </div>

      {trouble && (
        <div role="status" className="mt-2 rounded-lg border border-[#FFD8A8] bg-warn-soft px-3 py-2.5 text-xs leading-relaxed text-body">
          <b className="block text-ink">
            {trouble.text ?? (trouble.mode === "transit" && late && hop.departAt !== null
              ? `${clock(hop.departAt)} 이후에는 대중교통 경로가 없어요`
              : `${MODE_NAMES[trouble.mode]} 경로를 찾지 못했어요`)}
          </b>
          {!trouble.text && (trouble.mode === "transit" && late
            ? "막차가 끊긴 시간이에요. 택시나 자동차를 골라 보세요."
            : "구글 지도 앱에서 시간을 확인하고 아래에 적으면 일정이 이어져요.")}
          <a href={mapsLink(nameOf(hop.from), nameOf(hop.to), trouble.mode)} target="_blank" rel="noopener noreferrer" className="mt-1 block font-bold text-transit underline">
            구글 지도에서 {MODE_NAMES[trouble.mode]} 경로 보기
          </a>
        </div>
      )}

      {choosing && (
        <div className="mt-2.5 flex flex-col gap-2">
          <RouteCards
            options={options}
            disabled={pending}
            isChosen={(option) => leg !== null && sameRoute(option, leg)}
            onChoose={(option) => commit(() => saveRoute(key, "transit", option))}
          />
          {leg?.steps && <StepList steps={leg.steps} />}
        </div>
      )}

      {manual ? (
        <ManualLeg
          key={manual}
          mode={manual}
          leg={leg}
          currencies={view.currencies}
          pending={pending}
          onClose={() => {
            setManual(null);
            setTrouble(null);
          }}
          onSave={(input) => commit(() => saveManualLeg(key, input))}
        />
      ) : leg ? (
        <div className="mt-2.5">
          <LegLine leg={leg} rates={view.rates} display={view.moneyDisplay} />
          <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
            {leg.mode === "transit" && leg.source === "google" && (
              <button type="button" disabled={pending} className="py-1 underline hover:text-forest" onClick={() => press("transit")}>
                {choosing ? "경로 접기" : "경로 상세 · 다른 경로"}
              </button>
            )}
            <button type="button" className="py-1 underline hover:text-forest" onClick={() => setManual(leg.mode)}>직접 고치기</button>
            <button
              type="button"
              disabled={pending}
              className="py-1 underline hover:text-danger"
              onClick={() => commit(async () => {
                const result = leg.id ? await clearLeg(leg.id) : null;
                return result && !result.ok ? result : { ok: true, data: { notice: null } };
              })}
            >
              선택 취소
            </button>
          </div>
        </div>
      ) : (
        !trouble && (
          <p className="mt-2 text-xs leading-relaxed text-[#8A5A00]">
            {asking ? `${MODE_NAMES[asking]} 경로를 찾고 있어요.` : "이동수단을 고르면 다음 시각이 계산돼요."}
          </p>
        )
      )}
      <span className="sr-only" aria-live="polite">{leg ? `${MODE_NAMES[leg.mode]} ${duration(leg.duration_min)}` : ""}</span>
    </div>
  );
}
