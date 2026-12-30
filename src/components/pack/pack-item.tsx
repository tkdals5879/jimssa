"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/lib/cx";
import type { PackItem } from "@/lib/pack";
import type { PackData } from "@/server/pack-data";

export const FIELD = "h-10 w-full min-w-0 rounded-lg border border-edge bg-white px-3 text-base outline-none focus:border-forest lg:text-sm";

export function PackRow({ item, people, onToggle, onSave, onRemove }: {
  item: PackItem;
  people: PackData["people"];
  onToggle: () => void;
  onSave: (change: { name: string; assignee_id?: string | null }) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [assignee, setAssignee] = useState(item.assignee_id ?? "");
  const owner = people.find((person) => person.id === item.assignee_id);

  if (editing) {
    return (
      <li className="px-3 py-2">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            setEditing(false);
            onSave(item.shared ? { name, assignee_id: assignee || null } : { name });
          }}
        >
          <input autoFocus aria-label="물건 이름" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} className={FIELD} />
          {item.shared && (
            <select aria-label="챙길 사람" value={assignee} onChange={(event) => setAssignee(event.target.value)} className={FIELD}>
              <option value="">챙길 사람 정하지 않음</option>
              {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          )}
          <div className="flex gap-1.5">
            <Button size="sm" tone="danger" onClick={onRemove}>지우기</Button>
            <Button size="sm" className="ml-auto" onClick={() => setEditing(false)}>취소</Button>
            <Button size="sm" tone="dark" type="submit">저장</Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center pr-2">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-3 pl-3.5 text-[15px] lg:text-sm">
        <input type="checkbox" checked={item.checked} onChange={onToggle} className="h-5 w-5 shrink-0 accent-forest lg:h-[18px] lg:w-[18px]" />
        <span className={cx("min-w-0", item.checked ? "text-muted line-through" : "text-ink")}>{item.name}</span>
      </label>
      <button
        type="button"
        aria-label={`${item.name} 고치기${item.shared ? `, ${owner ? `${owner.name} 담당` : "담당 없음"}` : ""}`}
        onClick={() => {
          setName(item.name);
          setAssignee(item.assignee_id ?? "");
          setEditing(true);
        }}
        className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-[13px] text-body hover:bg-hair"
      >
        {item.shared && (owner ? <><Avatar name={owner.name} color={owner.color} size={20} />{owner.name}</> : <span className="text-muted">누가 챙길까요?</span>)}
        <Icon name="more" size={14} className="text-faint" />
      </button>
    </li>
  );
}
