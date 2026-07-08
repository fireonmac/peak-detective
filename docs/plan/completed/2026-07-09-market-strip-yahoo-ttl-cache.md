---
id: market-strip-yahoo-ttl-cache
phase: 5
status: completed
completed: 2026-07-09
---

# Phase 5 — Market Strip Yahoo TTL Cache

## 작업 계약

- 작업 ID: `market-strip-yahoo-ttl-cache`
- 현재 Phase: Phase 5
- 통합 상태: `market-strip-v0` 브랜치에서 Market Strip V0 후속 개선으로 진행
- 목표: 상단 시장 스트립 source를 Yahoo Finance compatible market data로 바꾸고, volatile latest 값은 TTL cache 경계 뒤에서 제공해 사용자 요청이 Yahoo를 직접 호출하지 않게 한다.
- 관련 컨텍스트: [앱 README](../../../apps/web/src/app/README.md), [시스템 기준](../../../docs/development/architecture.md), [개발 결정 기록](../../../docs/development/decisions.md), [Market Strip Provider Boundary](2026-07-08-market-strip-provider-boundary.md)
- 허용 변경 범위: `apps/web/src/app/_lib/market-strip.ts`, shell 연결부, 관련 테스트, 앱 README, 개발 결정 기록, 이 실행 계획, roadmap 상태
- 변경 금지 범위: 새 Redis package 설치, 유료 vendor 도입, production scheduler 배포, 사용자별 실시간 stream, chart/alert, 기존 내부자 전광판 scope 변경
- 완료 조건: Yahoo-compatible source provider와 TTL cache store 경계가 있고, shell market strip은 cache snapshot을 우선 사용하며, cache miss일 때만 서버에서 source를 갱신한다.
- 실행한 검증: `node scripts/harness/check-docs.mjs`, `pnpm --filter web test`, `pnpm --filter web lint`, `pnpm --filter web typecheck`, `pnpm --filter web build`
- 결정 변경: [D-024 — 시장 스트립 latest 값은 TTL cache 경계로 둔다](../../../docs/development/decisions.md#d-024--시장-스트립-latest-값은-ttl-cache-경계로-둔다)

## Storage 판단

- 시장 스트립의 최신값은 변동성이 강하고 재계산 비용이 낮으므로 Redis 성격의 TTL cache가 PostgreSQL보다 자연스럽다.
- PostgreSQL은 관측 이력, 감사, backfill, score 재현성을 위한 저장소로 남긴다. latest display hot path의 1차 저장소로 쓰지 않는다.
- 현재 repo에는 Redis infra/client가 없고 이번 작업에서 새 package 설치는 범위를 키운다. 따라서 `MarketStripCacheStore` 경계를 먼저 만들고, 기본 구현은 프로세스 TTL cache로 둔다.
- production에서 Redis를 붙일 때는 같은 `get/set` 계약을 구현하는 adapter만 교체한다.

## Source 메모

- Python `yfinance` 패키지를 웹 런타임에 직접 추가하지 않고, 같은 Yahoo Finance chart 계열의 yfinance-compatible symbol을 TypeScript provider에서 호출한다.
- Yahoo source는 무료 비공식 current-ish source로 취급한다. 공개 배포 전에는 이용 조건, attribution, 보관/재배포 조건을 다시 확인한다.
- 기본 TTL은 5분이다. cache freshness는 cache TTL, source freshness는 provider `observedAt`으로 분리한다.

## Acceptance

- [x] `USD/KRW`, `JPY/KRW`, `WTI`, `NASDAQ`, `Gold`, `BTC/USD`의 Yahoo-compatible mapping이 있음
- [x] Yahoo chart provider가 각 항목을 normalized market strip series로 변환함
- [x] `MarketStripCacheStore` 경계와 5분 TTL 기본 구현이 있음
- [x] shell market strip이 cache snapshot을 우선 조회하고 cache miss에서만 source를 갱신함
- [x] 미수집·실패 상태가 header 전체를 깨뜨리지 않음
- [x] 문서와 roadmap이 실제 상태와 일치함

## 검증 기록

- `pnpm --filter web test` — 통과, 4 files / 15 tests
- `pnpm --filter web lint` — 통과
- `pnpm --filter web typecheck` — 통과
- `pnpm --filter web build` — 통과
- `node scripts/harness/check-docs.mjs` — 통과, 37 Markdown files / 15 role aliases / 14 rule groups
