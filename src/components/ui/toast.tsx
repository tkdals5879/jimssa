"use client";

import { useEffect } from "react";

export function Toast({ text, onDone }: { text: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!text) return;
    const timer = setTimeout(onDone, 5000);
    return () => clearTimeout(timer);
  }, [text, onDone]);

  return (
    <div role="status" aria-live="assertive" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8">
      {text && <p className="max-w-md rounded-[10px] bg-ink px-4 py-3 text-sm leading-relaxed text-white shadow-lg">{text}</p>}
    </div>
  );
}
