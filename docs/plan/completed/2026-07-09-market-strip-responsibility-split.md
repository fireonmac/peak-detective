---
id: market-strip-responsibility-split
phase: 5
status: completed
completed: 2026-07-09
---

# Phase 5 — Market Strip Responsibility Split

## 작업 계약

- 작업 ID: `market-strip-responsibility-split`
- 현재 Phase: Phase 5
- 통합 상태: `market-strip-v0` 브랜치에서 Redis Warm Cache V1 직후 리팩터링
- 목표: `market-strip.ts`와 warmer job에 몰린 contract, cache, provider, formatter 책임을 분리하되 사용자 동작과 cache 정책은 바꾸지 않는다.
- 관련 컨텍스트: [코드 배치 기준](../../../docs/development/code.md), [앱 README](../../../apps/web/src/app/README.md), [Market Strip Redis Warm Cache V1](2026-07-09-market-strip-redis-warm-cache-v1.md)
- 허용 변경 범위: market strip 관련 web/job 파일, 관련 테스트, 이 실행 계획, roadmap
- 변경 금지 범위: source 변경, cache TTL 변경, Docker 운영 구성 확대, 신규 기능 추가, 유료 vendor 도입
- 완료 조건: facade, cache adapter, provider/parser, shared contract 책임이 파일 단위로 분리되고 기존 검증이 통과한다.
- 결정 변경: 없음

## 결과

- `packages/market-baselines/src/market-strip/`가 market strip contract, definitions, formatters, cache serialization, providers, snapshot 조립을 소유한다.
- `apps/web/src/app/_lib/market-strip.ts`는 shell용 read-only cache facade와 테스트 warm helper만 남긴다.
- `apps/web/src/app/_lib/market-strip-cache.ts`가 Redis/memory cache adapter를 소유한다.
- `packages/jobs/src/market-strip/warm-market-strip.ts`는 warm orchestration과 Redis writer만 소유하고 Yahoo/Coinbase parser 중복을 제거했다.
- source 구성, TTL, stale cache 정책은 변경하지 않았다.

## Acceptance

- [x] shared contract/formatter/provider가 `packages/market-baselines`에 있음
- [x] web facade가 cache read-only 책임만 가짐
- [x] Redis/memory cache adapter가 web-local 파일로 분리됨
- [x] warmer job에서 provider/parser 중복이 제거됨
- [x] 기존 테스트 의미가 유지됨

## 검증 기록

- `pnpm --filter @peak-detective/market-baselines typecheck` 통과
- `pnpm --filter web typecheck` 통과
- `pnpm --filter @peak-detective/jobs typecheck` 통과
- `pnpm --filter @peak-detective/market-baselines test` 통과: 4 files, 14 tests
- `pnpm --filter web test` 통과: 4 files, 17 tests
- `pnpm --filter @peak-detective/jobs exec vitest run test/warm-market-strip.test.ts` 통과: 1 file, 3 tests
- `pnpm --filter web lint` 통과
- `pnpm --filter @peak-detective/jobs test` sandbox에서는 localhost PostgreSQL EPERM으로 실패, 권한 상승 재실행 통과: 8 files, 17 tests
- `node scripts/harness/check-docs.mjs` 통과: 40 Markdown files, 15 role aliases, 14 rule groups
- `pnpm --filter web build` 통과
