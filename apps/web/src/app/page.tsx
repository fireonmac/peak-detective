export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(244,114,182,0.14),_transparent_40%),linear-gradient(180deg,_#fafafa_0%,_#f4f4f5_100%)] px-6 text-zinc-950 dark:bg-black dark:text-zinc-50">
      <main className="w-full max-w-4xl rounded-[2rem] border border-zinc-200/80 bg-white/90 p-10 shadow-[0_30px_80px_-35px_rgba(0,0,0,0.45)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80 sm:p-14">
        <div className="flex flex-col gap-8">
          <p className="text-sm font-medium uppercase tracking-[0.35em] text-zinc-500 dark:text-zinc-400">
            Peak Detective
          </p>
          <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
            시장이 뜨거워질 때,
            <span className="block text-zinc-500 dark:text-zinc-400">
              과열 단서를 근거와 함께 추적합니다.
            </span>
          </h1>
          <p className="max-w-2xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            고점탐정은 가격, 변동성, 수급, 사건 흐름을 한 화면에 모아
            매일 확인할 이유가 있는 데이터 제품을 지향합니다.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
              <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                기준선
              </p>
              <p className="mt-2 text-base leading-7">
                매일 확인할 핵심 지표를 먼저 보여줍니다.
              </p>
            </section>
            <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
              <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                신호
              </p>
              <p className="mt-2 text-base leading-7">
                과열, 반전, 사건 단서를 같은 맥락에서 묶습니다.
              </p>
            </section>
            <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
              <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                검증
              </p>
              <p className="mt-2 text-base leading-7">
                설치, 빌드, 리뷰, CI가 한 루프로 이어집니다.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
