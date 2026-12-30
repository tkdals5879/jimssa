"use client";

import { useState, useTransition } from "react";
import { ErrorText } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Modal } from "@/components/ui/modal";
import { cx } from "@/lib/cx";
import { PACK_CATEGORIES, PACK_NAMES, sameName, type PackCategory, type Suggestion } from "@/lib/pack";
import { addPackItems } from "@/server/pack-actions";
import type { PackData } from "@/server/pack-data";

type Personal = Exclude<PackCategory, "shared">;
type Picked = Record<string, { category: Personal; shared: boolean }>;

const SECTIONS = PACK_CATEGORIES.filter((category): category is Personal => category !== "shared");

export function TemplateDialog({ tripId, data, onClose }: { tripId: string; data: PackData; onClose: () => void }) {
  const has = (name: string) => data.items.some((item) => sameName(item.name, name));
  const fresh = !data.items.some((item) => !item.shared);
  const [picked, setPicked] = useState<Picked>(() => Object.fromEntries([
    ...(fresh ? data.template.essential.slice(0, 5).map((name) => [name, { category: "essential", shared: false }]) : []),
    ...data.hint.items.filter((item) => item.name === "변환 플러그").map((item) => [item.name, { category: item.category, shared: item.shared }]),
  ].filter(([name]) => !has(name as string))));
  const [section, setSection] = useState<Personal>("essential");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const count = Object.keys(picked).length;

  function toggle(name: string, category: Personal, shared = false) {
    setPicked(({ [name]: current, ...rest }) => (current ? rest : { ...rest, [name]: { category, shared } }));
  }

  function save() {
    startSaving(async () => {
      const result = await addPackItems(tripId, Object.entries(picked).map(([name, item]) => ({
        name, category: item.shared ? "shared" : item.category, custom_category_id: null,
      })));
      if (result.ok) onClose();
      else setError(result.error);
    });
  }

  const row = (item: Suggestion, tinted: boolean) => {
    const taken = has(item.name);
    const current = picked[item.name];
    return (
      <li key={item.name} className="flex min-h-12 items-center gap-2 py-1.5">
        <label className={cx("flex min-w-0 flex-1 items-center gap-2.5 text-[15px]", taken ? "text-faint" : "cursor-pointer text-ink")}>
          <input type="checkbox" checked={taken || Boolean(current)} disabled={taken} onChange={() => toggle(item.name, item.category, item.shared)} className="h-5 w-5 shrink-0 accent-forest" />
          <span className="min-w-0">{item.name}{item.reason && <span className="block text-xs text-muted">{item.reason}</span>}</span>
        </label>
        {taken && <span className="rounded bg-hair px-2 py-1 text-xs text-muted">이미 담김</span>}
        {!taken && current && (
          <span role="group" aria-label={`${item.name} 구분`} className="flex gap-1">
            {[false, true].map((shared) => (
              <Chip key={String(shared)} selected={current.shared === shared} className="!h-8" onClick={() => setPicked({ ...picked, [item.name]: { ...current, shared } })}>{shared ? "공용" : "개인"}</Chip>
            ))}
          </span>
        )}
        {!taken && !current && tinted && <span className="text-xs text-muted">{item.shared ? "공용" : "개인"}</span>}
      </li>
    );
  };

  return (
    <Modal
      title="템플릿에서 담기"
      onClose={onClose}
      footer={(
        <div className="flex flex-col gap-2">
          {error && <ErrorText>{error}</ErrorText>}
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>취소</Button>
            <Button tone="primary" disabled={!count || saving} onClick={save} className="max-sm:flex-1">{count ? `${count}개 담기` : "담을 물건을 골라 주세요"}</Button>
          </div>
        </div>
      )}
    >
      {data.hint.items.length > 0 && (
        <section aria-labelledby="pack-hint" className="mb-4 rounded-xl border border-sun/70 bg-note px-3.5 pb-1.5 pt-3">
          <h3 id="pack-hint" className="text-sm font-bold">{data.hint.title}</h3>
          <ul>{data.hint.items.map((item) => row(item, true))}</ul>
        </section>
      )}
      <div role="group" aria-label="카테고리" className="flex flex-wrap gap-1.5">
        {SECTIONS.map((category) => {
          const chosen = data.template[category].filter((name) => picked[name]).length;
          return <Chip key={category} selected={section === category} onClick={() => setSection(category)}>{PACK_NAMES[category]}{chosen > 0 && ` ${chosen}`}</Chip>;
        })}
      </div>
      <ul className="mt-2 divide-y divide-hair">
        {data.template[section].filter((name) => !data.hint.items.some((item) => item.name === name)).map((name) => row({ name, category: section, shared: false }, false))}
      </ul>
    </Modal>
  );
}
