"use client";

import { useEffect, useRef, useState } from "react";
import { AccountDialog } from "@/components/settings/account-dialog";
import { Avatar } from "@/components/ui/avatar";
import { SubmitButton } from "@/components/ui/submit-button";
import { signOut } from "@/server/auth-actions";

const PROVIDERS: Record<string, string> = { kakao: "카카오 로그인", google: "Google 로그인" };

export function providerLabel(provider: string) {
  return PROVIDERS[provider] ?? "로그인";
}

export function AccountMenu({ name, provider }: { name: string; provider: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: PointerEvent | KeyboardEvent) => {
      const box = ref.current;
      if (!box?.open) return;
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.contains(event.target as Node)) box.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <>
    <details ref={ref} className="relative">
      <summary aria-label="내 계정" className="list-none rounded-full [&::-webkit-details-marker]:hidden">
        <Avatar name={name} color={0} size={34} />
      </summary>
      <div className="absolute right-0 top-11 z-30 w-52 rounded-xl border border-line bg-white p-2 shadow-lg">
        <p className="px-3 py-2 text-sm font-bold">
          {name}
          <span className="block text-xs font-normal text-muted">{providerLabel(provider)}</span>
        </p>
        <button
          type="button"
          className="w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-hair"
          onClick={() => {
            if (ref.current) ref.current.open = false;
            setOpen(true);
          }}
        >
          이름 바꾸기·탈퇴
        </button>
        <form action={signOut}>
          <SubmitButton className="w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-hair">로그아웃</SubmitButton>
        </form>
      </div>
    </details>
    {open && <AccountDialog name={name} provider={provider} onClose={() => setOpen(false)} />}
    </>
  );
}
