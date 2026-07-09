import type { Metadata } from "next";
import { SiteShell } from "./_components/site-shell.tsx";
import { ThemeProvider } from "./_components/theme-provider.tsx";
import "./globals.css";

export const metadata: Metadata = {
  title: "고점탐정",
  description: "시장 과열 단서를 근거와 함께 추적합니다.",
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="h-full font-sans antialiased" suppressHydrationWarning>
      <body className="min-h-full">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <SiteShell>{children}</SiteShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
