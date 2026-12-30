"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-lg font-bold">잠시 문제가 생겼어요</h1>
      <p className="text-sm leading-relaxed text-muted">저장한 내용은 그대로 있어요. 다시 시도해 주세요.</p>
      <Button tone="dark" className="mt-2" onClick={reset}>다시 시도</Button>
    </main>
  );
}
