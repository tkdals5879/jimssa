"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ErrorText, Label, TextField } from "@/components/form/fields";
import { PlaceResult } from "@/components/plan/place-result";
import { CategoryChips } from "@/components/plan/stop-dialog";
import type { Mark, Spot } from "@/components/map/draw";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { clock, duration, weekdayIndex } from "@/lib/dates";
import type { PlaceHit } from "@/lib/places";
import type { DayPlan } from "@/lib/timeline";
import { DEFAULT_STAY, type Category } from "@/lib/trip-view";
import { searchPlaces } from "@/server/place-actions";
import type { Result } from "@/server/result";

export type NewStop = {
  title: string; address: string; category: Category; stay_min: number;
  place_id: string | null; lat: number | null; lng: number | null;
};

type Kind = "food" | "cafe" | "sight" | "shopping" | null;

const KINDS: [Kind, string][] = [[null, "전체"], ["food", "식사"], ["cafe", "카페"], ["sight", "관광"], ["shopping", "쇼핑"]];
const found = new Map<string, Promise<Result<PlaceHit[]>>>();

function search(input: { trip: string; day: number; query: string; kind: Kind; near: boolean }) {
  const key = JSON.stringify(input);
  const known = found.get(key);
  if (known) return known;
  const asked = searchPlaces(input).catch((): Result<PlaceHit[]> => ({ ok: false, error: "인터넷 연결을 확인하고 다시 시도해 주세요." }));
  found.set(key, asked);
  void asked.then((result) => !result.ok && found.delete(key));
  return asked;
}

export function AddStop({ tripId, city, day, initial, google, maps, nearLodging, pending, spot, onAdd, onClose, onMarks, onPicking }: {
  tripId: string;
  city: string;
  day: DayPlan;
  initial: string;
  google: boolean;
  maps: boolean;
  nearLodging: boolean;
  pending: boolean;
  spot: Spot | null;
  onAdd: (stop: NewStop) => void;
  onClose: () => void;
  onMarks: (marks: Mark[]) => void;
  onPicking: (picking: boolean) => void;
}) {
  const [manual, setManual] = useState(!google);
  const [query, setQuery] = useState(initial);
  const [asked, setAsked] = useState(initial.trim());
  const [kind, setKind] = useState<Kind>(null);
  const [near, setNear] = useState(false);
  const [hits, setHits] = useState<PlaceHit[] | null>(null);
  const [searching, setSearching] = useState(google && Boolean(initial.trim()));
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0);
  const from = day.start ? `${day.start.kind === "airport" ? day.start.title : "숙소"}에서 ${clock(day.startAt)} 출발` : `${clock(day.startAt)} 출발`;

  const find = useCallback(async (next: { query: string; kind: Kind; near: boolean }) => {
    const mine = (turn.current += 1);
    const result = await search({ trip: tripId, day: day.index, ...next });
    if (mine !== turn.current) return;
    setSearching(false);
    setAsked(next.query);
    setError(result.ok ? null : result.error);
    setHits(result.ok ? result.data : null);
    onMarks(result.ok ? result.data.map((hit, index) => ({
      key: hit.id, lat: hit.lat, lng: hit.lng, text: String.fromCharCode(65 + index), title: hit.title, kind: "candidate",
    })) : []);
  }, [tripId, day.index, onMarks]);

  useEffect(() => {
    if (google && initial.trim()) void find({ query: initial.trim(), kind: null, near: false });
    return () => {
      turn.current += 1;
      onMarks([]);
      onPicking(false);
    };
  }, [google, initial, find, onMarks, onPicking]);

  const ask = (next: { kind?: Kind; near?: boolean }) => {
    const wanted = { query: query.trim(), kind: next.kind === undefined ? kind : next.kind, near: next.near ?? near };
    setKind(wanted.kind);
    setNear(wanted.near);
    if (!wanted.query && !wanted.kind && !wanted.near) return;
    setSearching(true);
    void find(wanted);
  };

  const byHand = () => {
    turn.current += 1;
    onMarks([]);
    setManual(true);
  };

  return (
    <section aria-label={`${day.index}일차에 장소 추가`} className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="flex items-center gap-2 px-4 py-3.5">
        <button
          type="button"
          aria-label={manual && google ? "검색으로 돌아가기" : "일정으로 돌아가기"}
          onClick={() => {
            if (!manual || !google) return onClose();
            onPicking(false);
            setManual(false);
          }}
          className="-ml-1 p-2"
        >
          <Icon name="back" size={18} />
        </button>
        <div>
          <h2 className="text-[17px] font-bold">{day.index}일차에 장소 {manual && google ? "직접 넣기" : "추가"}</h2>
          <p className="text-[13px] text-muted">{day.label} · {from}</p>
        </div>
      </div>
      {manual ? (
        <ManualStop day={day} initial={query} maps={maps} pending={pending} spot={spot} onAdd={onAdd} onPicking={onPicking} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-6">
          <form
            role="search"
            className="flex gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              ask({});
            }}
          >
            <div className="relative min-w-0 flex-1">
              <Icon name="search" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                aria-label="장소 검색"
                placeholder="장소 이름이나 종류"
                value={query}
                maxLength={80}
                autoFocus
                onChange={(event) => setQuery(event.target.value)}
                className="h-11 w-full rounded-[10px] border border-forest bg-white pl-9 pr-2 text-base text-ink outline-none placeholder:text-faint lg:text-sm"
              />
            </div>
            <Button type="submit" tone="dark" className="!h-11">검색</Button>
          </form>
          <div role="group" aria-label="장소 종류" className="-mx-5 mt-2.5 flex shrink-0 gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            {KINDS.map(([value, name]) => <Chip key={name} selected={kind === value} onClick={() => ask({ kind: value })}>{name}</Chip>)}
            {nearLodging && <Chip selected={near} onClick={() => ask({ near: !near })}>숙소 근처</Chip>}
          </div>
          <div aria-live="polite" aria-busy={searching} className="mt-2">
            {searching && <p className="py-10 text-center text-sm text-muted">찾고 있어요</p>}
            {!searching && error && <div className="py-6"><ErrorText>{error}</ErrorText></div>}
            {!searching && !error && hits?.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-forest-soft"><Icon name="search" size={24} /></span>
                <h3 className="mt-1 text-[15px] font-bold">{asked ? `‘${asked}’에 맞는 장소가 없어요` : "맞는 장소가 없어요"}</h3>
                <p className="max-w-72 text-[13px] leading-relaxed text-muted">글자가 틀리지 않았는지 확인하거나 더 짧게 검색해 보세요. 이 여행은 {near ? "숙소에서 가까운 곳만" : `${city} 주변을 먼저`} 찾아요.</p>
              </div>
            )}
            {!searching && !error && hits && hits.length > 0 && (
              <>
                <ul className="divide-y divide-hair">
                  {hits.map((hit, index) => (
                    <PlaceResult
                      key={hit.id}
                      hit={hit}
                      letter={String.fromCharCode(65 + index)}
                      weekday={weekdayIndex(day.date)}
                      pending={pending}
                      onAdd={() => onAdd({
                        title: hit.title, address: hit.address, category: hit.category, stay_min: DEFAULT_STAY[hit.category],
                        place_id: hit.id, lat: hit.lat, lng: hit.lng,
                      })}
                    />
                  ))}
                </ul>
                <p translate="no" className="pt-2 text-right text-xs text-muted">Google Maps</p>
                <p className="mt-2 text-xs leading-relaxed text-muted">넣은 장소는 {day.index}일차 마지막 장소 다음에 붙어요. 순서는 길게 눌러 끌어서 바꿔요.</p>
              </>
            )}
          </div>
          <Button className="mt-4" onClick={byHand}><Icon name={maps ? "pin" : "pencil"} size={14} />{maps ? "지도에서 직접 고르기" : "직접 입력하기"}</Button>
        </div>
      )}
    </section>
  );
}

