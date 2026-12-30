"use client";

import { useState } from "react";
import { ErrorText, Label, TextField } from "@/components/form/fields";
import { CategoryChips } from "@/components/plan/stop-dialog";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { clock, duration } from "@/lib/dates";
import type { DayPlan } from "@/lib/timeline";
import { DEFAULT_STAY, type Category } from "@/lib/trip-view";

export type NewStop = { title: string; address: string; category: Category; stay_min: number };

export function AddStop({ day, initial, pending, onAdd, onClose }: {
  day: DayPlan;
  initial: string;
  pending: boolean;
  onAdd: (stop: NewStop) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initial);
  const [address, setAddress] = useState("");
  const [category, setCategory] = useState<Category>("sight");
  const [error, setError] = useState("");
  const from = day.start ? `${day.start.kind === "airport" ? day.start.title : "숙소"}에서 ${clock(day.startAt)} 출발` : `${clock(day.startAt)} 출발`;

  return (
    <section aria-label={`${day.index}일차에 장소 추가`} className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="flex items-center gap-2 px-4 py-3.5">
        <button type="button" aria-label="일정으로 돌아가기" onClick={onClose} className="-ml-1 p-2"><Icon name="back" size={18} /></button>
        <div>
          <h2 className="text-[17px] font-bold">{day.index}일차에 장소 추가</h2>
          <p className="text-[13px] text-muted">{day.label} · {from}</p>
        </div>
      </div>
      <form
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) setError("장소 이름을 적어 주세요.");
          else onAdd({ title: title.trim(), address: address.trim(), category, stay_min: DEFAULT_STAY[category] });
        }}
      >
        <TextField label="장소 이름" maxLength={80} autoFocus placeholder="예: 쿠시다 신사" value={title} onChange={setTitle} />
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
    </section>
  );
}
