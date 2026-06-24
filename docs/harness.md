# @harness — 에이전트 작업 시스템

이 문서는 고점탐정의 **도구 독립적인 에이전트 하네스 아키텍처, 컨텍스트 전략, 검증 흐름**의 정본입니다. 현재 도구와 모델의 배정은 [하네스 결정 기록](harness-decisions.md)에만 정의합니다.

## 목적

하네스는 특정 모델용 프롬프트 모음이 아닙니다. 서로 다른 실행기가 같은 기준으로 아래 루프를 반복하게 하는 저장소 기반 통제 시스템입니다.

```text
Orient
→ Route context
→ Declare task contract
→ Execute in isolation
→ Run deterministic gates
→ Review semantics
→ Record evidence and state
```

성공 기준:

- 새 세션이 이전 대화 없이 현재 상태를 찾습니다.
- 필요한 문서와 코드만 선택적으로 읽습니다.
- 작업 범위 밖 변경과 아키텍처 우회를 통제합니다.
- 검증되지 않은 완료 주장을 허용하지 않습니다.
- 모델이나 IDE가 바뀌어도 정본과 검증 방식이 유지됩니다.

## 계층

| 계층 | 책임 | 정본 |
|---|---|---|
| Knowledge | 제품·디자인·아키텍처·결정 | `docs/` |
| Orientation | 고정 진입점과 문서 지도 | `AGENTS.md`, `docs/README.md` |
| Planning | 현재 방향과 실행 계획 | `roadmap.md`, `plans/` |
| Protocol | 범위·검증·완료 규약 | `playbook.md` |
| Execution | 계획·구현·리뷰 역할 | 하네스 결정과 플랫폼 adapter |
| Gates | 결정적 검사와 의미 기반 리뷰 | `scripts/harness/`, eval |
| Evidence | 명령 결과·결정·완료 기록 | 실행 계획, Git, CI artifact |

## 실행 역할

도구 이름 대신 다음 역할을 기준으로 설계합니다.

| 역할 | 책임 | 권한 기본값 |
|---|---|---|
| Planner | 컨텍스트 선택, 작업 계약, 결정 영향 분석 | 읽기 중심 |
| Executor | 허용 범위 구현과 자체 검증 | Medium·Large/병렬 작업의 worktree 내부 편집 |
| Deterministic Verifier | 링크·lint·test·build 등 재현 가능한 검사 | 실행 전용 |
| Advisory Reviewer | 의미상 누락과 위험 후보 탐색 | 읽기 전용 |
| Final Reviewer | acceptance와 결정 적합성 판정 | 읽기·승인 |

현재 역할 바인딩과 재검토 조건은 [하네스 결정 기록](harness-decisions.md)을 따릅니다.

## 컨텍스트 전략

```text
Always
└── AGENTS.md

Route
└── docs/README.md 또는 project-context skill metadata

On demand
├── 역할 문서의 관련 heading
├── 활성 실행 계획
├── 대상 코드와 테스트
└── 현재 diff
```

우선순위는 다음과 같습니다.

1. 불필요한 문서를 읽지 않습니다.
2. 파일 전체보다 관련 heading과 코드 범위를 읽습니다.
3. 긴 대화는 압축하되 저장소 정본을 대체하지 않습니다.
4. provider prompt cache는 반복 비용과 지연을 줄이는 보조 수단으로만 사용합니다.
5. 문서가 크게 성장할 때만 generated context bundle, `llms.txt`, 검색 index를 검토합니다.

금지:

- 모든 역할 문서를 매 turn 주입
- archive나 과거 대화를 현재 정본으로 사용
- 생성 요약을 원문보다 우선
- 캐시를 stale knowledge의 근거로 사용

## 작업 계약

모든 Medium·Large 작업은 다음을 명시합니다.

```yaml
id: first-indicator-card
phase: 3
objective: 첫 실제 지표를 RSC 카드로 표시
contexts:
  - design:data-state-model
  - architecture:data-ingestion
allowed_changes:
  - apps/web/**
  - packages/core/**
acceptance:
  - source and observed time visible
  - stale and failed states visible
verification:
  - pnpm typecheck
  - pnpm test
```

템플릿은 `harness/templates/`, 사람용 계획은 `docs/plans/`에서 관리합니다.

