"use client";

import { useState, useTransition, type ReactNode } from "react";
import { providerLabel } from "@/components/account-menu";
import { Choice, ErrorText, Stepper, TextField } from "@/components/form/fields";
import { AccountDialog } from "@/components/settings/account-dialog";
import { ScheduleDialog } from "@/components/settings/schedule-dialog";
import { useOpenShare } from "@/components/share/share-dialog";
import { BufferFields } from "@/components/trip/buffer-fields";
import { LengthFields } from "@/components/trip/length-fields";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { diffDays, duration, rangeLabel, shortDate } from "@/lib/dates";
import type { MoneyDisplay } from "@/lib/money";
import type { TripLength } from "@/lib/nights";
import { activeLodgings, draftFlights, type ScheduleDraft } from "@/lib/schedule-draft";
import type { TripSettings } from "@/lib/trip-input";
import { signOut } from "@/server/auth-actions";
import { leaveTrip } from "@/server/share-actions";
import { deleteTrip, saveSettings } from "@/server/settings-actions";

type Props = {
  tripId: string;
  title: string;
  schedule: ScheduleDraft;
  length: string;
  autoLength: TripLength;
  nights: number | null;
  days: number | null;
  arrival: number;
  departure: number;
  partySize: number;
  money: MoneyDisplay;
  people: number;
  waiting: number;
  isOwner: boolean;
  google: boolean;
  me: { name: string; provider: string; color: number };
};

type Panel = "title" | "flights" | "lodgings" | "length" | "buffers" | "party" | "money" | "account";

const MONEY: Record<MoneyDisplay, { name: string; detail: string }> = {
  both: { name: "현지 통화 + 원화", detail: "¥1,360 · 약 12,200원" },
  local: { name: "현지 통화만", detail: "¥1,360" },
  krw: { name: "원화만", detail: "약 12,200원" },
};

function Row({ name, value, onOpen }: { name: ReactNode; value?: ReactNode; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex min-h-[52px] w-full items-center justify-between gap-6 py-2.5 text-left text-sm">
      <span className="shrink-0 text-ink">{name}</span>
      <span className="flex min-w-0 items-center gap-2 text-right text-muted">
        <span className="min-w-0">{value}</span>
        <Icon name="next" size={13} />
      </span>
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-5">
      <h2 className="mb-2 px-1 text-[13px] font-bold text-muted">{title}</h2>
      <div className="divide-y divide-hair rounded-xl border border-line bg-white px-4">{children}</div>
    </section>
  );
}

function SettingDialog({ props, panel, onClose }: { props: Props; panel: "title" | "length" | "buffers" | "party" | "money"; onClose: () => void }) {
  const [title, setTitle] = useState(props.title);
  const [length, setLength] = useState({ nights: props.nights, days: props.days });
  const [arrival, setArrival] = useState(props.arrival);
  const [departure, setDeparture] = useState(props.departure);
  const [party, setParty] = useState(props.partySize);
  const [money, setMoney] = useState(props.money);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const flights = draftFlights(props.schedule);
  const names = { title: "여행 이름", length: "몇 박 며칠", buffers: "공항 여유시간", party: "여행 인원", money: "금액 표시" };
  const changes: Record<typeof panel, TripSettings> = {
    title: { title },
    length: { nights_override: length.nights, days_override: length.days },
    buffers: { arrival_buffer_min: arrival, departure_buffer_min: departure },
    party: { party_size: party },
    money: { money_display: money },
  };
  return (
    <Modal title={names[panel]} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          startTransition(async () => {
            const result = await saveSettings(props.tripId, changes[panel]);
            if (result.ok) onClose();
            else setError(result.error);
          });
        }}
      >
        {panel === "title" && <TextField label="여행 이름" maxLength={40} value={title} onChange={setTitle} />}
        {panel === "length" && flights && (
          <LengthFields
            range={rangeLabel(flights.out_departs_at.slice(0, 10), flights.back_arrives_at.slice(0, 10))}
            auto={props.autoLength}
            nights={length.nights}
            days={length.days}
            onChange={(nights, days) => setLength({ nights, days })}
          />
        )}
        {panel === "buffers" && flights && <BufferFields flights={flights} arrival={arrival} departure={departure} onArrival={setArrival} onDeparture={setDeparture} />}
        {panel === "party" && (
          <div className="flex items-center justify-between">
            <span className="text-sm">함께 가는 사람<span className="block text-xs text-muted">지금 {props.people}명이 들어와 있어요</span></span>
            <Stepper label="여행 인원" text={`${party}명`} onMinus={() => setParty(party - 1)} onPlus={() => setParty(party + 1)} minusDisabled={party <= props.people} plusDisabled={party >= 20} />
          </div>
        )}
        {panel === "money" && (
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">금액 표시</legend>
            {(Object.keys(MONEY) as MoneyDisplay[]).map((key) => (
              <Choice key={key} name="money" checked={money === key} onSelect={() => setMoney(key)} title={MONEY[key].name} detail={MONEY[key].detail} />
            ))}
            <p className="mt-1 text-xs leading-relaxed text-muted">교통비와 지출에 쓰여요. 일행 모두에게 똑같이 바뀌어요.</p>
          </fieldset>
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>취소</Button>
          <Button type="submit" tone="primary" disabled={pending}>저장</Button>
        </div>
      </form>
    </Modal>
  );
}

