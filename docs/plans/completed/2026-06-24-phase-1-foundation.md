---
id: phase-1-foundation
phase: 1
status: completed
updated: 2026-06-24
completed: 2026-06-24
---

# Phase 1 — 개발 기반 구성

## 목표

새 환경에서 하나의 명령 흐름으로 설치·검사·빌드할 수 있는 PNPM workspace와 Next.js 기반을 만든다. 제품 기능과 외부 데이터 연동은 섞지 않는다.

## 관련 컨텍스트

- [@architecture](../../architecture.md): 저장소 구조, 의존성 방향, 웹 경계
- [@decisions](../../decisions.md): Next.js, PNPM Workspaces와 초기 API 결정
- [@playbook](../../playbook.md): 구현 작업 검증과 완료 기준
- [@harness](../../harness.md): H1 프로젝트 명령과 실행 artifact 방향

## 허용 변경 범위

- 루트 package·workspace·TypeScript·lint·test 설정
- `.github/**`의 PR·CI 기반 파일
- `.gitignore`, `.env.example`
- `apps/web/**`
- `packages/core/**`
- `packages/contracts/**`
- 공통 설정 package
- `scripts/advisory-review.sh`, `.opencode/skills/advisory-review/**`의 advisory review adapter
- Phase 1 실행 계획과 roadmap

DB schema, 외부 provider 연결, 실제 지표 계산과 제품 UI는 변경하지 않는다.

## Acceptance

- [x] Node와 PNPM 버전이 저장소에 고정됨
- [x] `pnpm-workspace.yaml`과 최소 workspace가 구성됨
- [x] Next.js App Router 기본 페이지가 실행되고 server/client 경계를 침범하지 않음
- [x] TypeScript strict와 lint가 전체 workspace에 적용됨
- [x] 루트에서 lint, typecheck, test, build를 실행할 수 있음
- [x] 비밀 값과 생성물이 Git에서 제외되고 필요한 환경변수 이름만 예시로 제공됨
- [x] 새 checkout 기준 설치와 build가 성공함
- [x] 문서 검사가 프로젝트 검증 명령에 포함됨
- [x] Medium·Large 작업용 PR 템플릿이 범위·검증·남은 위험을 요구함

## 검증

최종 Gate는 다음 명령으로 실행했다.

```text
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm harness:verify
pnpm harness:review
```

## 진행 로그

### 2026-06-23

- 상태: 계획 생성
- 완료: Phase 0 변경을 main에 fast-forward 통합
- 완료: `task/phase-1-foundation` branch와 `.worktrees/phase-1-foundation` worktree 생성
- handoff: 구현 파일은 아직 생성하지 않았으며 다음 실행기는 이 계획의 Acceptance부터 시작
- 완료: 안전한 worktree 정리 순서와 PR evidence 템플릿 추가
- 다음: 공식 안정 버전을 확인하고 workspace·Next.js 최소 기반 구성
- 종료 방식: 전체 Gate 통과 후 커밋, 원격 branch push, Draft PR 리뷰·CI, merge 뒤 worktree 제거

### 2026-06-24

- 완료: `pnpm harness:verify`에 문서 검사를 포함하고 실제 foundation test 2개 추가
- 완료: build 시 Google Fonts 네트워크 의존성을 제거하고 한국어 metadata·문서 언어 설정 반영
- 완료: GitHub Actions CI에서 frozen install과 전체 deterministic Gate 실행
- 완료: advisory review가 deterministic Gate를 선행하고 committed·staged·unstaged·untracked 변경을 모두 검토하도록 보강
- 완료: lockfile 본문과 binary는 요약만 제공하고 실제 변경과 acceptance에 집중하도록 reviewer 입력 정리
- 검증: 현재 worktree와 새 checkout 상당 복사본에서 `pnpm install --frozen-lockfile`, `pnpm harness:verify` 통과
- advisory: 첫 리뷰의 유효 지적이었던 빈 test Gate를 실제 Node test로 수정; 최종 리뷰에서 추가 위험 없음
- 다음: 변경 커밋, Draft PR 생성, GitHub CI와 Final Review 통과 후 merge 및 Phase 2 전환

### 2026-06-24 머지 후 정리

- 완료: PR `#1`을 머지하고 작업 브랜치 기준 히스토리를 한국어 Conventional Commits으로 정리
- 완료: 커밋·PR 규칙을 `docs/conventions.md`로 문서화하고 문서 지도와 라우터에 연결
- 완료: 로컬 작업 트리에서 `.pnpm-store` 찌꺼기를 제거
- 완료: 최종 재리뷰 누락을 방지하도록 `pr-review-loop` 스킬을 갱신
- 다음: Phase 2 실행 계획을 활성화하고 PostgreSQL·Drizzle 기반을 시작

### 2026-06-24 OpenCode 누락 보완

- 발견: OpenCode adapter 파일은 있었지만 실행 패키지, 프로젝트 설정, 권한, command와 end-to-end 검증이 빠져 있었다.
- 조치: 별도 [OpenCode runner 하드닝 기록](2026-06-24-opencode-runner-hardening.md)에서 원인, 변경과 검증 결과를 보존한다.
- 결과: Phase 2 제품 작업에 들어가기 전 Phase 1 하네스 누락을 해소했다.

## 결과

Phase 1의 구현과 로컬 검증은 완료했고, PR 머지와 후속 정리는 끝났다. 다음 작업은 Phase 2 실행 계획으로 넘어가는 것이다.

## 수정사항 보고서

- 변경 배경: Phase 1 기반 작업을 재검토한 결과, 기반 자체를 폐기하고 다시 만드는 수준의 결함은 아니었고, 검증 누락과 하네스 결함을 중심으로 정리하면 되는 상태였다.
- 핵심 수정:
  - `pnpm harness:verify`에 문서 검사를 포함해 deterministic Gate와 문서 정합성을 묶었다.
  - `harness:review`를 추가하고, gate 선행과 변경 범위 포착을 보강했다.
  - `apps/web`의 기본 페이지에서 Google Fonts 네트워크 의존성을 제거하고, 한국어 metadata와 시스템 폰트 기반 레이아웃으로 바꿨다.
  - 실제로 실행되는 Node test를 추가해 현재 검증이 허수 체크가 아니도록 만들었다.
  - GitHub Actions CI를 추가해 새 checkout 기준의 frozen install과 전체 검증을 자동화했다.
  - advisory review 입력에 committed, staged, unstaged, untracked 변경을 모두 포함하도록 조정했다.
  - 커밋·PR 규칙을 별도 `@conventions` 문서로 고정하고 project-context 라우팅에 연결했다.
  - 최종 재리뷰 누락을 막도록 `pr-review-loop` 스킬을 갱신했다.
- 검증 결과:
  - `node scripts/harness/check-docs.mjs`
  - `pnpm install --frozen-lockfile`
  - `pnpm lint`
  - `pnpm typecheck`
  - `pnpm test`
  - `pnpm build`
  - `pnpm harness:verify`
  - `pnpm harness:review`
  - 새 checkout 상당 복사본에서도 install과 `harness:verify` 통과
- 현재 판단:
  - Phase 1의 구현과 로컬 검증은 끝났다.
  - Phase 2 PostgreSQL·Drizzle·Repository 작업을 시작할 준비가 됐다.
