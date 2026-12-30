"use client";

import { useState, useTransition } from "react";
import { ErrorText } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { PlaceHit } from "@/lib/places";
import { searchLodgings } from "@/server/place-actions";

export function LodgingSearch({ airport, title, placed, onPick }: { airport: string; title: string; placed: boolean; onPick: (hit: PlaceHit) => void }) {
  const [hits, setHits] = useState<PlaceHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted">{placed ? <span className="flex items-center gap-1.5 text-forest"><Icon name="pin" size={13} />지도 위치가 정해졌어요</span> : "이름을 적고 찾으면 지도와 이동 시간에 쓰여요."}</p>
        <Button
          size="sm"
          disabled={pending}
          onClick={() => startTransition(async () => {
            const result = await searchLodgings(airport, title);
            setHits(result.ok ? result.data : null);
            setError(result.ok ? null : result.error);
          })}
        >
          <Icon name="search" size={13} />{pending ? "찾는 중" : "숙소 찾기"}
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
      {hits && (
        <div aria-live="polite" className="rounded-[10px] border border-line px-3 py-1">
          {hits.length ? (
            <>
              <ul className="divide-y divide-hair">
                {hits.map((hit) => (
                  <li key={hit.id}>
                    <button
                      type="button"
                      className="block w-full py-2.5 text-left hover:bg-hair"
                      onClick={() => {
                        onPick(hit);
                        setHits(null);
                      }}
                    >
                      <span className="block text-sm font-bold">{hit.title}</span>
                      <span className="block text-xs text-muted">{hit.address}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p translate="no" className="py-1.5 text-right text-xs text-muted">Google Maps</p>
            </>
          ) : <p className="py-3 text-[13px] text-muted">맞는 숙소가 없어요. 이름을 짧게 적거나, 그대로 두고 직접 적어도 돼요.</p>}
        </div>
      )}
    </div>
  );
}
