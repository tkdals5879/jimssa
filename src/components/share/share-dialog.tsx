"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { providerLabel } from "@/components/account-menu";
import { ErrorText } from "@/components/form/fields";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { withParticle } from "@/lib/korean";
import { approveMember, removeMember, rotateLink } from "@/server/share-actions";
import type { Result } from "@/server/result";
import type { ShareData } from "@/server/share-data";

const OpenShare = createContext<() => void>(() => undefined);

export function useOpenShare() {
  return useContext(OpenShare);
}

export function ShareProvider({ data, children }: { data: ShareData; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <OpenShare.Provider value={() => setOpen(true)}>
      {children}
      {open && <ShareDialog data={data} onClose={() => setOpen(false)} />}
    </OpenShare.Provider>
  );
}

export function ShareButton({ waiting }: { waiting: number }) {
  const open = useOpenShare();
  return (
    <Button tone="primary" className="relative !h-9 !px-3" onClick={open} aria-label={waiting ? `공유, 참여 요청 ${waiting}명` : "공유"}>
      공유
      {waiting > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] text-white">{waiting}</span>}
    </Button>
  );
}

const CARD = "rounded-xl border border-line p-3.5";

function ShareDialog({ data, onClose }: { data: ShareData; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (work: () => Promise<Result>, done?: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await work();
      if (result.ok) done?.();
      else setError(result.error);
    });
  };

  const copy = async () => {
    if (!data.url) return;
    try {
      await navigator.clipboard.writeText(data.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("복사하지 못했어요. 주소를 길게 눌러 직접 복사해 주세요.");
    }
  };

  return (
    <Modal title="공유·일행" onClose={onClose} footer={<div className="flex justify-end"><Button onClick={onClose}>닫기</Button></div>}>
      <div className="flex flex-col gap-3.5">
        <ErrorText>{error}</ErrorText>
        <section aria-labelledby="share-link" className={CARD}>
          <h3 id="share-link" className="text-sm font-bold">공유 링크</h3>
          <div className="mt-2.5 flex gap-1.5">
            <div className="relative min-w-0 flex-1">
              <Icon name="link" size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                readOnly
                aria-label="공유 링크 주소"
                value={data.url?.replace(/^https?:\/\//, "") ?? ""}
                onFocus={(event) => event.target.select()}
                className="h-11 w-full truncate rounded-[10px] border border-edge bg-white pl-8 pr-2 text-sm text-ink"
              />
            </div>
            <Button tone="dark" className="!h-11" onClick={copy}><Icon name={copied ? "check" : "copy"} size={14} />{copied ? "복사했어요" : "복사"}</Button>
          </div>
          <p className="mt-2.5 text-[13px] leading-relaxed text-muted">링크를 받은 사람은 로그인 없이 일정을 볼 수 있어요. 숙소 위치와 항공편, 정산, 짐은 보이지 않아요.</p>
          {data.isOwner && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hair pt-3">
              <p className="min-w-0 flex-1 basis-48 text-[13px] leading-relaxed text-muted">링크가 퍼졌다면 새로 만들어요. 지금 링크는 더 이상 열리지 않아요.</p>
              <Button size="sm" disabled={pending} onClick={() => run(() => rotateLink(data.tripId))}><Icon name="refresh" size={13} />링크 재발급</Button>
            </div>
          )}
        </section>

        {data.waiting.length > 0 && (
          <section aria-labelledby="share-waiting" className={CARD}>
            <h3 id="share-waiting" className="text-sm font-bold">참여 요청 {data.waiting.length}명</h3>
            <ul className="divide-y divide-hair">
              {data.waiting.map((member) => (
                <li key={member.id} className="flex items-center gap-2.5 py-2.5">
                  <Avatar name={member.name} color={member.color} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{member.name}</p>
                    <p className="text-xs text-muted">{providerLabel(member.provider)}</p>
                  </div>
                  <Button size="sm" disabled={pending} aria-label={`${member.name} 거절`} onClick={() => run(() => removeMember(member.id))}>거절</Button>
                  <Button size="sm" tone="dark" disabled={pending} aria-label={`${member.name} 승인`} onClick={() => run(() => approveMember(member.id))}>승인</Button>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs leading-relaxed text-muted">이름은 본인이 정한 거예요. 아는 사람인지 확인하고 승인해 주세요. 승인하면 함께 고칠 수 있고, 정산 일행과 공용 물품 담당에 들어가요.</p>
          </section>
        )}

        <section aria-labelledby="share-people" className={CARD}>
          <h3 id="share-people" className="text-sm font-bold">일행 {data.approved.length}명</h3>
          <ul className="divide-y divide-hair">
            {data.approved.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-2.5 py-2.5 text-sm">
                <Avatar name={member.name} color={member.color} size={32} />
                <span className="min-w-0 flex-1 truncate">{member.name}{member.mine && " (나)"}</span>
                <span className={member.role === "owner" ? "rounded bg-ok-soft px-2 py-1 text-xs font-bold" : "rounded bg-hair px-2 py-1 text-xs text-muted"}>{member.role === "owner" ? "개설자" : "편집 가능"}</span>
                {data.isOwner && member.role !== "owner" && (
                  <button type="button" aria-label={`${member.name} 관리`} aria-expanded={chosen === member.id} onClick={() => setChosen(chosen === member.id ? null : member.id)} className="p-1.5 text-muted"><Icon name="more" /></button>
                )}
                {chosen === member.id && (
                  <ConfirmButton
                    label="일행에서 내보내기"
                    question={`${withParticle(member.name, "을", "를")} 내보내면 이 여행을 더 이상 볼 수 없어요. 함께 나눈 지출은 정산에 그대로 남아요.`}
                    confirm="내보내기"
                    disabled={pending}
                    onConfirm={() => run(() => removeMember(member.id), () => setChosen(null))}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
}
