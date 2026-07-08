---
id: market-strip-redis-warm-cache-v1
phase: 5
status: completed
completed: 2026-07-09
---

# Phase 5 — Market Strip Redis Warm Cache V1

## 작업 계약

- 작업 ID: `market-strip-redis-warm-cache-v1`
- 현재 Phase: Phase 5
- 통합 상태: `market-strip-v0` 브랜치의 market strip 후속 운영 hardening
- 목표: 시장 스트립 latest 값은 Valkey/Redis TTL cache에서만 읽고, 외부 market source fetch는 background warmer command에서만 수행한다.
- 관련 컨텍스트: [앱 README](../../../apps/web/src/app/README.md), [개발 결정 D-024](../../../docs/development/decisions.md#d-024--시장-스트립-latest-값은-ttl-cache-경계로-둔다), [개발 결정 D-025](../../../docs/development/decisions.md#d-025--초기-운영은-local-production-compose로-시작한다), [Market Strip Yahoo TTL Cache](2026-07-09-market-strip-yahoo-ttl-cache.md)
- 허용 변경 범위: `apps/web/src/app/_lib/market-strip.ts`, `packages/jobs`, `docker-compose.yml`, `.env.example`, 관련 package script, 테스트, 앱 README, 실행 계획, roadmap
- 변경 금지 범위: 유료 market data vendor 도입, 클라우드 배포 자동화, 사용자별 realtime stream, score 계산이나 alert
- 완료 조건: web/RSC path는 cache read-only이고, warmer command가 Yahoo/Coinbase source를 갱신해 Redis/Valkey TTL cache에 저장하며, cache miss/stale/source failure가 item별 상태로 처리된다.
- 실행한 검증: `node scripts/harness/check-docs.mjs`, `pnpm --filter web test`, `pnpm --filter @peak-detective/jobs test`, `pnpm --filter web lint`, `pnpm --filter web typecheck`, `pnpm --filter @peak-detective/jobs typecheck`, `pnpm --filter web build`
- 결정 변경: 없음. D-024와 D-025의 구현 후속이다.

## 구현 결과

- `redis` package를 `web`, `@peak-detective/jobs`에 추가했다.
- web shell path는 cache read-only로 바뀌었다. cache miss 때 Yahoo/Coinbase를 호출하지 않고 missing strip을 표시한다.
- `MarketStripCacheStore` Redis/Valkey adapter를 추가했고, fresh TTL 5분과 stale TTL 30분을 둔다.
- `packages/jobs`에 `market-strip:warm` command를 추가했다.
- warmer는 Yahoo chart source로 `USD/KRW`, `JPY/KRW`, `WTI`, `NASDAQ`, `Gold`를 갱신하고, `BTC/USD`는 Coinbase public ticker를 사용한다.
- 기본 cache key는 `market-strip:latest:v1`이다.
- warmer lock을 추가해 중복 refresh를 방지한다.
- `docker-compose.yml`에 Valkey service를 추가했다.

## Acceptance

- [x] `MarketStripCacheStore` Redis/Valkey adapter가 있음
- [x] market strip warm command/job이 있음
- [x] RSC path에서 external market source fetch가 제거됨
- [x] 기본 TTL은 5분이며 stale-if-error 정책이 문서화됨
- [x] 중복 refresh를 위한 Redis lock 또는 memory lock이 있음
- [x] `BTC/USD`는 Coinbase provider로 분리됨
- [x] Yahoo provider는 current-ish fallback/prototype source로 문서화됨
- [x] cache miss, stale, source failure 테스트가 있음

## 검증 기록

- `pnpm --filter web test` — 통과, 4 files / 17 tests
- `pnpm --filter @peak-detective/jobs exec vitest run test/warm-market-strip.test.ts` — 통과, 1 file / 3 tests
- `pnpm --filter @peak-detective/jobs test` — 통과, 8 files / 17 tests
- `pnpm --filter web lint` — 통과
- `pnpm --filter web typecheck` — 통과
- `pnpm --filter @peak-detective/jobs typecheck` — 통과
- `pnpm --filter web build` — 통과
- `node scripts/harness/check-docs.mjs` — 통과, 39 Markdown files / 15 role aliases / 14 rule groups

## 남은 위험

- Local Production Compose V0에서 warmer를 실제 scheduler container 또는 운영 cron으로 주기 실행하도록 연결해야 한다.
- Yahoo source는 무료 비공식 current-ish source이므로 공개 운영 전 이용 조건과 장애 대응을 계속 분리해 둔다.
