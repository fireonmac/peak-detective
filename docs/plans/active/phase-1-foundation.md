---
id: phase-1-foundation
phase: 1
status: active
updated: 2026-06-23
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
- Phase 1 실행 계획과 roadmap

DB schema, 외부 provider 연결, 실제 지표 계산과 제품 UI는 변경하지 않는다.

## Acceptance

- [ ] Node와 PNPM 버전이 저장소에 고정됨
- [ ] `pnpm-workspace.yaml`과 최소 workspace가 구성됨
- [ ] Next.js App Router 기본 페이지가 실행되고 server/client 경계를 침범하지 않음
- [ ] TypeScript strict와 lint가 전체 workspace에 적용됨
- [ ] 루트에서 lint, typecheck, test, build를 실행할 수 있음
- [ ] 비밀 값과 생성물이 Git에서 제외되고 필요한 환경변수 이름만 예시로 제공됨
- [ ] 새 checkout 기준 설치와 build가 성공함
- [ ] 문서 검사가 프로젝트 검증 명령에 포함됨
- [x] Medium·Large 작업용 PR 템플릿이 범위·검증·남은 위험을 요구함

## 검증

정확한 명령은 package 구성을 확정한 뒤 기록한다. 최소 Gate는 다음을 포함한다.

```text
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm harness:verify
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

## 결과

진행 중.