## 실행 흐름

1. Planner가 roadmap과 관련 역할 문서를 읽고 작업 계약을 작성합니다.
2. Medium·Large 또는 병렬 작업이면 Executor가 task branch의 별도 worktree에서 허용 범위만 변경합니다.
3. Deterministic Verifier가 변경 종류에 맞는 Gate를 실행합니다.
4. Advisory Reviewer가 선택적으로 의미상 누락 후보를 제시합니다.
5. 검증된 변경을 커밋하고 Medium·Large 구현은 [PR 템플릿](../.github/pull_request_template.md)에 범위, Gate 결과와 남은 위험을 기록한 Draft PR을 만듭니다.
6. Final Reviewer와 CI가 PR의 acceptance를 판정합니다.
7. 승인 후 merge하고 clean 상태를 확인한 worktree와 task branch를 안전하게 제거한 뒤 결과와 다음 작업을 실행 계획과 roadmap에 반영합니다.

## 검증 원칙

- LLM이 필요 없는 검사는 LLM을 호출하지 않습니다.
- 모델 리뷰보다 재현 가능한 명령 결과가 우선합니다.
- 문서 규칙이 반복 위반되면 lint 또는 구조 테스트로 승격합니다.
- 검사 오류 메시지는 문제뿐 아니라 수정 방법을 알려야 합니다.
- archive는 링크 유효성만 확인하고 현재 의미 검증에서는 제외합니다.

## 권한 기준

- 저장소 내부 읽기: allow
- task 허용 범위 편집: allow 또는 ask
- 저장소 밖 접근: deny
- 검증 명령: allow
- 패키지 설치와 네트워크: ask
- commit: ask
- push, deploy, production migration: deny 또는 명시적 ask
- PR 생성·merge·원격 branch 삭제: 명시적 ask
- 파괴적 명령: deny

플랫폼별 설정은 이 정책을 구현하는 adapter이며 정본이 아닙니다.

## 성숙 단계

| 단계 | 목표 |
|---|---|
| H0 | 문서 지도, 역할 정본, 작업 규약, 기본 문서 검사 |
| H1 | 프로젝트 명령, 변경 기반 검증, 실행 artifact, 플랫폼 adapter |
| H2 | 데이터·Job·UI 회귀 eval과 구조적 아키텍처 검사 |
| H3 | GitHub 자동화, trace·비용 측정, 실패 replay, 정기 garbage collection |

진행 상태는 실행 계획으로 관리하며 이 문서에 체크박스를 쌓지 않습니다.

현재 문서 Gate는 다음 명령으로 실행합니다.

```bash
node scripts/harness/check-docs.mjs
```

H1 프로젝트 Gate와 advisory review는 다음 명령으로 실행합니다. `harness:verify`는 OpenCode 설정·스킬 발견 검사도 포함합니다. `harness:review`는 내부에서 `harness:verify`를 먼저 실행하며, reviewer의 의견은 완료 승인을 대체하지 않습니다.

```bash
pnpm harness:verify
pnpm harness:review
```

OpenCode는 workspace에 고정된 버전을 `pnpm exec opencode`로 실행합니다. 프로젝트 adapter는 다음 세 명령을 제공합니다.

- `/task <작업>`: `project-context`를 통해 최소 정본을 선택하고 작업 계약 선언
- `/verify`: 결정적 Gate 실행과 실패 요약
- `/review`: Gate 이후 읽기 전용 advisory review

프로젝트별 권한과 Ollama provider는 `opencode.json`, 명령·agent·skill은 `.opencode/`를 구현 정본으로 삼습니다.

GitHub Actions의 advisory review는 `self-hosted` + `peak-detective-review` 라벨을 가진 러너에서 비동기로 돌고, 결과는 PR 코멘트로 게시합니다. 로컬 `pnpm harness:review`는 같은 로컬 모델을 쓰는 동기식 수동 실행용입니다.

## 측정

- 새 세션의 현재 작업 파악 시간
- 불필요하게 로드한 context token
- 관련 없는 변경 비율
- 검증 없는 완료 주장 횟수
- 아키텍처 경계 위반 횟수
- 실패 재현 시간
- agent review의 유효 지적 비율과 비용
