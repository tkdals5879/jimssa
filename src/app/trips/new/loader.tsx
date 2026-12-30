"use client";

import dynamic from "next/dynamic";

export const WizardLoader = dynamic(() => import("./wizard"), {
  ssr: false,
  loading: () => <p className="p-10 text-center text-sm text-muted">불러오는 중이에요.</p>,
});
