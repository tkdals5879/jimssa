"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { DateInput, ErrorText, INPUT, Label, TextField } from "@/components/form/fields";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { CURRENCIES } from "@/lib/countries";
import { cx } from "@/lib/cx";
import { isDate, shortDate } from "@/lib/dates";
import { EXPENSE_CATEGORIES, EXPENSE_NAMES, rateLabel, type ExpenseCategory, type ExpenseView } from "@/lib/expense-view";
import { currencyName, money, won } from "@/lib/money";
import { shareOf } from "@/lib/settle";
import { previewRate, removeExpense, saveExpense } from "@/server/expense-actions";
import type { SettleData } from "@/server/settle-data";

const FAILED = { ok: false as const, error: "인터넷 연결을 확인하고 다시 시도해 주세요." };

function parseAmount(text: string) {
  return text.trim() ? Number(text.replace(/,/g, "")) : Number.NaN;
}

function formatTyping(text: string, digits: 0 | 2) {
  const [whole = "", ...rest] = text.replace(digits ? /[^\d.]/g : /\D/g, "").split(".");
  const grouped = whole.slice(0, 10).replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+$)/g, ",");
  return rest.length ? `${grouped || "0"}.${rest.join("").slice(0, 2)}` : grouped;
}

export function ExpenseDialog({ tripId, data, expense, onClose }: {
  tripId: string;
  data: SettleData;
  expense: ExpenseView | null;
  onClose: () => void;
}) {
  const amountId = useId();
  const rateId = useId();
  const people = data.people.filter((person) => person.active || expense?.members.includes(person.id) || expense?.payer_id === person.id);
  const active = people.filter((person) => person.active);
  const inTrip = data.today >= 1 && data.today <= data.days.length;
  const [currency, setCurrency] = useState(expense?.currency ?? data.currencies[0] ?? "KRW");
  const digits = CURRENCIES[currency]?.digits ?? 2;
  const [amount, setAmount] = useState(expense ? formatTyping(String(expense.amount), 2) : "");
  const [title, setTitle] = useState(expense?.title ?? "");
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "food");
  const [day, setDay] = useState<number | null>(expense ? expense.day_index : inTrip ? data.today : null);
  const [spentOn, setSpentOn] = useState(expense && expense.day_index === null ? expense.spent_on : data.beforeDate);
  const [payer, setPayer] = useState<string | null>(expense ? expense.payer_id : (active.find((person) => person.mine)?.id ?? null));
  const [members, setMembers] = useState<string[]>(expense ? expense.members : active.map((person) => person.id));
  const [manual, setManual] = useState(expense?.fx_manual ?? false);
  const [manualRate, setManualRate] = useState(expense?.fx_manual ? String(expense.fx_rate) : "");
  const [found, setFound] = useState<{ key: string; rate: number | null; date: string } | null>(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const date = day === null ? spentOn : (data.days[day - 1]?.date ?? spentOn);
  const rateKey = `${currency}:${date}`;
  const foreign = currency !== "KRW";
  const known = found?.key === rateKey ? found : null;
  const failed = known !== null && known.rate === null;
  const typing = foreign && (manual || failed);

  useEffect(() => {
    if (currency === "KRW" || !isDate(date)) return;
    let stale = false;
    const key = `${currency}:${date}`;
    previewRate(currency, date)
      .catch(() => null)
      .then((rate) => {
        if (!stale) setFound({ key, rate: rate?.rate ?? null, date: rate?.date ?? date });
      });
    return () => {
      stale = true;
    };
  }, [currency, date]);

  const value = parseAmount(amount);
  const rate = !foreign ? 1 : typing ? Number(manualRate) || null : known?.rate;
  const converted = rate && value > 0 ? Math.round(value * rate) : null;

  const save = () => {
    if (!(value > 0)) return setError("금액을 적어 주세요.");
    if (!title.trim()) return setError("어디에 썼는지 적어 주세요.");
    if (day === null && !isDate(spentOn)) return setError("결제한 날을 골라 주세요.");
    if (!members.length) return setError("나눌 사람을 한 명 이상 골라 주세요.");
    if (typing && !(Number(manualRate) > 0)) return setError("환율을 적어 주세요.");
    setError("");
    startTransition(async () => {
      const result = await saveExpense(tripId, expense?.id ?? null, {
        title, category, amount: value, currency, day_index: day, spent_on: date, payer_id: payer, members,
        manual_rate: typing ? Number(manualRate) : null,
      }).catch(() => FAILED);
      if (result.ok) onClose();
      else setError(result.error);
    });
  };

  const remove = () =>
    startTransition(async () => {
      const result = expense ? await removeExpense(expense.id).catch(() => FAILED) : FAILED;
      if (result.ok) onClose();
      else setError(result.error);
    });

  return (
    <Modal
      title={expense ? "지출 고치기" : "지출 추가"}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            {expense && (
              <Button tone="danger" disabled={pending} onClick={() => (confirming ? remove() : setConfirming(true))}>
                <Icon name="trash" size={14} />{confirming ? "정말 지울까요?" : "지우기"}
              </Button>
            )}
            <Button className="ml-auto max-sm:hidden" onClick={onClose}>취소</Button>
            <Button tone="primary" disabled={pending} className={cx("min-w-20", !expense && "max-sm:flex-1")} onClick={save}>{pending ? "저장 중" : "저장"}</Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <div role="group" aria-label="통화" className="flex flex-wrap items-center gap-1.5">
            {data.currencies.map((code) => (
              <Chip key={code} selected={code === currency} onClick={() => setCurrency(code)}>
                {CURRENCIES[code]?.symbol === "원" ? "₩" : CURRENCIES[code]?.symbol} {currencyName(code)}
              </Chip>
            ))}
            <select
              aria-label="다른 통화"
              value={data.currencies.includes(currency) ? "" : currency}
              onChange={(event) => event.target.value && setCurrency(event.target.value)}
              className={cx("h-[34px] max-w-32 rounded-full border bg-white px-2.5 !text-[13px]", data.currencies.includes(currency) ? "border-edge text-body" : "border-forest font-bold text-forest")}
            >
              <option value="">다른 통화</option>
              {Object.keys(CURRENCIES).filter((code) => !data.currencies.includes(code)).map((code) => (
                <option key={code} value={code}>{currencyName(code)}</option>
              ))}
            </select>
          </div>
          <label htmlFor={amountId} className="sr-only">금액</label>
          <div className="mt-3 flex items-baseline gap-1.5 border-b-2 border-forest pb-1.5 text-[32px] font-bold">
            <span aria-hidden="true" className="text-2xl">{currency === "KRW" ? "₩" : CURRENCIES[currency]?.symbol}</span>
            <input
              id={amountId}
              inputMode={digits ? "decimal" : "numeric"}
              autoComplete="off"
              autoFocus={!expense}
              placeholder="0"
              value={amount}
              onChange={(event) => setAmount(formatTyping(event.target.value, digits))}
              className="w-full min-w-0 bg-transparent !text-[32px] font-bold outline-none placeholder:text-faint"
            />
          </div>
          {foreign && (
            <div className="mt-2 text-[13px] text-muted" aria-live="polite">
              {typing ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={rateId}>{failed ? "환율을 가져오지 못했어요. " : ""}1 {currencyName(currency)} =</label>
                  <input id={rateId} inputMode="decimal" value={manualRate} onChange={(event) => setManualRate(event.target.value.replace(/[^\d.]/g, "").slice(0, 12))} className={cx(INPUT, "!h-9 !w-28 text-right")} />원
                  {converted !== null && <b className="text-forest">{won(converted)}</b>}
                </div>
              ) : known?.rate ? (
                <>{shortDate(known.date)} 환율 {rateLabel(known.rate)}{converted !== null && <> → <b className="text-forest">약 {won(converted)}</b></>}</>
              ) : "환율을 찾고 있어요."}
              {!failed && known && (
                <button
                  type="button"
                  className="ml-2 underline"
                  onClick={() => {
                    if (!manual && known.rate) setManualRate(String(known.rate));
                    setManual(!manual);
                  }}
                >
                  {manual ? "자동 환율로" : "환율 직접 입력"}
                </button>
              )}
            </div>
          )}
        </div>

        <TextField label="어디에 썼나요?" maxLength={60} placeholder="예: 모츠나베 저녁" value={title} onChange={setTitle} />

        <div role="group" aria-label="분류">
          <Label>분류</Label>
          <div className="flex flex-wrap gap-1.5">
            {EXPENSE_CATEGORIES.map((item) => <Chip key={item} selected={item === category} onClick={() => setCategory(item)}>{EXPENSE_NAMES[item]}</Chip>)}
          </div>
        </div>

        <div role="group" aria-label="언제">
          <Label>언제</Label>
          <div className="flex flex-wrap gap-1.5">
            <Chip selected={day === null} onClick={() => setDay(null)}>출발 전</Chip>
            {data.days.map((item) => <Chip key={item.index} selected={item.index === day} onClick={() => setDay(item.index)}>{item.index}일차 {item.short}</Chip>)}
          </div>
          {day === null && <div className="mt-2 max-w-52"><DateInput label="결제한 날" value={spentOn} onChange={setSpentOn} /></div>}
        </div>

        <div role="group" aria-label="누가 냈나요?">
          <Label>누가 냈나요?</Label>
          <div className="grid grid-cols-3 gap-1.5">
            {people.map((person) => (
              <button
                key={person.id}
                type="button"
                aria-pressed={payer === person.id}
                onClick={() => setPayer(person.id)}
                className={cx("flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-[10px] border px-2 text-sm", payer === person.id ? "border-forest bg-forest-soft font-bold" : "border-edge bg-white hover:bg-hair")}
              >
                <Avatar name={person.name} color={person.color} size={22} /><span className="truncate">{person.name}</span>
              </button>
            ))}
          </div>
        </div>

        <fieldset>
          <legend className="sr-only">누구랑 나누나요?</legend>
          <div className="flex items-baseline justify-between">
            <span aria-hidden="true" className="text-[13px] font-bold">누구랑 나누나요?</span>
            <span className="text-xs text-muted">{members.length}명이 똑같이</span>
          </div>
          <ul className="divide-y divide-hair">
            {people.map((person) => {
              const joined = members.includes(person.id);
              return (
                <li key={person.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={joined}
                      onChange={() => setMembers(joined ? members.filter((id) => id !== person.id) : [...members, person.id])}
                      className="h-5 w-5 accent-forest"
                    />
                    <Avatar name={person.name} color={person.color} size={26} />
                    <span className="flex-1">{person.name}</span>
                    <b>{joined && value > 0 ? money(shareOf(value, members.length, digits), currency) : <span className="font-normal text-faint">–</span>}</b>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </div>
    </Modal>
  );
}
