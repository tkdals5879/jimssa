import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RouteArt } from "@/components/route-art";
import { SubmitButton } from "@/components/ui/submit-button";
import { safeNext } from "@/lib/safe-next";
import { signIn } from "@/server/auth-actions";
import { currentUser } from "@/server/auth";

export const metadata: Metadata = { title: "로그인" };

const ERRORS: Record<string, string> = {
  cancelled: "로그인을 취소했어요. 다시 시작하려면 아래 버튼을 눌러 주세요.",
  failed: "로그인을 마치지 못했어요. 잠시 뒤 다시 시도해 주세요.",
  start: "로그인 창을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.",
};

const BUTTON =
  "flex h-[52px] w-full items-center justify-center gap-1.5 rounded-[10px] px-4 text-[15px] font-bold disabled:opacity-60";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const query = await searchParams;
  const next = safeNext(query.next);
  if (await currentUser()) redirect(next);
  const error = typeof query.error === "string" ? ERRORS[query.error] : undefined;

  return (
    <main className="flex min-h-dvh flex-col bg-cream lg:flex-row">
      <section className="flex flex-1 flex-col gap-4 px-6 pt-14 lg:flex-[1.15] lg:bg-forest lg:px-16 lg:py-14 lg:text-white">
        <span className="text-4xl font-bold tracking-tight lg:text-[26px]">짐싸</span>
        <h1 className="text-xl font-bold leading-snug text-ink lg:mt-10 lg:text-[40px] lg:leading-[1.3] lg:text-white">
          공항과 숙소만 정하면
          <br />
          동선·경비·짐이 한 번에
        </h1>
        <p className="text-sm leading-relaxed text-muted lg:text-[17px] lg:text-[#D8E3DD]">
          일행과 함께 해외여행 일정을 짜고, 이동 시간과 교통비, 누가 얼마 냈는지까지 정리해요.
        </p>
        <div className="my-auto w-full max-w-[520px] py-6 lg:mb-0">
          <div className="lg:hidden">
            <RouteArt tone="light" />
          </div>
          <div className="hidden lg:block">
            <RouteArt tone="dark" />
          </div>
        </div>
      </section>
      <section className="flex items-center justify-center px-6 pb-8 lg:flex-1 lg:py-12">
        <div className="flex w-full max-w-[420px] flex-col gap-2.5 lg:max-w-[360px]">
          <h2 className="mb-3 hidden text-2xl font-bold lg:block">시작하기</h2>
          {error && (
            <p role="alert" className="rounded-[10px] bg-warn-soft px-4 py-3 text-[13px] leading-relaxed text-alert">
              {error}
            </p>
          )}
          <form action={signIn}>
            <input type="hidden" name="provider" value="kakao" />
            <input type="hidden" name="next" value={next} />
            <SubmitButton className={`${BUTTON} bg-[#FEE500] text-[#191919]`}>
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path
                  d="M9 2.5C4.9 2.5 1.6 5.1 1.6 8.3c0 2 1.3 3.8 3.4 4.8l-.8 3 3.5-2.3c.4.1.9.1 1.3.1 4.1 0 7.4-2.6 7.4-5.6S13.1 2.5 9 2.5z"
                  fill="#191919"
                />
              </svg>
              카카오로 시작하기
            </SubmitButton>
          </form>
          <form action={signIn}>
            <input type="hidden" name="provider" value="google" />
            <input type="hidden" name="next" value={next} />
            <SubmitButton className={`${BUTTON} border border-edge bg-white text-ink`}>
              <span aria-hidden="true" className="text-[17px] text-[#4285F4]">G</span>
              Google로 시작하기
            </SubmitButton>
          </form>
          <p className="mt-1 text-center text-xs leading-relaxed text-muted">
            공유 링크로 받은 여행은 로그인 없이 볼 수 있어요.
            <br />
            함께 고치려면 로그인이 필요해요.
          </p>
        </div>
      </section>
    </main>
  );
}
