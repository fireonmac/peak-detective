---
id: 2026-07-11-investor-flow-summary-redesign
phase: 5
status: completed
created: 2026-07-11
completed: 2026-07-11
---

# Phase 5 — 투자자 동향 수급 요약 및 디자인/테마 색상 통합

## 작업 계약

- 작업 ID: `2026-07-11-investor-flow-summary-redesign`
- 현재 Phase: Phase 5
- 통합 상태: 완료 (completed)
- 목표: 시장 수급(투자자 동향) 페이지 하단에 선택 기간 동안의 투자자별 누적 수급 요약(매수, 매도, 순매수 대금 및 비중 게이지 바)을 추가하고, 상하단 디자인 및 색상 시스템을 전역 토큰(SSoT)으로 마이그레이션 및 가독성을 극대화한다.
- 관련 컨텍스트: [디자인 기준](../../development/design.md), [개발 결정 D-030](../../development/decisions.md#d-030--시장-수급-및-내부자-거래-화면-디자인과-금융-색상-시스템-통합), [시장 수급 README](../../../apps/web/src/app/investor-flows/README.md)
- 허용 변경 범위: `apps/web/src/app/investor-flows/`, `apps/web/src/app/globals.css`, `apps/web/src/app/insider-trades/_components/insider-trades-board-row.tsx`, `docs/development/decisions.md`
- 변경 금지 범위: 수급 데이터 파싱 및 원천 계산 로직의 파괴적 변경
- 완료 조건: 수급 요약 위젯 추가, 슬림 듀얼 게이지 바(h-[3px], 라이트 45%/다크 100% 불투명도) 적용, 상단 차트 다크모드 Slate 300 시인성 복원, globals.css 전역 up/down 변수 연동, 내부자 탭 연동, 하네스 검증 완료.
- 실행할 검증: `pnpm harness:verify`, `git diff --check`, 데스크톱/다크모드 수동 시각 검증
- 결정 변경: `D-030` 개발 결정 추가.

## 설계 및 구현 내용

### 1. 전역 디자인 토큰화 (SSoT)
- `globals.css`의 `@theme inline`, `:root`, `.dark`에 수급/금융 테마 전역 변수(`--up`, `--down`, `--chart-individual` 등)를 선언하여 100% 토큰화하고, 모든 하드코딩된 헥사코드를 소스코드에서 제거했습니다.

### 2. 수급 요약 위젯 추가 및 색상 밸런스 조율
- `investor-flow-summary.tsx` 를 새로 생성하여 요약 카드를 렌더링하고, 상승/매수(빨강), 하락/매도(파랑)의 금융 색상 대립을 텍스트 수치와 슬림 게이지 바에 온전히 살렸습니다.
- 상단 차트와의 색상 충돌을 방지하기 위해 게이지 바를 `3px` 슬림 구조 및 `45%` 투명도로 톤 다운(라이트모드) 적용하고, 다크모드 시에는 배경 대비 시인성을 극대화하기 위해 `100%` 불투명도(`dark:bg-up` / `dark:bg-down`)로 오버라이드되도록 처리했습니다.

### 3. 차트 다크모드 시인성 및 런타임 토큰 연동
- Recharts SVG 내부에서 CSS 변수를 평가하지 못하는 렌더링 한계를 해소하기 위해, 차트 컴포넌트 마운트/옵저빙 시 `getComputedStyle`로 실시간 CSS 변수 헥사값을 직접 읽어와 Recharts에 명시적으로 바인딩하는 동적 테마 동기화 구조를 구축했습니다.
- 다크모드에서 개인 막대가 검은 배경에 묻히는 가독성 한계를 해결하기 위해, 다크모드일 때 개인 막대 색상을 Slate 300(`#cbd5e1`)으로 반전 렌더링되게 설계했습니다.

### 4. 내부자 매수·매도 거래 탭 색상 통일
- `insider-trades-board-row.tsx` 내의 success/destructive 수치 색상도 전역 테마 토큰인 `text-up`/`text-down`으로 치환해 전체 앱의 금융 색상을 일관되게 단일화했습니다.

## 검증 결과

- `git diff --check`: 통과
- `node scripts/harness/check-docs.mjs`: 통과, 64 Markdown files / 15 role aliases / 18 rule groups
- `pnpm --filter web test -- investor-flow-board`: 통과, 6 files / 21 tests
- `TEST_DATABASE_URL=<dev compose test DB> pnpm harness:verify`: 통과
  - 포함 검증: `node scripts/harness/check-docs.mjs`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
  - DB integration test는 dev compose의 실제 host port가 55433이어서 `TEST_DATABASE_URL`을 `peak_detective_test` DB로 명시해 실행했다.

## 검증 중 발견 및 조치

- 최초 `pnpm harness:verify`는 sandbox의 localhost 접근 제한으로 `EPERM :55432`에서 실패했다.
- 권한 승인 후에는 기본 테스트 DB 포트 55432와 dev compose host port 55433 불일치로 `ECONNREFUSED :55432`가 발생했다.
- `.env.dev`를 shell source해 전체 하네스를 실행하면 실제 AdSense 환경값이 웹 테스트에 섞여 기존 광고 placeholder assertion이 실패하므로, 최종 검증은 DB 연결 문자열만 별도로 주입했다.
- `git diff --check`가 수급 요약 테스트와 컴포넌트의 trailing whitespace를 잡아 정리했다.
- 수급 요약은 매수값만으로 데이터 존재 여부를 판단하던 방어 로직을 보강해, 매도 또는 순매수 값만 있는 row도 데이터로 취급하도록 수정하고 테스트를 추가했다.

## 수동 확인

- `http://localhost:3001/investor-flows` 데스크톱 라이트 모드: 차트, 범례, 기간 누적 수급 카드 3개, 누적 순매수/매수/매도 수치, 3px 듀얼 게이지가 겹침 없이 렌더링됨을 확인했다.
- 같은 화면의 어두운 테마: 테마 메뉴에서 `어두운 테마`를 선택했고, `--chart-individual`이 `#cbd5e1`로 전환되어 개인 막대와 tooltip swatch가 어두운 배경에서 보이는 것을 확인했다.

## Acceptance

- [x] 수급 요약 위젯 추가 및 선택된 기간의 누적 매수/매도/순매수 계산
- [x] 게이지 바를 3px 슬림화 및 45% 투명도(다크모드 시 100% 불투명도)로 톤 다운하여 시각 충돌 해결
- [x] globals.css에 수급/금융 테마 전역 변수 선언 및 100% 토큰화
- [x] Recharts SVG의 CSS 변수 미평가 한계 해결을 위해 getComputedStyle 실시간 바인딩 구축
- [x] 다크모드 시 개인 막대 색상을 Slate 300(#cbd5e1)으로 반전시켜 가독성 확보
- [x] 내부자 거래 내역의 색상을 text-up/text-down 공통 테마로 통합
- [x] 문서 harness, lint, typecheck, test, build가 통과한다.

## 남은 위험

- 없음. 단, 공개 운영 전 실제 광고 fill 상태는 AdSense 네트워크 응답에 의존하므로 별도 운영 smoke에서 확인한다.
