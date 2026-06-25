---
id: phase-4-design-foundation
phase: 4
status: pending
updated: 2026-06-25
---

# Phase 4 — 디자인 기반

## 목표

Phase 3 통합 완료 후, 실제 DB 조회 카드들을 제품 경험으로 다듬기 위해 화면 정보 구조, 의미 기반 디자인 토큰, 공용 UI 상태 표현을 정리한다.

## 관련 컨텍스트

- [@design](../../design.md): 정보 구조, 내부자 매도 레이더 표현, 디자인 시스템 기준
- [@architecture](../../architecture.md): RSC, Application Service, Repository 조회 흐름
- [@playbook](../../playbook.md): UI 변경 검증 기준

## 허용 변경 범위

- `apps/web/**`
- `packages/design-tokens/**`
- 필요한 경우 `packages/core/**`, source-domain package의 read model type
- `docs/roadmap.md`
- 이 실행 계획

데이터 수집 Job, 외부 provider, DB schema, Queue, Hono, PWA는 변경하지 않는다.

## Acceptance

- [ ] Page shell과 첫 화면 정보 우선순위를 정리함
- [ ] 의미 기반 색상·간격·타이포그래피 토큰 적용 기준을 정함
- [ ] Indicator Card, Freshness Badge, Empty/Error/Skeleton 상태 표현을 정리함
- [ ] 모바일·데스크톱 overflow와 접근성 검증 기준을 고정함

## 검증

```text
pnpm --filter web lint
pnpm --filter web typecheck
pnpm --filter web test
pnpm --filter web build
node scripts/harness/check-docs.mjs
```

## 진행 로그

### 2026-06-25

- 상태: 대기
- 선행 조건: Phase 3 첫 데이터 세로 슬라이스와 수집 안정성 보강 완료
- 다음: Page shell과 첫 화면 정보 우선순위를 정리한다.

### 2026-06-25 — 진행 방식 선택 대기

- 상태: Phase 3 PR 통합 완료, active 승격 전
- 다음: Phase 4 착수 방식 선택

## 결과

Phase 3 통합은 완료됐다. Phase 4 착수 전까지 pending에 둔다.
