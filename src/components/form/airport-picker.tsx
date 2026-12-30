"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { INPUT, Label } from "@/components/form/fields";
import { Icon } from "@/components/ui/icon";
import { findAirport, searchAirports, type Airport } from "@/lib/airports";
import { COUNTRIES } from "@/lib/countries";
import { cx } from "@/lib/cx";

function place(item: Airport) {
  const country = COUNTRIES[item.country]?.name ?? "";
  return country === item.city ? country : `${country} ${item.city}`;
}

export function AirportPicker({ label, value, onChange }: { label: string; value: string; onChange: (code: string) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [active, setActive] = useState(0);
  const selected = findAirport(value);
  const results = searchAirports(query);
  const open = editing && query.trim().length > 0;

  const pick = (item: Airport) => {
    onChange(item.code);
    setQuery("");
    setEditing(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" && results.length) {
      event.preventDefault();
      setActive((active + 1) % results.length);
    } else if (event.key === "ArrowUp" && results.length) {
      event.preventDefault();
      setActive((active - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      const item = results[active];
      if (item) pick(item);
    } else if (event.key === "Escape") {
      setEditing(false);
    }
  };

  if (selected && !editing) {
    return (
      <div>
        <Label>{label}</Label>
        <button
          type="button"
          aria-label={`${label}: ${selected.name} (${selected.code}), 바꾸기`}
          onClick={() => {
            setEditing(true);
            requestAnimationFrame(() => input.current?.focus());
          }}
          className="flex min-h-14 w-full items-center gap-2.5 rounded-[10px] border border-forest bg-white px-3 py-2 text-left"
        >
          <Icon name="plane" size={18} />
          <span className="min-w-0 flex-1 text-[15px] text-ink">
            {selected.name} ({selected.code})
            <span className="block text-xs text-muted">{place(selected)}</span>
          </span>
          <Icon name="check" className="text-ok" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && results.length ? `${id}-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          placeholder="도시나 공항 이름, 예: 후쿠오카"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setEditing(true);
            setActive(0);
          }}
          onFocus={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          onKeyDown={onKeyDown}
          className={cx(INPUT, "h-14 pl-10")}
        />
      </div>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-[10px] border border-line bg-white py-1 shadow-lg"
        >
          {results.map((item, index) => (
            <li
              key={item.code}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => pick(item)}
              className={cx("cursor-pointer px-3.5 py-2 text-[15px] text-ink", index === active && "bg-forest-soft")}
            >
              {item.name} ({item.code})
              <span className="block text-xs text-muted">{place(item)}</span>
            </li>
          ))}
          {!results.length && (
            <li role="option" aria-selected="false" aria-disabled="true" className="px-3.5 py-3 text-[13px] text-muted">
              찾는 공항이 없어요. 도시 이름이나 공항 코드로 찾아 보세요.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
