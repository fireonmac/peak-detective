import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "고점탐정",
  description: "시장 과열 단서를 근거와 함께 추적합니다.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
