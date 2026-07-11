import { HormuzLiveBoard } from "./_components/hormuz-live-board.tsx";
import { getHormuzLiveSnapshot } from "./_lib/data.ts";

export const dynamic = "force-dynamic";

export default async function HormuzLivePage() {
  const snapshot = await getHormuzLiveSnapshot();

  return (
    <main aria-label="호르무즈 해협 실시간" className="space-y-3">
      <h1 id="hormuz-live-title" className="sr-only">
        호르무즈 해협 실시간
      </h1>

      <p className="px-1 text-sm font-semibold text-foreground">호르무즈 해협 실시간</p>

      <HormuzLiveBoard initialSnapshot={snapshot} />
    </main>
  );
}
