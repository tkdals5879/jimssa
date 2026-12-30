"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/lib/cx";
import { duration } from "@/lib/dates";
import { hoursLabel } from "@/lib/hours";
import type { PlaceDetails, PlaceHit } from "@/lib/places";
import { CATEGORY_NAMES, DEFAULT_STAY } from "@/lib/trip-view";
import { placeDetails } from "@/server/place-actions";

const WEEKDAYS = "일월화수목금토";

export function PlaceResult({ hit, letter, weekday, pending, onAdd }: {
  hit: PlaceHit;
  letter: string;
  weekday: number;
  pending: boolean;
  onAdd: () => void;
}) {
  const [details, setDetails] = useState<PlaceDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const label = details?.hours ? hoursLabel(details.hours, weekday) : null;
  return (
    <li className="flex items-start gap-2.5 py-3">
      <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-forest text-xs font-bold">{letter}</span>
      <div className="min-w-0 flex-1 text-[13px] leading-relaxed">
        <h3 className="text-[15px] font-bold">{hit.title}</h3>
        <p className="text-muted">{CATEGORY_NAMES[hit.category]}{details?.rating != null && ` · ★${details.rating.toFixed(1)} (${details.ratings.toLocaleString("ko-KR")})`}{hit.address && ` · ${hit.address}`}</p>
        {details ? (
          details.closed ? <p className="font-bold text-alert">지금은 문을 닫은 곳이에요</p>
            : label ? <p className={cx(label === "휴무" ? "text-alert" : "text-ok")}>{WEEKDAYS[weekday]}요일 {label}</p>
              : <p className="text-muted">영업시간 정보가 없어요</p>
        ) : (
          <button
            type="button"
            disabled={loading}
            aria-label={`${hit.title} 영업시간과 평점 보기`}
            onClick={() => startLoading(async () => {
              const result = await placeDetails(hit.id);
              if (result.ok) setDetails(result.data);
              else setError(result.error);
            })}
            className="py-0.5 text-body underline"
          >
            {loading ? "불러오는 중" : "영업시간·평점 보기"}
          </button>
        )}
        {error && <p role="alert" className="text-alert">{error}</p>}
        <p className="text-body">넣으면 체류 기본 {duration(DEFAULT_STAY[hit.category])}</p>
      </div>
      <Button size="sm" tone="dark" disabled={pending} aria-label={`${hit.title} 넣기`} onClick={onAdd}><Icon name="plus" size={12} />넣기</Button>
    </li>
  );
}
