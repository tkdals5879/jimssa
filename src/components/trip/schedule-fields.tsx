"use client";

import { LodgingSearch } from "@/components/trip/lodging-search";
import { useId } from "react";
import { AirportPicker } from "@/components/form/airport-picker";
import { Choice, DateInput, Label, Notice, TextField, TimeInput } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { airport, findAirport, HOME_AIRPORTS } from "@/lib/airports";
import { COUNTRIES } from "@/lib/countries";
import { cx } from "@/lib/cx";
import { addDays, dateLabel, diffDays, hoursAheadOfKorea, isDate, todayIn } from "@/lib/dates";
import { withParticle } from "@/lib/korean";
import { inflightHint, stayWarnings } from "@/lib/nights";
import {
  activeLodgings, draftFlights, draftNights, emptyLodging, leavingAirport,
  type LodgingDraft, type Moment, type ScheduleDraft,
} from "@/lib/schedule-draft";

type Props = { draft: ScheduleDraft; onChange: (patch: Partial<ScheduleDraft>) => void };

export function AirportFields({ draft, onChange }: Props) {
  const name = useId();
  const arriving = findAirport(draft.airport_in);
  return (
    <div className="flex flex-col gap-5">
      <AirportPicker label="도착 공항" value={draft.airport_in} onChange={(airport_in) => onChange({ airport_in })} />
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-bold">돌아올 때도 같은 공항인가요?</legend>
        <div className="grid grid-cols-2 gap-2">
          <Choice
            name={name}
            checked={draft.sameAirport}
            onSelect={() => onChange({ sameAirport: true })}
            title="네, 같은 공항"
            detail={arriving ? `${arriving.name}에서 출발` : "도착한 공항에서 출발"}
          />
          <Choice name={name} checked={!draft.sameAirport} onSelect={() => onChange({ sameAirport: false })} title="아니요" detail="다른 공항에서 출발" />
        </div>
      </fieldset>
      {draft.sameAirport ? (
        <p className="text-[13px] leading-relaxed text-muted">
          오사카로 들어가서 도쿄에서 나오는 여행처럼 공항이 다르면 ‘아니요’를 골라요.
        </p>
      ) : (
        <AirportPicker label="돌아올 때 출발하는 공항" value={draft.airport_out} onChange={(airport_out) => onChange({ airport_out })} />
      )}
    </div>
  );
}

function HomeSelect({ label, value, onChange }: { label: string; value: string; onChange: (code: string) => void }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-8 rounded-lg border border-edge bg-white px-2 !text-[13px] text-ink"
    >
      {HOME_AIRPORTS.map((item) => (
        <option key={item.code} value={item.code}>{item.name.replace("국제공항", "")} {item.code}</option>
      ))}
    </select>
  );
}

function MomentField({ label, value, min, onChange }: { label: string; value: Moment; min?: string; onChange: (value: Moment) => void }) {
  return (
    <div>
      <Label hint="현지 시간">{label}</Label>
      <div className="flex gap-2">
        <DateInput hideLabel label={`${label} 날짜`} value={value.date} min={min} onChange={(date) => onChange({ ...value, date })} />
        <TimeInput label={`${label} 시간`} value={value.time} onChange={(time) => onChange({ ...value, time })} />
      </div>
    </div>
  );
}

function timeNote(draft: ScheduleDraft): string {
  const codes = [...new Set([draft.airport_in, leavingAirport(draft)])].filter((code) => findAirport(code));
  const date = isDate(draft.outArrives.date) ? draft.outArrives.date : todayIn("Asia/Seoul");
  const notes = codes.map((code) => {
    const item = airport(code);
    const hours = hoursAheadOfKorea(item.timeZone, date);
    const place = COUNTRIES[item.country]?.name ?? item.city;
    const subject = withParticle(place, "은", "는");
    if (!hours) return `${subject} 한국과 시차가 없어요.`;
    return `${subject} 한국보다 ${Math.abs(hours)}시간 ${hours < 0 ? "느려요" : "빨라요"}.`;
  });
  return ["각 공항의 현지 시간으로 적어요.", ...new Set(notes)].join(" ");
}

