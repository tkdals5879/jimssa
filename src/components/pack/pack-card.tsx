"use client";

import { useRef, useState, type FormEvent } from "react";
import { FIELD, PackRow } from "@/components/pack/pack-item";
import { Button } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import type { PackCategory, PackItem } from "@/lib/pack";
import type { PackData } from "@/server/pack-data";

export const LOOKS: Record<PackCategory | "custom", { color: string; soft: string; icon: IconName }> = {
  essential: { color: "#E8613F", soft: "#FFF0EC", icon: "passport" },
  clothes: { color: "#3F6FA8", soft: "#EDF2F9", icon: "shirt" },
  medicine: { color: "#2F8A5E", soft: "#EAF6EF", icon: "pill" },
  toiletry: { color: "#2F8FA0", soft: "#E7F4F6", icon: "drop" },
  electronics: { color: "#6E5E96", soft: "#F1EEF7", icon: "bolt" },
  shared: { color: "#B7860B", soft: "#FFF6DE", icon: "people" },
  custom: { color: "#5B6B7A", soft: "#EFF2F5", icon: "tag" },
};

export function PackCard({ title, look, items, people, onAdd, onToggle, onSave, onRemove, onRemoveCategory }: {
  title: string;
  look: (typeof LOOKS)[PackCategory];
  items: PackItem[];
  people: PackData["people"];
  onAdd: (name: string) => void;
  onToggle: (item: PackItem) => void;
  onSave: (item: PackItem, change: { name: string; assignee_id?: string | null }) => void;
  onRemove: (item: PackItem) => void;
  onRemoveCategory?: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [sure, setSure] = useState(false);
  const [name, setName] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const done = items.filter((item) => item.checked).length;

  function add(event: FormEvent) {
    event.preventDefault();
    input.current?.focus();
    if (!name.trim()) return;
    onAdd(name.trim());
    setName("");
  }

  return (
    <section aria-label={title} className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="px-3.5 pb-2.5 pt-3" style={{ background: look.soft }}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-[30px] w-[30px] items-center justify-center rounded-lg text-white" style={{ background: look.color }}><Icon name={look.icon} size={16} /></span>
          <h2 className="min-w-0 flex-1 truncate text-base font-bold">{title}</h2>
          <span className="text-[13px] font-bold text-body">{items.length > 0 && done === items.length ? "다 챙겼어요" : `${done} / ${items.length}`}</span>
          {onRemoveCategory && (
            <button type="button" aria-label={`${title} 카테고리 지우기`} onClick={() => (items.length ? setSure(true) : onRemoveCategory())} className="-mr-1.5 p-1.5 text-muted"><Icon name="trash" size={15} /></button>
          )}
        </div>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-black/10">
          <div className="h-full transition-[width]" style={{ background: look.color, width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
        </div>
        {sure && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px] text-body">
            <p className="w-full">안에 있는 물건 {items.length}개도 같이 지워져요.</p>
            <Button size="sm" onClick={() => setSure(false)}>취소</Button>
            <Button size="sm" tone="danger" onClick={onRemoveCategory}>모두 지우기</Button>
          </div>
        )}
      </div>
      <ul className="pt-1.5">
        {items.map((item) => (
          <PackRow key={item.id} item={item} people={people} onToggle={() => onToggle(item)} onSave={(change) => onSave(item, change)} onRemove={() => onRemove(item)} />
        ))}
      </ul>
      <div className="px-3 pb-3 pt-1">
        {adding ? (
          <form onSubmit={add} className="flex gap-1.5">
            <input ref={input} autoFocus aria-label={`${title}에 추가할 물건`} placeholder="물건 이름" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} className={FIELD} />
            <Button type="submit" tone="dark" className="px-3">추가</Button>
            <Button className="px-3" onClick={() => setAdding(false)}>닫기</Button>
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-faint/70 bg-canvas text-sm font-bold text-body hover:bg-hair lg:h-10 lg:text-[13px]">
            <Icon name="plus" size={13} />{title}에 추가
          </button>
        )}
      </div>
    </section>
  );
}
