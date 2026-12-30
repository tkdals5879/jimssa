"use client";

import { useCallback, useOptimistic, useState, useTransition } from "react";
import { LOOKS, PackCard } from "@/components/pack/pack-card";
import { FIELD } from "@/components/pack/pack-item";
import { TemplateDialog } from "@/components/pack/template-dialog";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { Toast } from "@/components/ui/toast";
import { useSavingGuard } from "@/components/use-saving-guard";
import { PACK_CATEGORIES, PACK_NAMES, type NewPackItem, type PackItem } from "@/lib/pack";
import { addPackCategory, addPackItems, changePackItem, removePackCategory, removePackItem } from "@/server/pack-actions";
import type { PackData } from "@/server/pack-data";
import type { Result } from "@/server/result";

type Change =
  | { type: "add"; item: PackItem }
  | { type: "change"; id: string; change: Partial<PackItem> }
  | { type: "remove"; id: string };

function apply(items: PackItem[], change: Change): PackItem[] {
  if (change.type === "add") return [...items, change.item];
  if (change.type === "remove") return items.filter((item) => item.id !== change.id);
  return items.map((item) => (item.id === change.id ? { ...item, ...change.change } : item));
}

const FILTERS = [["all", "전체"], ["mine", "내 것"], ["shared", "공용"]] as const;

export function PackView({ tripId, data }: { tripId: string; data: PackData }) {
  const [items, change] = useOptimistic(data.items, apply);
  const [saving, startSaving] = useTransition();
  useSavingGuard(saving);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [picking, setPicking] = useState(false);
  const [byHand, setByHand] = useState(false);
  const [naming, setNaming] = useState(false);
  const [category, setCategory] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  function run(action: () => Promise<Result>, optimistic?: Change) {
    startSaving(async () => {
      if (optimistic) change(optimistic);
      const result = await action();
      if (!result.ok) setToast(result.error);
    });
  }

  function add(item: NewPackItem) {
    const draft: PackItem = { ...item, id: `new-${crypto.randomUUID()}`, shared: item.category === "shared", assignee_id: null, checked: false };
    if (filter === "mine" && draft.shared) setFilter("all");
    run(() => addPackItems(tripId, [item]), { type: "add", item: draft });
  }

  function edit(item: PackItem, next: Partial<PackItem>) {
    if (!item.id.startsWith("new-")) run(() => changePackItem(item.id, next), { type: "change", id: item.id, change: next });
  }

  const visible = items.filter((item) =>
    filter === "all" || (filter === "shared" ? item.shared : !item.shared || item.assignee_id === data.me.id));
  const done = visible.filter((item) => item.checked).length;
  const empty = !items.length && !data.categories.length && !byHand;
  const cards = [
    ...PACK_CATEGORIES.map((key) => ({ key: key as string, title: PACK_NAMES[key], category: key as PackItem["category"], custom: null as string | null })),
    ...data.categories.map((item) => ({ key: item.id, title: item.name, category: "custom" as const, custom: item.id })),
  ].filter((card) => {
    if (filter === "shared") return card.category === "shared";
    return filter === "all" || card.category !== "shared" || visible.some((item) => item.shared);
  });

  return (
    <div className={empty ? "mx-auto max-w-2xl p-4 lg:pt-8" : "mx-auto max-w-[1440px] p-4 lg:px-7 lg:py-6"}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h1 className="text-lg font-bold lg:text-xl">{data.me.name}의 짐</h1>
        <p className="ml-auto text-sm text-body lg:order-3 lg:ml-0">{empty ? "0개" : <><b>{done}</b> / {visible.length}개 챙김</>}</p>
        <div className="h-2 w-full overflow-hidden rounded-full bg-line lg:order-2 lg:w-44">
          <div className="h-full bg-forest transition-[width]" style={{ width: `${visible.length ? (done / visible.length) * 100 : 0}%` }} />
        </div>
        {!empty && (
          <div className="flex w-full items-center gap-1.5 lg:order-4 lg:ml-auto lg:w-auto">
            <div role="group" aria-label="보기" className="flex gap-1.5">
              {FILTERS.map(([key, name]) => <Chip key={key} selected={filter === key} onClick={() => setFilter(key)}>{name}</Chip>)}
            </div>
            <Button size="sm" className="ml-auto !h-[34px] lg:ml-3" onClick={() => setPicking(true)}>템플릿에서 담기</Button>
          </div>
        )}
      </div>

      {data.notes.map((note) => (
        <p key={note.title} className="mt-4 rounded-lg bg-note px-3.5 py-3 text-[13px] leading-relaxed text-body"><b className="mr-1.5 text-forest">{note.title}</b> {note.text}</p>
      ))}

      {empty ? (
        <div className="mt-5 flex flex-col items-center rounded-xl border border-line bg-white px-5 py-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-forest-soft"><Icon name="bag" size={30} /></span>
          <h2 className="mt-4 text-[17px] font-bold">아직 담은 물건이 없어요</h2>
          <p className="mt-2 max-w-[290px] text-sm leading-relaxed text-muted">자주 챙기는 물건을 템플릿에서 한 번에 담아 보세요. 여권처럼 꼭 필요한 것부터 골라 드려요.</p>
          <div className="mt-5 flex w-full max-w-[280px] flex-col gap-2">
            <Button tone="primary" size="lg" onClick={() => setPicking(true)}>템플릿에서 담기</Button>
            <Button size="lg" onClick={() => setByHand(true)}>직접 추가하기</Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid items-start gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4">
          {cards.map((card) => (
            <PackCard
              key={card.key}
              title={card.title}
              look={LOOKS[card.category]}
              items={visible.filter((item) => (card.custom ? item.custom_category_id === card.custom : item.category === card.category))}
              people={data.people}
              onAdd={(name) => add({ name, category: card.category, custom_category_id: card.custom })}
              onToggle={(item) => edit(item, { checked: !item.checked })}
              onSave={edit}
              onRemove={(item) => run(() => removePackItem(item.id), { type: "remove", id: item.id })}
              onRemoveCategory={card.custom ? () => run(() => removePackCategory(card.custom)) : undefined}
            />
          ))}
          {filter !== "shared" && (naming ? (
            <form
              className="flex flex-col gap-2 rounded-xl border border-dashed border-faint/70 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!category.trim()) return;
                run(() => addPackCategory(tripId, category));
                setCategory("");
                setNaming(false);
              }}
            >
              <input autoFocus aria-label="카테고리 이름" placeholder="예: 아이 짐" value={category} maxLength={20} onChange={(event) => setCategory(event.target.value)} className={FIELD} />
              <div className="flex justify-end gap-1.5">
                <Button size="sm" onClick={() => setNaming(false)}>취소</Button>
                <Button size="sm" tone="dark" type="submit">만들기</Button>
              </div>
            </form>
          ) : (
            <button type="button" onClick={() => setNaming(true)} className="flex h-[120px] flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-faint/70 text-sm font-bold text-body hover:bg-white">
              <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-muted"><Icon name="plus" size={14} /></span>
              카테고리 추가
            </button>
          ))}
        </div>
      )}
      {picking && <TemplateDialog tripId={tripId} data={data} onClose={() => setPicking(false)} />}
      <Toast text={toast} onDone={clearToast} />
    </div>
  );
}
