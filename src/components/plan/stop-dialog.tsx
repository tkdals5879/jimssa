"use client";

import { useId, useState } from "react";
import { ErrorText, INPUT, Label, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { cx } from "@/lib/cx";
import type { DayPlan } from "@/lib/timeline";
import { CATEGORIES, CATEGORY_NAMES, type Category, type StopView } from "@/lib/trip-view";

export function CategoryChips({ value, onChange }: { value: Category; onChange: (value: Category) => void }) {
  return (
    <div role="group" aria-label="종류" className="flex flex-wrap gap-1.5">
      {CATEGORIES.map((category) => (
        <button
          key={category}
          type="button"
          aria-pressed={category === value}
          onClick={() => onChange(category)}
          className={cx("h-[34px] rounded-full border px-3 text-[13px]", category === value ? "border-forest bg-forest font-bold text-white" : "border-edge bg-white hover:bg-hair")}
        >
          {CATEGORY_NAMES[category]}
        </button>
      ))}
    </div>
  );
}

export type StopEdit = Pick<StopView, "title" | "address" | "memo" | "category"> & { day: number };

export function StopDialog({ stop, days, onSave, onRemove, onClose }: {
  stop: StopView;
  days: DayPlan[];
  onSave: (edit: StopEdit) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const memoId = useId();
  const dayId = useId();
  const [title, setTitle] = useState(stop.title);
  const [address, setAddress] = useState(stop.address ?? "");
  const [memo, setMemo] = useState(stop.memo ?? "");
  const [category, setCategory] = useState(stop.category);
  const [day, setDay] = useState(stop.day_index);
  const [error, setError] = useState("");

  const save = () => {
    if (!title.trim()) {
      setError("장소 이름을 적어 주세요.");
      return;
    }
    onSave({ title: title.trim(), address: address.trim() || null, memo: memo.trim() || null, category, day });
    onClose();
  };

  return (
    <Modal
      title="장소 고치기"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <Button
            tone="danger"
            onClick={() => {
              onRemove();
              onClose();
            }}
          >
            <Icon name="trash" size={14} />지우기
          </Button>
          <Button tone="primary" className="ml-auto min-w-24" onClick={save}>저장</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField label="이름" maxLength={80} value={title} onChange={setTitle} />
        <TextField label="주소" hint="선택" maxLength={200} value={address} onChange={setAddress} />
        <div>
          <Label>종류</Label>
          <CategoryChips value={category} onChange={setCategory} />
        </div>
        <div>
          <Label htmlFor={dayId}>가는 날</Label>
          <select id={dayId} value={day} onChange={(event) => setDay(Number(event.target.value))} className={INPUT}>
            {days.map((item) => (
              <option key={item.index} value={item.index}>{item.index}일차 {item.label}</option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor={memoId} hint="선택, 공유 링크에는 보이지 않아요">메모</Label>
          <textarea id={memoId} rows={3} maxLength={500} value={memo} onChange={(event) => setMemo(event.target.value)} className={cx(INPUT, "h-auto py-2.5 leading-relaxed")} />
        </div>
        <ErrorText>{error}</ErrorText>
      </div>
    </Modal>
  );
}
