"use client";

import { useState } from "react";
import { ExpenseDialog } from "@/components/settle/expense-dialog";
import { SettleSummary } from "@/components/settle/settle-summary";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { shortDate } from "@/lib/dates";
import { EXPENSE_NAMES, rateLabel, type ExpenseView } from "@/lib/expense-view";
import { money, won } from "@/lib/money";
import { settle } from "@/lib/settle";
import type { SettleData } from "@/server/settle-data";

type Period = "all" | "before" | number;

function noteOf(expense: ExpenseView): string | null {
  if (expense.leg_state === "auto") return expense.estimated ? "일정에서 가져온 예상 요금이에요" : "일정에서 자동으로 가져왔어요";
  if (expense.leg_state === "edited" && expense.original_amount && expense.original_amount !== expense.amount) {
    return `일정의 ${money(expense.original_amount, expense.currency)}을 실제 금액으로 바꿨어요`;
  }
  return expense.day_index === null ? `${shortDate(expense.spent_on)} 결제` : null;
}

function Amounts({ expense, display }: { expense: ExpenseView; display: SettleData["moneyDisplay"] }) {
  const local = money(expense.amount, expense.currency);
  if (expense.currency === "KRW") return <><b className="text-[15px]">{local}</b><span className="block text-xs text-muted">원화 결제</span></>;
  const rate = `환율 ${rateLabel(expense.fx_rate)}`;
  return (
    <>
      <b className="text-[15px]">{display === "krw" ? won(expense.krw_amount) : local}</b>
      <span className="block text-xs text-muted">{display === "krw" ? local : display === "both" ? won(expense.krw_amount) : null}{display === "local" ? rate : ` · ${rate}`}</span>
    </>
  );
}

