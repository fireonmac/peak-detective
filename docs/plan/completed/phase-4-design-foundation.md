---
id: phase-4-design-foundation
phase: 4
status: completed
updated: 2026-06-26
completed: 2026-06-26
---

# Phase 4 — 디자인 기반

## 목표

Phase 3 통합 완료 후, 실제 DB 조회 카드들을 제품 경험으로 다듬기 위해 화면 정보 구조, 최소 디자인 토큰, 공용 UI 상태 표현을 정리한다.

shadcn/ui는 기본 도입 대상이 아니라, 접근성·일관성 이득이 명확하고 사용자 승인을 받은 경우에만 도입한다. 제품 표현은 `Indicator Card`, `Freshness Badge`, `Evidence Panel` 같은 도메인 컴포넌트가 소유한다.

## 관련 컨텍스트

- [@design](../../development/design.md): 전역 경험 원칙, 상태 표현, 디자인 시스템 기준
- [surfaces](../../product/surfaces.md): 구현 전 화면 후보와 정보 구조
- [홈 README](../../../apps/web/src/app/README.md): 홈 정보 우선순위와 내부자 매도 레이더 표현
- [@architecture](../../development/architecture.md): RSC, Application Service, Repository 조회 흐름
- [@playbook](../../agent/playbook.md): UI 변경 검증 기준

## 허용 변경 범위

- `apps/web/**`
- `packages/design-tokens/**`
- 승인된 경우에만 shadcn 설정 파일과 필요한 dependency/package 설정
- 필요한 경우 `packages/core/**`, source-domain package의 read model type
- UI 작업 라우팅에 필요한 `docs/development/design.md`, `docs/product/surfaces.md`, `docs/README.md`, `docs/agent/playbook.md`
- `docs/plan/roadmap.md`
- 이 실행 계획

데이터 수집 Job, 외부 provider, DB schema, Queue, Hono, PWA는 변경하지 않는다. shadcn blocks, sidebar, data-table, card-heavy dashboard layout은 도입하지 않는다.

## Acceptance

- [x] Page shell과 첫 화면 정보 우선순위를 정리함
- [x] UI 작업이 `@design`과 근접 README를 함께 참조하도록 문서 Gate를 정리함
- [x] shadcn 도입은 사용자 승인과 실제 필요가 있을 때만 진행하도록 기준을 정함
- [x] `Button`, `Badge`, `Card`, `Switch`, `Avatar`, `Skeleton`은 승인된 도입 범위로, `Drawer`, `Sonner`, `Dialog`, `Alert`, `Alert Dialog`, `Dropdown Menu`, `Date Picker`, `Chart`는 보류 후보로 분리함
- [x] Indicator Card, Freshness Badge, Empty/Error/Skeleton 상태 표현을 정리함
- [x] 모바일·데스크톱 overflow와 접근성 검증 기준을 고정함

## 검증

