import type { Metadata } from "next";
import { RouteArt } from "@/components/route-art";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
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
    </main>
  );
}
