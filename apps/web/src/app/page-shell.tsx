import type { ReactNode } from "react";

export function PageShell({
  brandName,
  title,
  summary,
  children,
}: {
  brandName: string;
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <main
      aria-labelledby="page-title"
      className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{brandName}</p>
            <h1 id="page-title" className="mt-1 wrap-break-word text-2xl font-semibold sm:text-3xl">
              {title}
            </h1>
          </div>
          <p className="wrap-break-word text-sm text-muted-foreground sm:text-right">{summary}</p>
        </header>

        <div className="flex flex-col gap-6">{children}</div>
      </div>
    </main>
  );
}