export function FlightFields({ draft, onChange }: Props) {
  const arriving = findAirport(draft.airport_in);
  const leaving = findAirport(leavingAirport(draft));
  const card = "flex flex-col gap-4 rounded-xl border border-line p-4";
  const follow = (current: Moment, date: string) => (current.date && current.date >= date ? current : { ...current, date });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-muted">{timeNote(draft)}</p>
      <section className={card} aria-label="가는 편">
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <b className="mr-1 text-[15px]">가는 편</b>
          <HomeSelect label="출발하는 한국 공항" value={draft.home_out} onChange={(home_out) => onChange({ home_out })} />
          <Icon name="next" size={12} />
          <span className="text-ink">{arriving?.city} {arriving?.code}</span>
        </div>
        <MomentField
          label="출발"
          value={draft.outDeparts}
          onChange={(outDeparts) => onChange({
            outDeparts,
            outArrives: isDate(outDeparts.date) && !draft.outArrives.date ? { ...draft.outArrives, date: outDeparts.date } : draft.outArrives,
          })}
        />
        <MomentField label="도착" value={draft.outArrives} onChange={(outArrives) => onChange({ outArrives })} />
        <TextField label="편명" hint="선택" maxLength={10} placeholder="예: KE787" value={draft.out_flight_no} onChange={(out_flight_no) => onChange({ out_flight_no })} />
      </section>
      <section className={card} aria-label="오는 편">
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <b className="mr-1 text-[15px]">오는 편</b>
          <span className="text-ink">{leaving?.city} {leaving?.code}</span>
          <Icon name="next" size={12} />
          <HomeSelect label="돌아오는 한국 공항" value={draft.home_back} onChange={(home_back) => onChange({ home_back })} />
        </div>
        <MomentField
          label="출발"
          min={draft.outArrives.date || undefined}
          value={draft.backDeparts}
          onChange={(backDeparts) => onChange({
            backDeparts,
            backArrives: isDate(backDeparts.date) ? follow(draft.backArrives, backDeparts.date) : draft.backArrives,
          })}
        />
        <MomentField label="도착" value={draft.backArrives} onChange={(backArrives) => onChange({ backArrives })} />
        <TextField label="편명" hint="선택" maxLength={10} placeholder="예: KE788" value={draft.back_flight_no} onChange={(back_flight_no) => onChange({ back_flight_no })} />
      </section>
    </div>
  );
}

function LodgingCard({ stay, title, onChange, onRemove, google, airport }: {
  stay: LodgingDraft;
  title: string;
  onChange: (patch: Partial<LodgingDraft>) => void;
  onRemove?: () => void;
  google: boolean;
  airport: string;
}) {
  const nights = isDate(stay.check_in) && isDate(stay.check_out) ? diffDays(stay.check_in, stay.check_out) : 0;
  return (
    <section aria-label={title} className="flex flex-col gap-4 rounded-xl border border-line p-4">
      <div className="flex items-center justify-between">
        <b className="text-[13px]">{title}</b>
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={`${title} 지우기`} className="-m-2 p-2 text-muted hover:text-danger">
            <Icon name="trash" />
          </button>
        )}
      </div>
      <TextField
        label="숙소 이름"
        maxLength={80}
        placeholder="예: 하카타역 앞 호텔"
        value={stay.title}
        onChange={(value) => onChange({ title: value })}
      />
      {google && (
        <LodgingSearch
          airport={airport}
          title={stay.title}
          placed={stay.lat !== null}
          onPick={(hit) => onChange({ title: hit.title, address: hit.address, place_id: hit.id, lat: hit.lat, lng: hit.lng })}
        />
      )}
      <TextField
        label="주소"
        hint="선택"
        maxLength={200}
        value={stay.address}
        onChange={(address) => onChange({ address, place_id: null, lat: null, lng: null })}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <DateInput
          label="체크인"
          value={stay.check_in}
          onChange={(check_in) => onChange({
            check_in,
            check_out: isDate(check_in) && stay.check_out && stay.check_out <= check_in ? addDays(check_in, 1) : stay.check_out,
          })}
        />
        <DateInput
          label="체크아웃"
          value={stay.check_out}
          min={isDate(stay.check_in) ? addDays(stay.check_in, 1) : undefined}
          onChange={(check_out) => onChange({ check_out })}
        />
      </div>
      {nights > 0 && <p className="text-[13px] text-muted">숙소 <b className="text-forest">{nights}박</b></p>}
    </section>
  );
}