```text
pnpm --filter web lint
pnpm --filter web typecheck
pnpm --filter web test
pnpm --filter web build
pnpm harness:verify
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

### 2026-06-25 — active 승격과 shadcn 도입 기준 정리

- 상태: 완료
- 결정: shadcn/ui는 기본 도입이 아니라 접근성·일관성 이득이 명확하고 사용자 승인을 받은 경우에만 도입한다.
- 우선 후보: `Button`, `Switch`, `Avatar`, `Skeleton`.
- 보류 후보: `Drawer`, `Sonner`, `Dialog`, `Alert`, `Alert Dialog`, `Dropdown Menu`, `Date Picker`, `Chart`.
- 보류: shadcn blocks, sidebar, data-table, card-heavy dashboard layout은 SaaS dashboard 느낌을 강화할 수 있어 도입하지 않는다.
- 다음: Page shell, 첫 화면 정보 우선순위, 공용 상태 표현을 제품 도메인 컴포넌트로 정리한다.

### 2026-06-25 — UI 문서 Gate 정리

- 상태: 완료
- 결정: `@design`은 전역 경험 원칙만 소유하고, 페이지·컴포넌트 세부 정보 구조는 구현 경로의 근접 `README.md`가 소유한다.
- 반영: UI 작업은 `@design`과 근접 README를 함께 확인하도록 playbook Gate를 추가한다.

### 2026-06-25 — 화면 후보 문서 분리

- 상태: 완료
- 결정: `@design`은 전역 디자인 기준만 소유하고, 구현 전 화면·페이지 후보와 정보 구조는 `docs/product/surfaces.md`로 분리한다.
- 반영: `/indicators`, `/history`, `/human-signals` 같은 미구현 화면 후보에는 구현 시 route README로 이동해야 한다고 표시한다.

### 2026-06-26 — 데이터 신뢰도 표현 정리

- 상태: 완료
- 결정: `@design`의 상태 문서는 데이터 계약 설명이 아니라 사용자 신뢰를 위한 표현 원칙으로 둔다.
- 반영: `offline`은 현재 observation status가 아니라 PWA/cache 단계의 화면 상태로 분리한다.

### 2026-06-26 — 디자인 기준 문장 정리

- 상태: 완료
- 결정: `@design`의 전역 기준은 추상 선언보다 UI 작업자가 바로 확인할 수 있는 표현으로 쓴다.
- 반영: 경험 목표, 데이터 신뢰도, 디자인 시스템, 반응형, 접근성 원칙을 구체적인 화면 판단 기준으로 수정한다.

### 2026-06-26 — 반응형 제작 기준 조정

- 상태: 완료
- 결정: 초기 UI는 별도 모바일·데스크톱 IA가 아니라 같은 정보 구조를 공유하는 반응형 레이아웃으로 빠르게 만든다.
- 반영: device별 정보 우선순위 최적화는 다중 지표와 사건일지가 준비된 뒤 재검토한다.

### 2026-06-26 — 초기 디자인 기준 경량화

- 상태: 완료
- 결정: 디자인 시스템 기준은 초기 제작 속도를 막지 않도록 현재 필요한 것, 필요 가능성이 높은 것, 보류할 것으로 나눈다.
- 반영: 프로젝트 색상 역할은 최소로 제한하고, 애니메이션·차트 성능·보류 공용 UI는 실제 요구가 생길 때 재검토한다.

### 2026-06-26 — 타이포그래피 기준 추가

- 상태: 완료
- 결정: 기본 폰트는 Pretendard로 두고, 타이포그래피는 수치·상태·출처를 빠르게 읽게 하는 정보 위계 기준으로 관리한다.
- 반영: 페이지 제목, 섹션 제목, 숫자 값, badge, meta text의 역할을 `@design`에 추가한다.

### 2026-06-26 — shadcn 초기화와 승인 컴포넌트 추가

- 상태: 완료
- 결정: shadcn/ui는 공식 CLI로 초기화하고, 승인된 `Button`, `Switch`, `Avatar`, `Skeleton`만 추가한다.
- 반영: `apps/web/components.json`, `src/lib/utils.ts`, shadcn CSS token, 승인 컴포넌트 파일과 필요한 dependency를 추가한다.
- 보정: CLI가 추가한 Google font 설정은 제거하고 `@design`의 Pretendard 기준을 유지한다.

### 2026-06-26 — 최소 색상 토큰 기준 적용

- 상태: 완료
- 결정: UI 코드에서는 색상, 간격, radius, shadow를 디자인 토큰으로 표현하고 팔레트 색상과 hex 값을 직접 쓰지 않는다. 새 semantic color나 디자인 토큰은 사용자 승인 후 추가한다.
- 반영: `success` token만 추가하고 fresh badge의 배경·테두리 힌트에 사용한다. 홈 페이지와 카드 컴포넌트의 팔레트 class를 shadcn token class로 교체한다. 미사용 Next starter SVG asset은 제거한다.

### 2026-06-26 — Page shell과 첫 화면 우선순위 정리

- 상태: 완료
- 결정: 현재 홈은 다중 지표 점수보다 주요 시장 기준선과 첫 특수 단서를 먼저 보여준다.
- 반영: page shell을 분리하고, 홈 렌더 순서를 주요 시장 기준선 다음 첫 과열 단서로 고정한다. route README의 현재 첫 화면 정보 순서와 구현 위치를 실제 코드에 맞게 갱신한다.

### 2026-06-26 — shadcn Card surface 적용

- 상태: 완료
- 결정: 카드 surface는 shadcn `Card` primitive를 기준으로 사용하되, 도메인 의미는 `Indicator Card`, `Freshness Badge` 같은 앱 컴포넌트가 소유한다.
- 반영: 주요 시장 기준선과 내부자 매도 레이더의 카드 표면을 `Card`와 `CardContent`로 교체하고, 기존 8px radius와 token 기반 border는 override로 유지한다.

### 2026-06-26 — shadcn Badge 상태 label 적용

- 상태: 완료
- 결정: 상태 label은 shadcn `Badge` primitive를 기준으로 사용하되, 상태 의미와 문구는 도메인 컴포넌트가 소유한다.
- 반영: 주요 시장 기준선 freshness label과 내부자 매도 레이더 status label을 `Badge`로 교체하고, 도메인 status는 `switch`로 shadcn `Badge` variant에 매핑한다.

### 2026-06-26 — 홈 skeleton 상태 추가

- 상태: 완료
- 결정: 로딩 상태는 실제 데이터 문구를 흉내내지 않고, 첫 화면의 주요 시장 기준선과 첫 과열 단서 자리를 skeleton으로 보존한다.
- 반영: `loading.tsx`에서 shadcn `Skeleton`과 `Card`를 사용해 홈 첫 화면 구조를 유지하고, route README에 구현 위치를 추가한다.
- 검증: `pnpm --filter web test`, `pnpm --filter web lint`, `pnpm --filter web typecheck`, `pnpm --filter web build`, `pnpm harness:verify` 통과.

### 2026-06-26 — 진행 로그 상태 Gate 보강

- 상태: 완료
- 원인: 완료된 소작업 로그가 `상태: 진행 중`으로 남아 active plan의 현재 상태를 흐리게 만들었다.
- 반영: 완료된 진행 로그는 `완료`로 닫고, `@playbook`과 `check-docs`가 active plan의 열린 `진행 중` 로그 누적을 막도록 보강했다.
- 검증: `pnpm test:harness`, `node scripts/harness/check-docs.mjs`, `pnpm harness:verify` 통과.

### 2026-06-26 — 홈 Empty/Error 상태 표현 정리

- 상태: 완료
- 결정: 홈의 빈 상태와 실패 상태는 같은 "데이터 없음" 문구로 합치지 않고, 섹션별 데이터 신뢰도 문구로 분리한다.
- 반영: 주요 시장 기준선은 `수집 상태`와 `수집 실패` 문구를 구분하고, 내부자 매도 레이더는 새 신고 없음과 DB 조회 실패를 다른 빈 카드 문구로 표시한다.
- 검증: `pnpm --filter web test`, `pnpm --filter web lint`, `pnpm --filter web typecheck`, `pnpm --filter web build`, `node scripts/harness/check-docs.mjs` 통과.

### 2026-06-26 — 반응형·접근성 검증 기준 고정

- 상태: 완료
- 결정: 새 E2E 도구를 도입하지 않고, 현재 Phase 4 범위에서는 홈 route README와 Vitest server-render 테스트로 반응형·접근성 계약을 고정한다.
- 반영: page shell heading 연결, section `aria-labelledby`, 모바일 metric grid overflow 방지, 긴 텍스트 줄바꿈 기준을 코드와 테스트에 반영했다.
- 검증: `pnpm --filter web test`, `pnpm --filter web lint`, `pnpm --filter web typecheck`, `pnpm --filter web build`, `pnpm harness:verify` 통과.

## 결과

Phase 4 디자인 기반 작업을 완료했다. 승인된 shadcn 기반, 홈 정보 우선순위, 상태 표현, skeleton, empty/error, 반응형·접근성 검증 기준을 정리했고, 다음 작업은 Phase 5 다중 지표와 점수 착수다.
