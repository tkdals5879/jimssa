import { describe, expect, it } from "vitest";
import { settle, shareOf, type SettleExpense } from "@/lib/settle";

const [a, b, c] = ["상민", "지수", "현우"];
const all = [a, b, c];

describe("정산", () => {
  it("시안의 여행을 같은 금액으로 정산한다", () => {
    const result = settle([
      { krw: 720000, payer: a, members: all }, { krw: 390000, payer: b, members: all },
      { krw: 7020, payer: c, members: all }, { krw: 86400, payer: a, members: all }, { krw: 37800, payer: b, members: [a, b] },
      { krw: 13575, payer: c, members: all }, { krw: 5430, payer: a, members: all }, { krw: 9955, payer: b, members: all },
    ]);
    expect(result.total).toBe(1270180);
    expect(Object.fromEntries(result.paid)).toEqual({ 상민: 811830, 지수: 437755, 현우: 20595 });
    expect(result.transfers).toEqual([{ from: c, to: a, amount: 382137 }, { from: c, to: b, amount: 8061 }]);
  });
  it("끝전은 결제한 사람이 부담한다", () => {
    const result = settle([{ krw: 10000, payer: a, members: all }]);
    expect(result.transfers.map((item) => item.amount)).toEqual([3333, 3333]);
  });
  it("결제자가 참여하지 않은 지출과 결제자를 모르는 지출", () => {
    const result = settle([{ krw: 1000, payer: a, members: [b] }, { krw: 5000, payer: null, members: all }]);
    expect(result.transfers).toEqual([{ from: b, to: a, amount: 1000 }]);
    expect(result).toMatchObject({ total: 6000, unassigned: { count: 1, amount: 5000 } });
  });
  it("어떤 지출이어도 보낸 돈과 받은 돈이 맞고 사람 수보다 적게 보낸다", () => {
    let seed = 7;
    const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
    const people = ["1", "2", "3", "4", "5", "6"];
    for (let round = 0; round < 300; round += 1) {
      const expenses: SettleExpense[] = Array.from({ length: 1 + random(12) }, () => ({
        krw: random(500000), payer: people[random(6)]!, members: people.filter(() => random(3) > 0),
      }));
      const { balances, transfers } = settle(expenses);
      const left = new Map(balances);
      for (const { from, to, amount } of transfers) {
        expect(amount).toBeGreaterThan(0);
        left.set(from, left.get(from)! + amount);
        left.set(to, left.get(to)! - amount);
      }
      expect([...left.values()].every((value) => value === 0)).toBe(true);
      expect(transfers.length).toBeLessThan(people.length);
    }
  });
  it("한 사람 몫을 통화 단위에 맞춘다", () => {
    expect(shareOf(4200, 2, 0)).toBe(2100);
    expect(shareOf(100, 3, 0)).toBe(33);
    expect(shareOf(10, 3, 2)).toBe(3.33);
    expect(shareOf(10, 0, 2)).toBe(0);
  });
});
