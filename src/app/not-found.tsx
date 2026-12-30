import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-lg font-bold">찾는 화면이 없어요</h1>
      <p className="text-sm leading-relaxed text-muted">주소가 바뀌었거나, 볼 수 있는 여행이 아니에요.</p>
      <Link href="/trips" className={buttonClass("line", "md", "mt-2")}>내 여행으로</Link>
    </main>
  );
}
