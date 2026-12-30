import type { ReactNode } from "react";
import { useOpenShare } from "@/components/share/share-dialog";
import { Avatar } from "@/components/ui/avatar";
import { EXPENSE_CATEGORIES, EXPENSE_NAMES } from "@/lib/expense-view";
import { money, won } from "@/lib/money";
import type { Settlement } from "@/lib/settle";
import type { SettleData } from "@/server/settle-data";

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="text-[15px] font-bold">{children}</h2>;
}

function Spending({ data }: { data: SettleData }) {
  const before = data.expenses.filter((item) => item.day_index === null).reduce((sum, item) => sum + item.krw_amount, 0);
  const local = data.expenses.filter((item) => item.day_index !== null);
  const currencies = [...new Set(local.map((item) => item.currency))];
  const single = currencies.length === 1 ? currencies[0]! : "KRW";
  const valueOf = (items: typeof local) => items.reduce((sum, item) => sum + (single === "KRW" ? item.krw_amount : item.amount), 0);
  const krw = local.reduce((sum, item) => sum + item.krw_amount, 0);
  const rows = EXPENSE_CATEGORIES.map((category) => ({ category, amount: valueOf(local.filter((item) => item.category === category)) }))
    .filter((row) => row.amount > 0).sort((a, b) => b.amount - a.amount);
  const most = rows[0]?.amount ?? 1;
  return (
    <section>
      <Heading>어디에 썼나</Heading>
      <dl className="mt-3 text-[13px]">
        <div className="flex justify-between border-b border-line pb-2.5"><dt>출발 전 예약</dt><dd><b>{won(before)}</b></dd></div>
        <div className="flex justify-between pt-2.5">
          <dt>현지에서 쓴 돈</dt>
          <dd><b>{money(valueOf(local), single)}</b>{single !== "KRW" && <span className="text-muted"> ({won(krw)})</span>}</dd>
        </div>
      </dl>
      <ul className="mt-3 flex flex-col gap-2 text-xs">
        {rows.map((row) => (
          <li key={row.category} className="grid grid-cols-[36px_1fr_auto] items-center gap-3">
            <span>{EXPENSE_NAMES[row.category]}</span>
            <span aria-hidden="true" className="h-2 bg-hair"><span className="block h-full bg-coral" style={{ width: `${Math.max(2, (row.amount / most) * 100)}%` }} /></span>
            <span className="min-w-16 text-right">{money(row.amount, single)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SettleSummary({ data, result }: { data: SettleData; result: Settlement }) {
  const active = data.people.filter((person) => person.active);
  const shown = data.people.filter((person) => person.active || result.paid.has(person.id) || result.balances.get(person.id));
  const nameOf = (id: string) => data.people.find((person) => person.id === id)?.name ?? "일행";
  const openShare = useOpenShare();
  const alone = active.length < 2 && shown.length < 2;
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white lg:rounded-none lg:border-0 lg:bg-transparent">
      <section className="bg-forest px-4 py-4 text-white lg:bg-transparent lg:p-0 lg:text-forest">
        <h1 className="text-[13px] font-normal opacity-90">이번 여행 총 경비 · {active.length}명</h1>
        <p className="mt-0.5 text-[30px] font-bold leading-tight lg:text-[34px]">{won(result.total)}</p>
        {!alone && data.expenses.length > 0 && <p className="mt-1 text-[13px] opacity-90">1인 평균 {won(result.total / Math.max(1, active.length))}</p>}
      </section>
      {data.expenses.length > 0 && <div className="flex flex-col gap-6 p-4 lg:gap-9 lg:px-0 lg:pt-9">
        {alone ? (
          <p className="rounded-[10px] bg-note px-4 py-3 text-[13px] leading-relaxed text-body">
            혼자 가는 여행이라 나눌 돈이 없어요. 일행을 초대하면 누가 얼마 보내면 되는지 계산해 드려요.
            <button type="button" onClick={openShare} className="mt-1.5 block font-bold text-forest underline">일행 초대하기</button>
          </p>
        ) : (
          <>
            <section>
              <Heading>누가 얼마 냈나</Heading>
              <ul className="mt-1 divide-y divide-line lg:mt-2">
                {shown.map((person) => (
                  <li key={person.id} className="flex items-center gap-2.5 py-2.5 text-[15px]">
                    <Avatar name={person.name} color={person.color} size={26} />
                    <span className="min-w-0 flex-1 truncate">{person.name}{!person.active && <span className="text-xs text-muted"> (나감)</span>}</span>
                    <b>{won(result.paid.get(person.id) ?? 0)}</b>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-label="이렇게 보내면 끝나요">
              <Heading>이렇게 보내면 끝나요</Heading>
              {result.transfers.length ? (
                <ul className="mt-2 flex flex-col gap-1.5 lg:gap-0 lg:divide-y lg:divide-line">
                  {result.transfers.map((transfer) => (
                    <li key={`${transfer.from}${transfer.to}`} className="flex items-center justify-between gap-3 rounded-lg bg-coral-soft px-3 py-2.5 text-[15px] font-bold lg:rounded-none lg:bg-transparent lg:px-0 lg:py-3">
                      <span>{nameOf(transfer.from)} <span aria-label="에게서" className="mx-1 font-normal">→</span> {nameOf(transfer.to)}</span>
                      <span>{won(transfer.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[13px] text-muted">서로 보낼 돈이 없어요.</p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-muted">각자 참여한 지출만 나눠서 계산했어요. 끝전은 결제한 사람이 부담해요.</p>
              {result.unassigned.count > 0 && (
                <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 text-xs leading-relaxed text-warn">
                  결제한 사람을 정하지 않은 지출 {result.unassigned.count}건({won(result.unassigned.amount)})은 총 경비에만 들어가고, 보낼 돈에는 아직 빠져 있어요.
                </p>
              )}
            </section>
          </>
        )}
        <Spending data={data} />
      </div>}
    </div>
  );
}
