# Repository Agent Guide

이 파일은 모든 코딩 에이전트가 가장 먼저 읽는 고정 진입점이다. 제품 내용이나 상세 체크리스트를 복제하지 않고 필요한 정본으로 연결한다.

## Start Here

1. [문서 지도](docs/README.md)에서 작업에 필요한 역할 문서를 선택한다.
2. [현재 상태](docs/roadmap.md#현재-상태)에서 현재 Phase와 다음 작업을 확인한다.
3. [실행 체크리스트](docs/playbook.md)에서 대상 항목과 완료 기준을 확인한다.
4. 하네스 동작이나 실행기 선택이 필요하면 [@harness](docs/harness.md)를 따른다.

모든 문서를 선제적으로 읽지 않는다. [문서 지도](docs/README.md)와 `.agents/skills/project-context` skill의 설명에 맞춰 필요한 문서와 heading만 읽는다.

## Work Intake Protocol

사용자는 스킬 이름이나 하네스 절차 이름을 기억할 필요가 없다. 에이전트가 모든 요청에 대해 아래 절차를 자동 적용한다.

1. Intake: 요청을 작업 종류와 크기로 분류한다. 변경 종류는 문서, UI, domain, repository, job, 기술 스택, package/dependency, public contract, schema/migration, 하네스 중 해당 항목을 표시한다.
2. Route: `docs/README.md`와 project-context skill을 사용해 필요한 정본 문서만 선택한다. 기술 스택·package·public contract·schema·하네스 변경은 구현 전에 `@architecture`, `@conventions`, `@playbook`, 필요한 결정 기록을 확인한다.
3. Impact: 코드, 설정, 문서, 실행 계획, 결정 기록, CI, 보안·데이터 경계 중 무엇이 영향을 받는지 점검한다. 영향을 받지 않는다고 판단한 정본은 생략 이유를 남긴다.
4. Plan: Medium·Large 작업 또는 기술 스택·package/dependency·public contract·schema/migration·하네스 변경은 구현 전에 `docs/plans/active` 계획을 만들거나 기존 활성 계획에 목표, 허용 범위, 완료 조건, 검증을 기록한다. Small 작업만 명시적 small-scope 예외로 계획을 생략할 수 있다.
5. Execute: 허용 변경 범위 안에서만 수정한다. 새 dependency, package script, 테스트 러너, 빌드 도구, public export 이름은 코드와 역할 문서가 함께 바뀌어야 한다.
6. Verify: 변경 종류에 맞는 deterministic gate를 실행한다. 검증 출력 없이 완료를 주장하지 않는다.
7. Record: 실행 계획, 관련 역할 문서, 결정 기록, PR 본문에 실제 변경·검증·남은 위험·생략 이유를 기록한다.
8. PR: PR 템플릿의 작업 분류, 확인한 정본 문서, 계획/예외, 검증, merge 소유권을 채운다. PR이 준비되면 merge-ready 상태에서 멈춘다.

## Working Contract

- 한 번에 검증 가능한 작업 묶음 하나만 수행한다.
- 작업 전에 목표, 허용 변경 범위, 완료 조건, 검증 명령을 선언한다.
- 기존 아키텍처를 임의로 바꾸지 않는다.
- 제품·기술·방향성 결정 변경은 `docs/decisions.md`, 하네스 변경은 `docs/harness-decisions.md`에 먼저 기록한다.
- 커밋 메시지와 PR 메타데이터 규칙은 `docs/conventions.md`를 먼저 확인한다.
- 관련 없는 리팩터링과 의존성 추가를 섞지 않는다.
- 실제 검증 출력 없이 완료를 주장하지 않는다.
- 작업 후 `@roadmap`, `@playbook`, 실행 기록을 실제 결과에 맞게 갱신한다.

## Verification

구현 전 단계에는 `node scripts/harness/check-docs.mjs`로 문서 링크와 역할 정합성을 검증한다. 코드가 생기면 변경 범위에 맞는 lint, typecheck, unit, integration, build와 수동 확인을 추가한다. 모델의 리뷰는 보조 증거이며 결정적 검증을 대체하지 않는다.

## Safety

- 기능·수정 작업은 결과 중심의 짧은 브랜치 이름에서 수행하고 PR을 통합 경계로 사용한다.
- 별도 Git worktree는 병렬 작업, 장기 작업, main checkout을 유지해야 하는 경우에만 선택한다.
- Small 문서 수정처럼 충돌·격리 위험이 낮은 순차 작업은 현재 checkout에서 브랜치를 만든 뒤 수행할 수 있다.
- Medium·Large 구현은 검증·커밋 후 PR을 리뷰와 CI evidence 경계로 사용하고, merge-ready 상태에서 멈춘다.
- 최종 merge 실행은 사용자 소유다. 에이전트는 PR 생성, CI 확인, 리뷰 요약, merge 방식 추천까지만 수행하고 사용자의 해당 PR 명시 지시 없이는 merge하지 않는다.
- 저장소 밖 파일 접근, 파괴적 명령, push, PR 생성, merge, 배포, production migration은 명시적 승인을 요구한다.
- 로컬 LLM은 하네스나 리뷰 Gate에 사용하지 않는다.
- 비밀 값, 원본 금융 데이터 응답의 민감 정보, 사용자 정보는 대화 메모리에 저장하지 않는다.
