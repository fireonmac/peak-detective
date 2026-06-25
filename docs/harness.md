# @harness — 에이전트 작업 시스템

이 문서는 고점탐정의 **도구 독립적인 에이전트 하네스 아키텍처, 컨텍스트 전략, 검증 흐름**의 정본입니다. 현재 도구와 모델의 배정은 [하네스 결정 기록](harness-decisions.md)에만 정의합니다.

## 목적

하네스는 특정 모델용 프롬프트 모음이 아닙니다. 서로 다른 실행기가 같은 기준으로 아래 루프를 반복하게 하는 저장소 기반 통제 시스템입니다.

```text
Orient
→ Route context
→ Declare task contract
→ Check impact and plan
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
| Gates | 결정적 검사와 의미 기반 리뷰 | `scripts/harness/`, CI, PR review |
| Evidence | 명령 결과·결정·완료 기록 | 실행 계획, Git, CI artifact |

## 실행 역할

도구 이름 대신 다음 역할을 기준으로 설계합니다.

| 역할 | 책임 | 권한 기본값 |
|---|---|---|
| Planner | 컨텍스트 선택, 작업 계약, 결정 영향 분석 | 읽기 중심 |
| Executor | 허용 범위 구현과 자체 검증 | 작업 브랜치 내부 편집, 필요 시 별도 worktree |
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
├── 선행 조건 대기 중인 pending 계획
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

작업 계약의 운영 정본은 [@playbook의 작업 시작 계약](playbook.md#작업-시작-계약)입니다. 하네스 관점에서는 다음 원칙만 고정합니다.

- Medium·Large 작업은 active plan과 PR 본문에 목표, 범위, acceptance, verification을 남깁니다.
- 다음 Phase처럼 시작 전 후보로 계획만 잡아둘 작업은 pending plan으로 두고 현재 작업으로 실행하지 않습니다.
- active plan이 없고 pending plan만 있을 때도 자동으로 실행하지 않습니다. 사용자에게 현재 브랜치에서 진행할지, 현재 작업을 마무리하고 PR을 올린 뒤 새 브랜치에서 진행할지, 또는 다른 작업을 시작할지 확인한 뒤 active로 승격합니다.
- Small 작업은 대화와 Git 변경 기록으로 충분하지만, 하네스·기술 스택·public contract·schema 변경이면 영향 문서를 먼저 확인합니다.
- 별도 YAML task/result artifact는 CI나 자동화가 실제 소비하게 될 때만 추가합니다.

## 실행 흐름

실제 순서와 완료 기준은 [@playbook의 작업 Intake](playbook.md#작업-intake)와 [격리와 통합](playbook.md#격리와-통합)이 소유합니다. 이 문서는 각 단계가 어떤 하네스 역할에 매핑되는지만 정의합니다.

| 흐름 | 주 역할 | evidence |
|---|---|---|
| Intake, Route, Impact, Plan | Planner | active/pending plan, 결정 기록, 선택한 정본 문서 |
| Execute | Executor | diff, test fixture, migration, UI 확인 |
| Verify | Deterministic Verifier | 명령 출력, CI, 구조 검사 |
| Review | Advisory Reviewer, Final Reviewer | PR review, 남은 위험, acceptance 판정 |
| Record, PR | Planner, Executor | 실행 계획 로그, PR 본문, Git commit |

## 검증 원칙

- LLM이 필요 없는 검사는 LLM을 호출하지 않습니다.
- 모델 리뷰보다 재현 가능한 명령 결과가 우선합니다.
- 문서 규칙이 반복 위반되면 lint 또는 구조 테스트로 승격합니다.
- package, workspace, public contract처럼 코드·설정에서 드러나는 정본 사실은 대응하는 역할 문서와 구조적으로 동기화합니다.
- 검사 오류 메시지는 문제뿐 아니라 수정 방법을 알려야 합니다.
- archive는 링크 유효성만 확인하고 현재 의미 검증에서는 제외합니다.

## 권한 모델

권한의 상세 운영 규칙은 [@playbook의 격리와 통합](playbook.md#격리와-통합), [@conventions의 PR 규칙](conventions.md#pr-규칙), [Merge 규칙](conventions.md#merge-규칙)을 따릅니다. 하네스가 고정하는 경계는 세 가지입니다.

- 저장소 정본, 허용 범위, 결정적 Gate를 벗어나는 변경은 에스컬레이션합니다.
- push, PR 생성, merge, 원격 정리, 배포, production migration은 명시적 승인 경계로 둡니다.
- 최종 merge는 사용자 소유이며, 플랫폼별 설정은 이 정책을 구현하는 adapter입니다.

## 성숙 단계

| 단계 | 목표 |
|---|---|
| H0 | 문서 지도, 역할 정본, 작업 규약, 기본 문서 검사 |
| H1 | 프로젝트 명령, 변경 기반 검증, 실행 artifact, 플랫폼 adapter |
| H2 | 데이터·Job·UI 회귀 fixture와 구조적 아키텍처 검사 |
| H3 | GitHub 자동화, trace·비용 측정, 실패 replay, 정기 garbage collection |

진행 상태는 실행 계획으로 관리하며 이 문서에 체크박스를 쌓지 않습니다.

현재 문서 Gate는 다음 명령으로 실행합니다.

```bash
node scripts/harness/check-docs.mjs
```

이 스크립트는 링크 검사, 역할 지도, intake contract, 문서·설정 싱크처럼 서로 다른 책임을 rule group으로 선언하고 공통 runner로 실행합니다. 문장 전체를 고정하기보다 heading, 필드, 단계 순서 같은 구조를 우선 검사합니다. 새 문서 규칙은 임의의 `if` 블록을 덧붙이기보다 기존 rule group을 확장하거나 새 group을 추가합니다.

H1 프로젝트 Gate는 다음 명령으로 실행합니다. 모델 리뷰는 보조 증거일 뿐이며 완료 승인을 대체하지 않습니다.

```bash
pnpm harness:verify
```

Codex Desktop의 review pane, `/review`, PR 리뷰, 또는 Codex GitHub Action은 의미 기반 리뷰에 사용할 수 있다. Gemma, Qwen, Ollama 등 로컬 LLM 기반 review는 하네스 Gate나 자동화에 사용하지 않는다.
## 측정

- 새 세션의 현재 작업 파악 시간
- 불필요하게 로드한 context token
- 관련 없는 변경 비율
- 검증 없는 완료 주장 횟수
- 아키텍처 경계 위반 횟수
- 실패 재현 시간
- agent review의 유효 지적 비율과 비용
