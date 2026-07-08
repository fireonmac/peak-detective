---
id: market-strip-v0
phase: 5
status: completed
updated: 2026-07-08
completed: 2026-07-08
---

# Phase 5 — Market Strip V0

## 작업 계약

- 작업 ID: `market-strip-v0`
- 현재 Phase: Phase 5
- 통합 상태: `main` 최신화 후 `market-strip-v0` 브랜치에서 진행
- 목표: 상단 shell header의 환율 placeholder를 `USD/KRW`, `JPY/KRW`, `WTI`, `NASDAQ`, `Gold`, `BTC/USD` 시장 스트립 V0로 바꾼다.
- 관련 컨텍스트: [앱 README](../../../apps/web/src/app/README.md), [경험과 인터페이스 기준](../../development/design.md#경험-목표), [데이터 신뢰도 표현](../../development/design.md#데이터-신뢰도-표현)
- 허용 변경 범위: `apps/web/src/app/_components/site-shell.tsx`, `apps/web/src/app/_lib`, `apps/web/src/app/layout.tsx`, 관련 app 테스트, 앱 README, 이 실행 계획, roadmap 상태
- 변경 금지 범위: DB schema, ingestion job, 알림, 차트, 여러 route 확장, 실시간 단정 문구, source 미확정 금 가격 live 연결
- 완료 조건: header에 6개 시장 항목이 compact strip으로 표시되고, item별 fallback과 source 기준 시각이 유지되며, desktop/mobile에서 페이지 전체 horizontal overflow가 없다.
- 실행한 검증: `node scripts/harness/check-docs.mjs`, `pnpm --filter web test`, `pnpm --filter web lint`, `pnpm --filter web typecheck`, `pnpm --filter web build`, desktop/mobile 브라우저 확인
- 결정 변경: 없음

## 구현 결과

- `apps/web/src/app/_lib/market-strip.ts`: FRED CSV parser, 시장 스트립 snapshot builder, 항목별 fallback과 5초 fetch timeout을 추가했다.
- `apps/web/src/app/_components/site-shell.tsx`: 기존 `환율` placeholder를 `시장` strip으로 교체했다.
- `apps/web/src/app/layout.tsx`: root layout에서 server-side market strip snapshot을 읽어 shell에 전달한다.
- `apps/web/src/app/_lib/market-strip.test.ts`: FRED CSV parser와 snapshot 조립을 검증한다.
- `apps/web/src/app/insider-trades/page.test.tsx`: shell header의 시장 스트립 렌더를 고정한다.
- `apps/web/src/app/README.md`: market strip의 source, fallback, 실시간 표현 금지 기준을 기록했다.

## Source 메모

- FRED CSV series로 재현 가능한 지연 일별 source를 우선 사용한다.
- `USD/KRW`: FRED `DEXKOUS`
- `JPY/KRW`: FRED `DEXKOUS / DEXJPUS * 100`으로 100엔당 원화 값을 계산하되, header label은 짧게 표시
- `WTI`: FRED `DCOILWTICO`
- `NASDAQ`: FRED `NASDAQCOM`
- `BTC/USD`: FRED `CBBTCUSD`
- `Gold`: V0에서 안정 source를 확정하지 못해 슬롯과 fallback 상태만 둔다.
- 외부 source 하나의 실패가 전체 shell 실패로 번지지 않도록 항목별 실패로 격리한다.

## Acceptance

- [x] `USD/KRW`, `JPY/KRW`, `WTI`, `NASDAQ`, `Gold`, `BTC/USD` 항목이 header strip에 표시됨
- [x] `실시간` 단정 없이 source 기준 시각 또는 fallback 상태가 item별로 유지됨
- [x] 테스트 환경에서 네트워크 없이 fallback strip이 렌더됨
- [x] FRED CSV parser와 snapshot 조립 테스트가 있음
- [x] desktop/mobile 브라우저 확인에서 페이지 전체 horizontal overflow가 없음
- [x] 문서, test, lint, typecheck, build 검증이 통과함

## 검증 기록

```text
node scripts/harness/check-docs.mjs
Documentation harness passed: 35 Markdown files, 15 role aliases, 14 rule groups.

pnpm --filter web test
Test Files  4 passed (4)
Tests  11 passed (11)

pnpm --filter web lint
eslint passed.

pnpm --filter web typecheck
tsc --noEmit passed.

pnpm --filter web build
Compiled successfully.
Route (app)
├ ƒ /
├ ○ /_not-found
└ ƒ /insider-trades
```

수동 브라우저 확인:

- desktop `http://localhost:3000/insider-trades`: FRED 지연 일별 값 표시, 페이지 전체 horizontal overflow 없음.
- mobile `390x844`: 페이지 전체 horizontal overflow 없음, 시장 스트립 자체는 가로 스크롤 가능.

## Pre-commit review

- 목표 달성: header placeholder를 시장 스트립 V0로 교체했고 6개 항목이 렌더된다.
- 경계/유연성: DB/job/chart 없이 app shell 내부에 한정했고, source 실패를 항목별로 격리했다.
- 선언성/가독성: source parsing, snapshot building, UI rendering을 분리했다.
- 테스트/검증: parser, snapshot, SSR shell, lint, typecheck, build, 문서 검사를 통과했다.
- 운영 위험/문서 정합성: 금 가격 source는 미확정으로 남아 있으며 roadmap의 다음 작업에 반영한다.