export function SettingsView(props: Props) {
  const { tripId, schedule } = props;
  const openShare = useOpenShare();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const close = () => setPanel(null);
  const stays = activeLodgings(schedule);
  const first = stays[0];
  const lodging = !first ? "아직 미정" : stays.length > 1 ? `${first.title} 외 ${stays.length - 1}곳` : `${first.title} ${diffDays(first.check_in, first.check_out)}박`;

  return (
    <div className="mx-auto w-full max-w-[592px] px-4 pb-10 pt-5 lg:pt-8">
      <h1 className="text-xl font-bold lg:text-[22px]"><span className="lg:hidden">더보기</span><span className="max-lg:hidden">여행 설정</span></h1>
      <Group title="여행">
        <Row name="여행 이름" value={props.title} onOpen={() => setPanel("title")} />
        <Row name="기간·항공편" value={`${shortDate(schedule.outDeparts.date)} – ${shortDate(schedule.backArrives.date)}`} onOpen={() => setPanel("flights")} />
        <Row name="숙소" value={lodging} onOpen={() => setPanel("lodgings")} />
        <Row name="몇 박 며칠" value={props.length} onOpen={() => setPanel("length")} />
        <Row name="공항 여유시간" value={`착륙 후 ${props.arrival ? duration(props.arrival) : "없음"} · 출발 전 ${props.departure ? duration(props.departure) : "없음"}`} onOpen={() => setPanel("buffers")} />
      </Group>
      <Group title="일행">
        <Row name="공유·일행 관리" value={<>{props.people}명{props.waiting > 0 && <b className="ml-1.5 rounded bg-sun px-2 py-1 text-xs text-ink">요청 {props.waiting}</b>}</>} onOpen={openShare} />
        <Row name="여행 인원" value={`${props.partySize}명`} onOpen={() => setPanel("party")} />
        <Row name="금액 표시" value={MONEY[props.money].name} onOpen={() => setPanel("money")} />
      </Group>
      <Group title="내 계정">
        <Row name={<span className="flex items-center gap-2"><Avatar name={props.me.name} color={props.me.color} size={24} />{props.me.name}</span>} value={providerLabel(props.me.provider)} onOpen={() => setPanel("account")} />
        <form action={signOut}><SubmitButton className="flex min-h-[52px] w-full items-center text-sm text-ink">로그아웃</SubmitButton></form>
      </Group>
      <div className="mt-6 flex flex-col items-center gap-2.5 text-center">
        <ErrorText>{error}</ErrorText>
        {props.isOwner ? (
          <>
            <ConfirmButton
              label="여행 삭제"
              question={`‘${props.title}’의 일정, 정산, 체크리스트가 일행 모두에게서 사라지고 되돌릴 수 없어요.`}
              confirm="여행 삭제하기"
              disabled={pending}
              onConfirm={() => startTransition(async () => {
                const result = await deleteTrip(tripId);
                if (result && !result.ok) setError(result.error);
              })}
            />
            <p className="text-xs text-muted">개설자는 나가기 대신 여행을 삭제할 수 있어요.</p>
          </>
        ) : (
          <ConfirmButton
            label="여행 나가기"
            question="나가면 이 여행을 더 이상 볼 수 없고 내 짐 목록이 지워져요. 함께 나눈 지출은 정산에 그대로 남아요."
            confirm="여행 나가기"
            disabled={pending}
            onConfirm={() => startTransition(async () => {
              const result = await leaveTrip(tripId);
              if (result && !result.ok) setError(result.error);
            })}
          />
        )}
      </div>
      {(panel === "flights" || panel === "lodgings") && <ScheduleDialog google={props.google} tripId={tripId} saved={schedule} part={panel} onClose={close} />}
      {panel === "account" && <AccountDialog name={props.me.name} provider={props.me.provider} onClose={close} />}
      {panel && panel !== "flights" && panel !== "lodgings" && panel !== "account" && <SettingDialog props={props} panel={panel} onClose={close} />}
    </div>
  );
}
