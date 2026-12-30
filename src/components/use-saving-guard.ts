"use client";

import { useLayoutEffect } from "react";

export function useSavingGuard(saving: boolean) {
  useLayoutEffect(() => {
    if (!saving) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    document.documentElement.dataset.saving = "true";
    window.addEventListener("beforeunload", warn);
    return () => {
      delete document.documentElement.dataset.saving;
      window.removeEventListener("beforeunload", warn);
    };
  }, [saving]);
}