export function LodgingFields({ draft, onChange, google }: Props & { google: boolean }) {
  const name = useId();
  const shown = draft.sameLodging ? draft.lodgings.slice(0, 1) : draft.lodgings;
  const flights = draftFlights(draft);
  const nights = flights ? draftNights(draft, flights) : [];
  const active = activeLodgings(draft).filter((stay) => stay.check_in && stay.check_out);
  const warnings = flights ? stayWarnings(flights, active, nights) : [];
  const questions = nights.filter((night) => night.kind !== "lodging" && night.maybeInflight);
  const missing = nights.filter((night) => night.kind === "empty" && !night.maybeInflight);

  const patchStay = (key: string, patch: Partial<LodgingDraft>) =>
    onChange({ lodgings: draft.lodgings.map((stay) => (stay.key === key ? { ...stay, ...patch } : stay)) });

  const answer = (date: string, inflight: boolean) =>
    onChange({
      inflight: inflight ? [...draft.inflight.filter((item) => item !== date), date] : draft.inflight.filter((item) => item !== date),
      undecided: inflight ? draft.undecided.filter((item) => item !== date) : [...draft.undecided.filter((item) => item !== date), date],
    });

  return (
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className="sr-only">숙소가 몇 곳인가요?</legend>
        <div className="grid grid-cols-2 gap-2">
          <Choice name={name} checked={draft.sameLodging} onSelect={() => onChange({ sameLodging: true })} title="모두 같은 숙소" />
          <Choice
            name={name}
            checked={!draft.sameLodging}
            onSelect={() => onChange({
              sameLodging: false,
              lodgings: draft.lodgings.length > 1 ? draft.lodgings : [...draft.lodgings, emptyLodging(draft.lodgings[0]?.check_out)],
            })}
            title="여러 숙소에서 묵어요"
          />
        </div>
      </fieldset>

      {shown.map((stay, index) => (
        <LodgingCard
          key={stay.key}
          stay={stay}
          google={google}
          airport={draft.airport_in}
          title={draft.sameLodging ? "숙소" : `숙소 ${index + 1}`}
          onChange={(patch) => patchStay(stay.key, patch)}
          onRemove={shown.length > 1 ? () => onChange({ lodgings: draft.lodgings.filter((item) => item.key !== stay.key) }) : undefined}
        />
      ))}
      {!draft.sameLodging && draft.lodgings.length < 30 && (
        <Button onClick={() => onChange({ lodgings: [...draft.lodgings, emptyLodging(draft.lodgings.at(-1)?.check_out)] })} className="border-dashed">
          <Icon name="plus" size={14} />숙소 추가
        </Button>
      )}
      {!active.length && <p className="text-[13px] text-muted">아직 안 정했으면 비워 두고 넘어가도 돼요. 나중에 여행 설정에서 넣을 수 있어요.</p>}

      {nights.length > 0 && (
        <div>
          <Label>밤마다 묵는 곳</Label>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-1.5">
            {nights.map((night) => {
              const undecided = night.kind === "empty" && draft.undecided.includes(night.date);
              return (
                <li
                  key={night.date}
                  className={cx(
                    "rounded-lg border px-1 py-2 text-center text-xs text-muted",
                    night.kind === "lodging" && "border-transparent bg-ok-soft",
                    night.kind === "inflight" && "border-transparent bg-[#E7EEFB]",
                    night.kind === "empty" && "border-dashed border-[#F0A94A] bg-warn-soft",
                  )}
                >
                  {dateLabel(night.date)}
                  <b className={cx("mt-1 block text-[13px]", night.kind === "empty" ? "text-alert" : "text-forest")}>
                    {night.kind === "inflight" ? "기내" : night.kind === "empty" ? (undecided ? "미정" : "?")
                      : draft.sameLodging || active.length < 2 ? "숙소" : `숙소 ${night.stays.map((index) => shown.indexOf(active[index]!) + 1).join("·")}`}
                  </b>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {warnings.map((text) => <Notice key={text}>{text}</Notice>)}
      {flights && questions.map((night) => {
        const inflight = night.kind === "inflight";
        const undecided = draft.undecided.includes(night.date);
        return (
          <Notice key={night.date} title={inflight ? `${dateLabel(night.date)} 밤은 비행기에서 보내요.` : `${dateLabel(night.date)} 밤에 묵을 숙소가 없어요.`}>
            <p>{inflightHint(night.date, flights)} 기내 숙박인가요?</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button size="sm" tone={inflight ? "dark" : "line"} aria-pressed={inflight} onClick={() => answer(night.date, true)}>기내 숙박이에요</Button>
              <Button size="sm" tone={!inflight && undecided ? "dark" : "line"} aria-pressed={!inflight && undecided} onClick={() => answer(night.date, false)}>아직 미정이에요</Button>
            </div>
          </Notice>
        );
      })}
      {missing.length > 0 && active.length > 0 && (
        <Notice title={`${missing.map((night) => dateLabel(night.date)).join(", ")} 밤에 묵을 숙소가 없어요.`}>
          숙소 날짜를 확인해 주세요. 아직 안 정했으면 이대로 넘어가도 돼요.
        </Notice>
      )}
    </div>
  );
}

