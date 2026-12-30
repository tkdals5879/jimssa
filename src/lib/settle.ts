export type SettleExpense = { krw: number; payer: string | null; members: string[] };
export type Transfer = { from: string; to: string; amount: number };

export type Settlement = {
  total: number;
  unassigned: { count: number; amount: number };
  paid: Map<string, number>;
  balances: Map<string, number>;
  transfers: Transfer[];
};

export function settle(expenses: readonly SettleExpense[]): Settlement {
  const paid = new Map<string, number>();
  const balances = new Map<string, number>();
  const add = (map: Map<string, number>, key: string, amount: number) => map.set(key, (map.get(key) ?? 0) + amount);
  const unassigned = { count: 0, amount: 0 };
  let total = 0;

  for (const expense of expenses) {
    total += expense.krw;
    if (!expense.payer || !expense.members.length) {
      unassigned.count += 1;
      unassigned.amount += expense.krw;
      continue;
    }
    add(paid, expense.payer, expense.krw);
    const share = Math.floor(expense.krw / expense.members.length);
    for (const member of expense.members) {
      if (member === expense.payer) continue;
      add(balances, member, -share);
      add(balances, expense.payer, share);
    }
  }
  return { total, unassigned, paid, balances, transfers: planTransfers(balances) };
}

export function planTransfers(balances: ReadonlyMap<string, number>): Transfer[] {
  const givers = [...balances].filter(([, amount]) => amount < 0).map(([id, amount]) => ({ id, amount: -amount }));
  const takers = [...balances].filter(([, amount]) => amount > 0).map(([id, amount]) => ({ id, amount }));
  const transfers: Transfer[] = [];
  const pay = (giver: { id: string; amount: number }, taker: { id: string; amount: number }) => {
    const amount = Math.min(giver.amount, taker.amount);
    giver.amount -= amount;
    taker.amount -= amount;
    transfers.push({ from: giver.id, to: taker.id, amount });
  };
  for (const giver of givers) {
    const exact = takers.find((taker) => taker.amount > 0 && taker.amount === giver.amount);
    if (exact) pay(giver, exact);
  }
  const biggest = <T extends { amount: number }>(list: T[]) =>
    list.reduce<T | null>((best, item) => (item.amount > (best?.amount ?? 0) ? item : best), null);
  for (let giver = biggest(givers), taker = biggest(takers); giver && taker; giver = biggest(givers), taker = biggest(takers)) {
    pay(giver, taker);
  }
  return transfers.sort((a, b) => b.amount - a.amount);
}

export function shareOf(amount: number, people: number, digits: 0 | 2): number {
  if (!people) return 0;
  const unit = digits ? 100 : 1;
  return Math.floor((amount * unit) / people) / unit;
}