export function SettleView({ tripId, data }: { tripId: string; data: SettleData }) {
  const [period, setPeriod] = useState<Period>("all");
  const [editing, setEditing] = useState<ExpenseView | "new" | null>(null);
  const { expenses } = data;
  const result = settle(expenses.map((item) => ({ krw: item.krw_amount, payer: item.payer_id, members: item.members })));
  const person = (id: string | null) => data.people.find((item) => item.id === id);

  const groups = [
    { key: "before" as Period, title: "출발 전", detail: "예약", items: expenses.filter((item) => item.day_index === null) },
    ...data.days.map((day) => ({ key: day.index as Period, title: `${day.index}일차`, detail: day.label, items: expenses.filter((item) => item.day_index === day.index) })),
  ].filter((group) => group.items.length);
  const chosen = groups.some((group) => group.key === period) ? period : "all";

  return (
    <div className="mx-auto max-w-[1440px] lg:grid lg:min-h-full lg:grid-cols-[380px_1fr]">
      <aside className="p-4 pb-0 lg:border-r lg:border-line lg:px-6 lg:py-7"><SettleSummary data={data} result={result} /></aside>
      <section aria-labelledby="expenses" className="p-4 lg:bg-white lg:px-7 lg:py-6">
        <div className="flex items-center justify-between">
          <h2 id="expenses" className="text-lg font-bold lg:text-xl">지출 <span className="font-normal">{expenses.length}건</span></h2>
          {expenses.length > 0 && <Button tone="primary" onClick={() => setEditing("new")}><Icon name="plus" size={13} />지출 추가</Button>}
        </div>

        {!expenses.length && (
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
            <Icon name="receipt" size={34} className="text-faint" />
            <h3 className="text-base font-bold">아직 기록한 지출이 없어요</h3>
            <p className="text-sm leading-relaxed text-muted">항공권이나 숙소처럼 미리 낸 돈부터 적어 보세요. 누가 누구에게 얼마 보내면 되는지 자동으로 계산해요.</p>
            <Button tone="primary" onClick={() => setEditing("new")}><Icon name="plus" size={13} />첫 지출 추가</Button>
            <p className="mt-3 text-xs leading-relaxed text-muted">여행 중에는 일정에서 고른 교통비가 자동으로 들어와요. 결제한 사람만 정해 주면 돼요.</p>
          </div>
        )}

        {expenses.length > 0 && (
          <div role="group" aria-label="기간" className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            <Chip selected={chosen === "all"} onClick={() => setPeriod("all")}>전체</Chip>
            {groups.map((group) => (
              <Chip key={group.key} selected={chosen === group.key} onClick={() => setPeriod(group.key)}>
                {group.title}{typeof group.key === "number" && ` ${data.days[group.key - 1]?.short}`}
              </Chip>
            ))}
          </div>
        )}

        {groups.filter((group) => chosen === "all" || group.key === chosen).map((group) => (
          <section key={group.key} aria-label={`${group.title} 지출`} className="mt-4 overflow-hidden rounded-xl border border-line bg-white lg:mt-5 lg:rounded-none lg:border-0">
            <h3 className="flex items-baseline justify-between border-b border-line px-3.5 py-3 text-[15px] font-bold lg:border-b-2 lg:border-forest lg:px-1 lg:pb-2">
              <span>{group.title} <span className="text-[13px] font-normal text-muted">{group.detail}</span></span>
              <span className="text-sm"><span className="font-normal text-muted">합계</span> {won(group.items.reduce((sum, item) => sum + item.krw_amount, 0))}</span>
            </h3>
            <ul className="divide-y divide-line">
              {group.items.map((expense) => {
                const payer = person(expense.payer_id);
                const note = noteOf(expense);
                return (
                  <li key={expense.id}>
                    <button
                      type="button"
                      onClick={() => setEditing(expense)}
                      aria-label={`${expense.title} ${money(expense.amount, expense.currency)}, 고치기`}
                      className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 px-3.5 py-3 text-left hover:bg-canvas lg:grid-cols-[60px_1fr_170px_150px] lg:px-1"
                    >
                      <span className="hidden text-xs text-body lg:block">{EXPENSE_NAMES[expense.category]}</span>
                      <span className="min-w-0">
                        <span className="block text-[15px] font-bold">{expense.title}</span>
                        <span className="mt-1 flex items-center gap-1.5 text-[13px] text-body lg:hidden">
                          {EXPENSE_NAMES[expense.category]} ·
                          {payer ? <><Avatar name={payer.name} color={payer.color} size={18} />{payer.name} 결제</> : <b className="text-alert">결제한 사람을 정해 주세요</b>}
                        </span>
                        {note && <span className="mt-0.5 block text-xs text-muted">{note}</span>}
                      </span>
                      <span className="hidden text-[13px] lg:block">
                        {payer ? <span className="flex items-center gap-1.5"><Avatar name={payer.name} color={payer.color} size={20} />{payer.name} 결제</span> : <b className="text-xs text-alert">결제한 사람을 정해 주세요</b>}
                        <Joined data={data} expense={expense} />
                      </span>
                      <span className="text-right">
                        <Amounts expense={expense} display={data.moneyDisplay} />
                        <span className="flex justify-end lg:hidden"><Joined data={data} expense={expense} /></span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {expenses.some((item) => item.currency !== "KRW") && (
          <p className="mt-4 text-xs leading-relaxed text-muted">외화 지출은 지출한 날의 환율로 원화를 계산해요. 아직 오지 않은 날은 오늘 환율로 계산해 두고, 그날이 지나면 맞춰요.</p>
        )}
      </section>
      {editing && <ExpenseDialog tripId={tripId} data={data} expense={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Joined({ data, expense }: { data: SettleData; expense: ExpenseView }) {
  const joined = data.people.filter((person) => expense.members.includes(person.id));
  return (
    <span className="mt-1 flex gap-0.5" role="img" aria-label={`나눈 사람: ${joined.map((person) => person.name).join(", ")}`}>
      {joined.map((person) => <Avatar key={person.id} name={person.name} color={person.color} size={18} />)}
    </span>
  );
}
