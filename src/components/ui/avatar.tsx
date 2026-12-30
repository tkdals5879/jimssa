import { cx } from "@/lib/cx";

const COLORS = [
  "#3D5A4E", "#7A6A9E", "#B06A3B", "#3F6FA8", "#A34D62", "#2F7F8C", "#8A6D1F", "#5B6B7A", "#94568C", "#4F7A3A",
];

export function personColor(index: number) {
  return COLORS[index % COLORS.length] ?? "#3D5A4E";
}

export function Avatar({ name, color, size = 28, ring }: { name: string; color: number; size?: number; ring?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-flex shrink-0 items-center justify-center rounded-full text-white", ring && "border-2 border-white")}
      style={{ width: size, height: size, background: personColor(color), fontSize: Math.round(size * 0.45) }}
    >
      {Array.from(name)[0] ?? "?"}
    </span>
  );
}

export function AvatarStack({ people, size = 28 }: { people: { id: string; name: string; color: number }[]; size?: number }) {
  const shown = people.slice(0, 5);
  return (
    <span
      role="img"
      aria-label={`일행 ${people.length}명: ${people.map((person) => person.name).join(", ")}`}
      className="inline-flex shrink-0 -space-x-1.5"
    >
      {shown.map((person) => (
        <Avatar key={person.id} name={person.name} color={person.color} size={size} ring />
      ))}
      {people.length > shown.length && (
        <span
          aria-hidden="true"
          className="inline-flex items-center justify-center rounded-full border-2 border-white bg-hair text-[11px] text-muted"
          style={{ width: size, height: size }}
        >
          +{people.length - shown.length}
        </span>
      )}
    </span>
  );
}
