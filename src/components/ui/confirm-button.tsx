"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ConfirmButton({ label, question, confirm, disabled, onConfirm }: {
  label: string;
  question: string;
  confirm: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button tone="danger" disabled={disabled} onClick={() => setAsking(true)}>{label}</Button>;
  return (
    <div role="group" aria-label={label} className="w-full rounded-[10px] border border-[#F1B5B5] bg-[#FFF5F5] p-3.5">
      <p className="text-[13px] leading-relaxed text-body">{question}</p>
      <div className="mt-2.5 flex justify-end gap-2">
        <Button size="sm" onClick={() => setAsking(false)}>취소</Button>
        <Button size="sm" tone="danger" disabled={disabled} onClick={onConfirm}>{confirm}</Button>
      </div>
    </div>
  );
}
