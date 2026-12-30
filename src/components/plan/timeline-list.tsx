"use client";

import {
  closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, type ReactNode } from "react";
import { StayEditor } from "@/components/plan/stay-editor";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/lib/cx";
import { clockWithDay, duration } from "@/lib/dates";
import type { Anchor, DayPlan, Hop, StopNode } from "@/lib/timeline";

const CARD = "rounded-[10px] border border-edge bg-white px-3.5 py-3";
const UNKNOWN = "도착 시각 미정";

function AnchorCard({ anchor, time }: { anchor: Anchor; time: string }) {
  return (
    <div className={CARD}>
      <p className="text-[13px] font-bold">{time}</p>
      <p className="mt-1 flex items-center gap-2 text-[15px] font-bold">
        <span aria-hidden="true" className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded border-2 border-ink text-ink">
          {anchor.kind === "airport" ? <Icon name="plane" size={13} /> : <span className="text-[11px]">숙</span>}
        </span>
        {anchor.title}
      </p>
      {anchor.detail && <p className="mt-1 text-xs text-muted">{anchor.detail}</p>}
    </div>
  );
}

function StopCard({ node, readOnly, onStay, onEdit }: { node: StopNode; readOnly: boolean; onStay: (minutes: number) => void; onEdit: () => void }) {
  const [staying, setStaying] = useState(false);
  const { stop } = node;
  return (
    <>
      <p className={cx("text-[13px] font-bold", node.arrive === null && "text-muted")}>
        {node.arrive === null ? UNKNOWN : `${clockWithDay(node.arrive)} 도착`}
      </p>
      <h3 className="mt-1 flex items-center gap-2 pr-1 text-[15px] font-bold">
        <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-coral text-xs text-ink">{node.number}</span>
        <span className="min-w-0">{stop.title}</span>
      </h3>
      {stop.address && <p className="mt-1 text-xs text-muted">{stop.address}</p>}
      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-body">
        {readOnly ? (
          <span>체류 <b>{duration(stop.stay_min)}</b></span>
        ) : (
          <button
            type="button"
            aria-expanded={staying}
            onClick={() => setStaying(!staying)}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-edge bg-white px-2 hover:bg-hair"
          >
            체류 <b>{duration(stop.stay_min)}</b> <Icon name="pencil" size={11} />
          </button>
        )}
        <span>{node.depart === null ? "출발 시각 미정" : `${clockWithDay(node.depart)} 출발`}</span>
      </p>
      {node.warning && <p className="mt-2 inline-block rounded bg-sun px-2 py-1 text-xs font-bold text-ink">{node.warning}</p>}
      {node.hoursUnknown && <p className="mt-2 text-xs text-muted">영업시간 정보 없음</p>}
      {stop.memo && (
        <button type="button" onClick={onEdit} className="mt-2 block w-full whitespace-pre-wrap rounded bg-note px-2 py-1.5 text-left text-xs leading-relaxed text-body">
          {stop.memo}
        </button>
      )}
      {staying && <StayEditor title={stop.title} value={stop.stay_min} onChange={onStay} onClose={() => setStaying(false)} />}
    </>
  );
}

function SortableStop({ node, hop, dragging, onStay, onEdit }: {
  node: StopNode;
  hop: ReactNode;
  dragging: boolean;
  onStay: (minutes: number) => void;
  onEdit: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: node.stop.id });
  const icon = "flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-hair";
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx("relative", isDragging && "z-10")}
    >
      <div className={cx(dragging && "pointer-events-none opacity-30")}>{hop}</div>
      <div {...listeners} className={cx(CARD, "relative select-none [-webkit-touch-callout:none]", isDragging && "border-forest shadow-lg")}>
        <div className="absolute right-1.5 top-1.5 flex">
          <button type="button" aria-label={`${node.stop.title} 고치기`} onClick={onEdit} className={icon}><Icon name="more" /></button>
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            aria-label={`${node.stop.title} 순서 바꾸기`}
            className={cx(icon, "cursor-grab touch-none")}
          >
            <Icon name="grip" size={14} />
          </button>
        </div>
        <div className="[&>p:first-child]:pr-20">
          <StopCard node={node} readOnly={false} onStay={onStay} onEdit={onEdit} />
        </div>
      </div>
    </li>
  );
}