function ManualStop({ day, initial, maps, pending, spot, onAdd, onPicking }: {
  day: DayPlan;
  initial: string;
  maps: boolean;
  pending: boolean;
  spot: Spot | null;
  onAdd: (stop: NewStop) => void;
  onPicking: (picking: boolean) => void;
}) {
  const [title, setTitle] = useState(initial);
  const [address, setAddress] = useState("");
  const [category, setCategory] = useState<Category>("sight");
  const [error, setError] = useState("");

  useEffect(() => {
    if (maps) onPicking(true);
  }, [maps, onPicking]);

  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim()) setError("장소 이름을 적어 주세요.");
        else onAdd({ title: title.trim(), address: address.trim(), category, stay_min: DEFAULT_STAY[category], place_id: null, lat: spot?.lat ?? null, lng: spot?.lng ?? null });
      }}
    >
      {maps && (
        <p role="status" className="flex items-center gap-2 rounded-[10px] bg-note px-3 py-2.5 text-[13px] text-body">
          <Icon name="pin" size={14} className="text-taxi" />{spot ? "위치를 골랐어요. 다른 곳을 누르면 바뀌어요." : "지도를 눌러 위치를 골라 주세요. 건너뛰어도 돼요."}
        </p>
      )}
      <TextField label="장소 이름" maxLength={80} autoFocus={!maps} placeholder="예: 쿠시다 신사" value={title} onChange={setTitle} />
      <TextField label="주소" hint="선택" maxLength={200} value={address} onChange={setAddress} />
      <div>
        <Label>종류</Label>
        <CategoryChips value={category} onChange={setCategory} />
        <p className="mt-2 text-[13px] text-muted">넣으면 체류 기본 {duration(DEFAULT_STAY[category])}</p>
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" tone="dark" disabled={pending}><Icon name="plus" size={14} />{pending ? "넣는 중" : "넣기"}</Button>
      <p className="text-xs leading-relaxed text-muted">
        넣은 장소는 {day.index}일차 마지막 장소 다음에 붙어요. 순서는 길게 눌러 끌어서 바꿔요.
      </p>
    </form>
  );
}
