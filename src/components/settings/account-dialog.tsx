"use client";

import { useState, useTransition } from "react";
import { providerLabel } from "@/components/account-menu";
import { ErrorText, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Modal } from "@/components/ui/modal";
import { deleteAccount, renameMe } from "@/server/settings-actions";

export function AccountDialog({ name, provider, onClose }: { name: string; provider: string; onClose: () => void }) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <Modal title="내 계정" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          startTransition(async () => {
            const result = await renameMe(value);
            if (result.ok) onClose();
            else setError(result.error);
          });
        }}
      >
        <TextField label="이름" maxLength={20} value={value} onChange={setValue} />
        <p className="text-[13px] leading-relaxed text-muted">일행에게 이 이름으로 보여요. {providerLabel(provider)}으로 쓰고 있고, 이메일이나 전화번호는 화면에 보이지 않아요.</p>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" tone="primary" disabled={pending}>이름 저장</Button>
      </form>
      <div className="mt-6 flex flex-col items-start border-t border-hair pt-4">
        <ConfirmButton
          label="탈퇴하기"
          question="탈퇴하면 내가 만든 여행이 일행 모두에게서 지워지고, 되돌릴 수 없어요. 다른 사람이 만든 여행의 정산 기록에는 ‘탈퇴한 일행’으로 남아요."
          confirm="탈퇴하고 모두 지우기"
          disabled={pending}
          onConfirm={() => startTransition(async () => {
            const result = await deleteAccount();
            if (result && !result.ok) setError(result.error);
          })}
        />
      </div>
    </Modal>
  );
}
