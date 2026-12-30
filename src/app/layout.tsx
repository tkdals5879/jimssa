import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";

const noto = Noto_Sans_KR({
  weight: ["400", "500", "700"],
  variable: "--font-noto",
  display: "swap",
  preload: false,
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "짐싸", template: "%s · 짐싸" },
  description: "공항과 숙소만 정하면 동선, 경비, 짐이 한 번에 정리되는 해외여행 계획 서비스",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={noto.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