export function TimelineList({ day, readOnly, renderHop, onReorder, onStay, onEdit }: {
  day: DayPlan;
  readOnly: boolean;
  renderHop: (hop: Hop) => ReactNode;
  onReorder: (ids: string[]) => void;
  onStay: (id: string, minutes: number) => void;
  onEdit: (id: string) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = day.nodes.map((node) => node.stop.id);
  const nameOf = (id: string | number | undefined) => day.nodes.find((node) => node.stop.id === id)?.stop.title ?? "장소";
  const placeOf = (id: string | number | undefined) => ids.indexOf(String(id)) + 1;

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(false);
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  const hopOf = (hop: Hop | null) => (hop ? renderHop(hop) : <div className="h-2.5" />);

  return (
    <div className="px-3.5 py-3.5 lg:px-5">
      {day.start && <AnchorCard anchor={day.start} time={`${clockWithDay(day.startAt)} 출발`} />}
      {!day.start && !day.flightOnly && (
        <p className="rounded-[10px] border border-dashed border-edge px-3.5 py-3 text-[13px] text-muted">
          {clockWithDay(day.startAt)}에 시작해요. 전날 숙소가 정해지면 여기서 출발하는 동선이 생겨요.
        </p>
      )}
      {day.flightOnly && (
        <p className="flex items-center gap-2 rounded-[10px] border border-dashed border-edge px-3.5 py-4 text-[13px] text-muted">
          <Icon name="plane" />비행기로 이동하는 날이에요.
        </p>
      )}

      {day.nodes.length === 0 && !day.flightOnly && (
        <div className="my-2.5 ml-2.5 flex flex-col items-center rounded-[10px] border border-dashed border-edge bg-white px-4 py-6 text-center">
          <Icon name="pin" size={26} className="text-faint" />
          <p className="mt-2 text-[15px] font-bold">{day.index}일차에 넣은 장소가 없어요</p>
          {!readOnly && (
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              위 칸에서 가고 싶은 곳을 찾아 넣어 보세요.
              <br />
              넣는 순서대로 동선이 이어져요.
            </p>
          )}
        </div>
      )}

      {readOnly ? (
        <ol>
          {day.nodes.map((node) => (
            <li key={node.stop.id}>
              {hopOf(node.hop)}
              <div className={CARD}><StopCard node={node} readOnly onStay={() => undefined} onEdit={() => undefined} /></div>
            </li>
          ))}
        </ol>
      ) : (
        <DndContext
          id="stops"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={() => setDragging(true)}
          onDragCancel={() => setDragging(false)}
          onDragEnd={onDragEnd}
          accessibility={{
            screenReaderInstructions: { draggable: "스페이스를 눌러 집고, 위아래 화살표로 옮긴 뒤 스페이스로 놓아요. 취소는 Esc예요." },
            announcements: {
              onDragStart: ({ active }) => `${nameOf(active.id)} 집었어요.`,
              onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)}, ${placeOf(over.id)}번째 자리예요.` : undefined),
              onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)}, ${placeOf(over.id)}번째에 놓았어요.` : "제자리에 두었어요."),
              onDragCancel: () => "옮기기를 취소했어요.",
            },
          }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol>
              {day.nodes.map((node) => (
                <SortableStop
                  key={node.stop.id}
                  node={node}
                  hop={hopOf(node.hop)}
                  dragging={dragging}
                  onStay={(minutes) => onStay(node.stop.id, minutes)}
                  onEdit={() => onEdit(node.stop.id)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      {day.end && (
        <>
          {day.endHop ? hopOf(day.endHop) : day.nodes.length > 0 && <div className="h-2.5" />}
          <AnchorCard anchor={day.end} time={day.endArrive === null ? UNKNOWN : `${clockWithDay(day.endArrive)} 도착`} />
        </>
      )}
    </div>
  );
}
