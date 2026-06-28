import { MarginCallPressureBoard } from "./margin-call-pressure-board.tsx";
import { PageShell } from "./page-shell.tsx";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <PageShell
      brandName="고점탐정"
      summary="지수가 밀린 날, 빚투·미수·반대매매가 같이 움직였는지 봅니다"
      title="KOSPI 빚투 매물 지도"
    >
      <MarginCallPressureBoard />
    </PageShell>
  );
}
