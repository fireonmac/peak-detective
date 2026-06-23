---
id: harness-foundation
status: completed
completed: 2026-06-23
---

# 문서와 하네스 기반 정리

## 목표

기존 장문 문서를 보존하면서 사람과 에이전트가 역할별 정본을 찾고 작업을 재개할 수 있는 저장소 기반 구조를 만듭니다.

## 완료 내용

- 기존 원문을 `docs/archive/2026-06-23/`에 보존
- `@product`, `@design`, `@architecture`, `@decisions`, `@roadmap` 역할 분리
- 짧은 `AGENTS.md`와 문서 지도 구성
- 사람용 `docs/`와 기계용 `harness/`, 실행 코드용 `scripts/harness/` 경계 정의
- `@harness`, `@playbook`, 하네스 결정과 참고 자료 구성
- roadmap과 playbook의 Phase 중복 제거
- 작업 로그를 실행 계획 수명주기로 분리
- 사용되지 않는 수동 `context-map.yaml` 제거
- project-context skill과 문서 검사 추가

## 주요 결정

- 하네스는 도구가 아니라 저장소의 정본·규약·검증 시스템입니다.
- `AGENTS.md`는 백과사전이 아니라 지도입니다.
- 도구별 역할 바인딩은 아키텍처가 아니라 하네스 결정 기록에 둡니다.
- LLM이 필요 없는 문서 검사는 일반 코드로 실행합니다.

## 검증

- `node scripts/harness/check-docs.mjs`
- 전체 활성 Markdown 로컬 링크 확인
- 이전 `@implementation`, `context-map.yaml` 참조 제거

## 후속 작업

- Phase 0 시장 범위와 첫 데이터 소스 확정
- 프로젝트 초기화 후 `pnpm harness:verify`로 통합
- 실제 코드 경계가 생기면 구조적 lint 추가
