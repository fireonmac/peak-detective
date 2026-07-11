# 하네스 결정 기록

이 문서는 에이전트 작업 시스템의 도구 선택, 모델 역할, 컨텍스트와 검증 정책을 기록한다.

## 결정 요약

| ID | 결정 | 상태 | 재검토 트리거 |
|---|---|---|---|
| H-001 | 하네스 정본은 저장소에 둔다 | 채택 | 재검토하지 않음 |
| H-002 | Codex를 설계·최종 리뷰에 사용 | 채택 | 품질·비용 실측이 다른 모델에 열세 |
| H-003 | Codex를 주 구현 실행기로 사용 | 채택 | 자동화·모델 제어·안정성 병목 |
| H-004 | Codex-first programmable runner로 전환 | 채택 | Codex 자동화가 반복 병목이 되거나 외부 runner 요구가 생김 |
| H-005 | 로컬 LLM 리뷰를 사용하지 않음 | 채택 | 비용·한도·보안 요구가 바뀌어도 별도 결정 필요 |
| H-006 | deterministic Gate가 모델 리뷰보다 우선 | 채택 | 재검토하지 않음 |
| H-007 | 컨텍스트는 역할별로 선택 로드 | 채택 | 문서 규모가 별도 검색 index를 요구 |
| H-008 | 브랜치와 PR을 기본 통합 경계로 사용 | 채택 | 병렬 작업 충돌이나 격리 요구가 반복적으로 커질 때 |
| H-009 | Hermes·OpenHands·LangGraph 도입 보류 | 보류 | 현재 도구로 해결 못 하는 운영 요구 발생 |
| H-010 | Codex Pro 요금제로 Codex 전용 실행면 사용 | 채택 | 비용·한도·품질 실측이 기대와 다를 때 |
| H-011 | 최종 PR merge는 사용자 소유 | 채택 | 사용자가 특정 자동 merge 정책을 새로 승인 |
| H-012 | 코드·설정과 역할 문서의 싱크를 구조 검사로 승격 | 채택 | 문서 규모가 별도 schema나 generated index를 요구 |
| H-013 | AGENTS.md는 작업 intake 프로토콜을 강제 | 채택 | 더 강한 machine-readable task schema가 필요할 때 |
| H-014 | 미사용 harness artifact 디렉터리를 두지 않음 | 채택 | CI나 자동화가 task/result/eval artifact를 실제 소비할 때 |
| H-015 | 시작 전 후보 계획은 pending으로 분리 | 채택 | 복수 active 작업이나 PR merge 전 다음 Phase 착수가 다시 반복될 때 |
| H-016 | 커밋 전 safety check와 사용자 승인 요구 | 채택 | 사용자가 승인 없는 자동 커밋을 다시 선호할 때 |
| H-017 | 코드 포함 작업 단위 pre-commit-review 기록 요구 | 채택 | pre-commit-review가 형식적 소음이 되어 사용자 피로를 늘릴 때 |
| H-018 | 저장소 브랜치 네이밍이 플랫폼 기본값보다 우선 | 채택 | 플랫폼별 branch prefix 정책을 저장소가 수용하기로 할 때 |
| H-019 | active plan 진행 로그는 열린 항목을 하나로 제한 | 채택 | 여러 병렬 하위 작업을 하나의 active plan에서 동시에 열어야 할 때 |
| H-020 | pending은 작업 단위 캡슐, roadmap은 계획 정본과 단일 next-up 포인터로 사용 | 채택 | 여러 pending 후보를 한 작업처럼 병렬 진행해야 하는 운영 요구가 생길 때 |
| H-021 | contextual commits는 Git 규칙의 한국어 제목을 따른다 | 채택 | 커밋 메시지 언어 정책을 프로젝트 밖 convention으로 바꿀 때 |
| H-022 | 새 PR 생성 시 project-learning-notes를 실행한다 | 채택 | 학습 노트 작성이 PR 흐름의 병목이나 중복 기록이 될 때 |
| H-023 | Small direct-to-main push는 lint gate를 요구한다 | 채택 | 직접 push가 충돌이나 검증 누락을 만들 때 |
| H-024 | 구현·운영 변경 PR 완료는 completed 계획 기록을 동반한다 | 채택 | Small 구현 변경에서 plan 기록 비용이 반복적으로 과할 때 |
| H-025 | 새 브랜치 구현은 계획 검토와 문서 커밋 뒤 시작한다 | 채택 | 계획 승인·문서 커밋 경계가 자동화 artifact로 대체될 때 |
| H-026 | 외부 데이터 provider 구현 전 source gate를 먼저 통과한다 | 채택 | gate가 과도해 source spike 속도를 반복적으로 막을 때 |

## H-001 — 저장소 기반 portable harness

- 결정: `AGENTS.md`, `docs`, `scripts/harness`, PR 템플릿, CI를 하네스 정본과 실행면으로 둔다.
- 이유: 모델·IDE·요금제 변경과 무관하게 작업 기준을 유지한다.
- 포기: 특정 도구의 개인 메모리만으로 더 빠르게 시작하는 편의.
- 원칙: 플랫폼 설정은 정본을 참조하는 얇은 adapter다.

## H-002 — Codex는 설계자와 리뷰어

- 결정: 제품·디자인·아키텍처 설계, task contract, 최종 리뷰를 Codex가 담당한다.
- 이유: 현재 대부분의 설계가 이미 이 대화 흐름에서 이루어지고 있으며 깊은 문맥 판단에 강한 모델을 집중 사용한다.
- 제한: 독립 검증이 중요한 작업에서는 같은 세션이 설계·구현·승인을 모두 맡지 않는다.
- 비용: Codex Pro 요금제 안에서 사용량, 대기 시간, 병렬 작업 한도를 측정한다.

## H-003 — Codex는 주 구현 실행기

- 결정: 코드 작성, 테스트, migration, 브라우저 확인은 Codex Desktop과 필요한 Codex 자동화면이 담당한다.
- 이유: 현재 작업자는 Codex Pro 요금제로 Codex를 전용 실행면으로 사용하고 있으며, skills, worktree, terminal, GitHub, 브라우저 확인을 한 작업 루프에서 처리할 수 있다.
- 제한: task contract 밖 설계 변경을 독자적으로 승인하지 않는다.
- 안전: 저장소 밖 접근과 파괴적 명령은 막고 push·배포는 승인 대상으로 둔다.

## H-004 — Codex-first programmable runner

- 날짜: 2026-06-24
- 상태: 채택
- 결정: OpenCode 전용 runner 계획과 구현을 제거하고 Codex Desktop, Codex worktree, `codex exec`, Codex SDK, Codex GitHub Action을 기본 자동화 실행면으로 사용한다.
- 이유: Codex Desktop이 이미 skills, worktree, review pane, Git 작업, MCP, automations를 지원하고, 비대화형·CI 작업은 `codex exec`, SDK, GitHub Action으로 분리할 수 있다.
- 패턴: 사람-대화형 설계·리뷰는 Codex Desktop, 반복 로컬 검사는 Codex app automation 또는 `codex exec`, CI·PR 자동화는 Codex GitHub Action, 내부 도구화는 Codex SDK를 우선한다.
- adapter: repo skill은 OpenCode 전용 `.opencode/skills`가 아니라 Codex와 여러 agent가 공유 가능한 `.agents/skills`에 둔다.
- 포기: OpenCode server, TypeScript SDK, OpenCode provider 설정을 이 저장소 하네스의 정식 실행면으로 유지하지 않는다.
- 재검토: Codex SDK/Action이 필요한 승인·비용·격리 요구를 충족하지 못하거나, Hermes 같은 외부 agent가 메시징·원격 상주·장기 메모리 요구를 명확히 해결할 때 비교한다.

## H-005 — 로컬 LLM 리뷰 제외

- 날짜: 2026-06-24
- 상태: 채택
- 결정: Gemma, Qwen, Ollama 등 로컬 LLM을 하네스 runner, advisory review, 완료 Gate에 사용하지 않는다.
- 이유: 하네스 실행면을 Codex Desktop과 Codex 자동화면으로 단순화하고, 로컬 모델 설치·상태·성능 편차를 검증 체계에서 제거한다.
- 정리: 과거 로컬 LLM 리뷰 로그도 현재 작업 기록에서 제거한다.
- 금지: 새 작업의 필수 검증, PR 리뷰, 자동화, 완료 판단에 로컬 LLM 출력을 요구하는 것.
- 재검토: 없음. 다시 도입하려면 새 하네스 결정으로 비용, 보안, 재현성, 실패 처리 기준을 먼저 정의한다.

## H-006 — 결정적 검증 우선

- 결정: 링크, lint, typecheck, test, build, migration과 smoke 결과가 모델 의견보다 우선한다.
- 이유: 모델 리뷰는 비결정적이며 완료 증거를 대신할 수 없다.
- 원칙: LLM이 필요 없는 검사는 LLM을 호출하지 않는다.

## H-007 — 선택적 컨텍스트

- 결정: `AGENTS.md`만 항상 읽고 문서 지도와 project skill을 통해 역할 문서와 heading을 요청에 따라 로드한다.
- 이유: 전체 문서 주입은 비용뿐 아니라 주의 분산과 충돌 가능성을 높인다.
- 도구: skill progressive disclosure, `rg`, heading range. 역할 라우팅은 `docs/README.md`만 정본으로 두고 `project-context`는 그 표를 읽는 adapter로 유지한다.
- 캐시: prompt cache와 대화 압축은 보조 수단이며 불필요한 컨텍스트를 정당화하지 않는다.

## H-008 — 브랜치와 PR 중심 통합

- 결정: 기능·수정 작업은 브랜치와 PR을 기본 작업 단위로 삼고, PR을 리뷰·CI·검증 evidence의 통합 경계로 사용한다. 단, Small 문서·하네스 수정처럼 한 영역에 닫히고 충돌 위험이 낮은 순차 작업은 사용자가 push까지 명시한 경우 H-023의 lint gate를 거쳐 현재 checkout에서 직접 push할 수 있다.
- 기본: Medium·Large 작업은 현재 checkout에서 도구나 작업자 접두어 없이 현재 작업 맥락을 잘 나타내는 결과 중심의 짧은 kebab-case slug 브랜치를 만들고 작업한다.
- worktree: 병렬 작업, 장기 작업, main checkout 유지가 필요한 경우에만 선택한다.
- 기준: 필요한 파일·명령만 허용하고 외부 경로, 파괴적 명령, production 변경은 막는다. push, PR 생성·merge와 원격 정리는 명시적 승인 대상으로 둔다.
- 종료: PR merge 후 작업 브랜치와 선택적으로 만든 worktree를 제거한다.
- 이유: PR 중심으로 diff·Gate·리뷰 기록을 모으면서, worktree가 불필요하게 작업 흐름을 복잡하게 만들지 않도록 한다.

## H-009 — 추가 framework 보류

- Hermes: 개인 메모리, 메시징 gateway, 원격/VPS 상주 agent, Nous Portal 또는 Codex OAuth provider를 통한 다중 모델 라우팅 요구가 생길 때 검토한다. 현재는 repo 하네스의 정본이나 runner로 채택하지 않는다.
- OpenHands: GitHub Issue → 격리 구현 → PR의 대규모 자동화가 필요할 때 검토한다.
- LangGraph: 장기 실행 상태 머신, 중단·재개, human approval graph가 필요할 때 검토한다.
- 현재 판단: Codex Desktop과 Codex 자동화면의 역할과 중복되므로 추가하지 않는다.

## H-010 — Codex Pro 사용

- 날짜: 2026-06-24
- 상태: 채택
- 결정: Codex Pro 요금제로 전환했고 하네스 기본 실행면은 Codex에 집중한다.
- 측정: 사용량 한도 도달 빈도, 추가 credit, 중단 시간, 병렬 Codex 작업 수, CI·PR 자동화의 대기 시간을 계속 관찰한다.
- 재검토: Codex Pro에서도 자동화 한도, 장기 실행, 원격 상주, 권한 분리 요구가 반복 병목이 될 때 H-009의 보류 도구를 다시 비교한다.

## H-011 — 최종 PR merge는 사용자 소유

- 날짜: 2026-06-24
- 상태: 채택
- 맥락: PR 중심 작업 흐름에서 에이전트가 구현, 커밋, push, PR 생성, CI 확인까지 수행할 수 있지만 최종 통합 권한까지 자동으로 행사하면 사용자의 리뷰·승인 경계가 흐려진다.
- 결정: 에이전트의 기본 정지선은 `merge-ready`다. 에이전트는 PR 생성, CI 확인, 리뷰 요약, merge 방식 추천까지만 수행하고, 사용자가 특정 PR 번호와 merge 실행을 명시하지 않으면 merge하지 않는다.
- 이유: 하네스는 자동화 속도보다 권한 경계, 검증 evidence, 사용자 최종 판단을 우선한다.
- 포기한 것: `마무리해`, `진행해` 같은 포괄 지시를 merge 승인으로 해석하는 편의.
- 재검토 트리거: 사용자가 branch protection, required review, auto-merge 조건을 별도 정책으로 정의하고 특정 자동 merge 범위를 승인할 때.
- 검증 방법: PR 템플릿과 문서 하네스가 merge owner 체크를 요구한다.
- 영향받는 adapter: Codex Desktop GitHub 흐름, `gh` CLI fallback, GitHub connector PR workflow.

## H-012 — 코드·설정과 역할 문서의 싱크 검사

- 날짜: 2026-06-24
- 상태: 채택
- 맥락: Vitest를 package와 test script에 추가했지만 시스템 기준의 기술 기준선에 즉시 반영하지 못했다. 기존 문서 하네스는 링크, alias, stale path, active plan처럼 구조적 존재만 검사했기 때문에 코드·설정과 문서 의미의 불일치를 잡지 못했다.
- 결정: 핵심 dependency, package script, public contract 이름처럼 코드·설정에서 드러나는 정본 사실은 대응하는 역할 문서와 구조적으로 동기화한다. 반복 위반이 발생한 항목은 `scripts/harness/check-docs.mjs`의 실패 조건으로 승격한다.
- 이유: 하네스가 대화 기억이나 수동 주의력에 의존하면 문서가 빠르게 레거시 설명서가 된다. 코드에서 확인 가능한 사실은 deterministic Gate가 잡아야 한다.
- 포기한 것: 모든 의미 싱크를 사람 리뷰나 PR 본문 체크박스에만 맡기는 방식.
- 재검토 트리거: 문서와 코드 매핑이 늘어나 수동 JavaScript rule보다 schema, generated inventory, 또는 별도 docs sync index가 더 안전해질 때.
- 검증 방법: `node scripts/harness/check-docs.mjs`가 rule group catalog로 package manager, web stack, DB/ORM, 테스트 러너의 architecture sync와 public contract 문서화를 검사한다.
- 영향받는 adapter: 문서 하네스, PR 검증, Codex Desktop 작업 루프.

## H-013 — AGENTS.md 작업 intake 프로토콜

- 날짜: 2026-06-24
- 상태: 채택
- 맥락: `AGENTS.md`의 자동 트리거 규칙이 예외 목록처럼 보였고, 실제 작업이 어떤 순서로 진행되어야 하는지 충분히 강제하지 못했다.
- 결정: `AGENTS.md`는 모든 작업에 적용되는 Intake → Route → Impact → Plan → Execute → Verify → Record → PR 프로토콜을 명시한다. 사용자는 스킬명이나 절차명을 기억하지 않으며, 에이전트가 작업 종류와 크기를 분류해 필요한 정본 문서와 계획을 자동 선택한다.
- 이유: 하네스는 특정 예외를 기억하는 체크리스트가 아니라, 매 작업의 진입·영향 분석·검증·기록을 강제하는 실행 계약이어야 한다.
- 포기한 것: dependency, public contract, schema 같은 위험 항목만 나열하고 나머지는 에이전트 재량에 맡기는 방식.
- 재검토 트리거: 작업 계약을 YAML/schema로 기계 검증하거나, PR 생성 전에 task manifest artifact를 요구하게 될 때.
- 검증 방법: `node scripts/harness/check-docs.mjs`가 AGENTS intake protocol과 PR template intake 섹션의 존재를 검사한다.
- 영향받는 adapter: AGENTS 진입점, 문서 하네스, PR 템플릿, Codex Desktop 작업 루프.

## H-014 — 미사용 harness artifact 디렉터리를 두지 않음

- 날짜: 2026-06-24
- 상태: 채택
- 맥락: 초기 하네스 설계에서 `harness/templates`와 `harness/evals`를 기계용 artifact 자리로 만들었지만, 실제 작업 루프는 active plan, PR 템플릿, `scripts/harness/check-docs.mjs`, CI가 담당하고 있었다.
- 결정: 실제 CI나 자동화가 소비하지 않는 `harness/` artifact 디렉터리는 제거한다. task/result/eval artifact가 필요해지면 consumer, schema, 검증 명령을 함께 추가한다.
- 이유: 쓰이지 않는 미래 구조는 에이전트가 현재 정본과 실제 Gate를 오해하게 만들고 토큰과 주의력을 낭비한다.
- 포기한 것: 실행기가 사용하지 않는 YAML 템플릿과 eval placeholder를 미리 보존하는 방식.
- 재검토 트리거: PR 생성 전 task manifest, 자동 replay, 회귀 eval fixture, machine-readable result artifact가 CI나 Codex 자동화에서 필요해질 때.
- 검증 방법: `node scripts/harness/check-docs.mjs`가 미사용 `harness/templates`와 `harness/evals`의 재도입을 실패로 처리한다.
- 영향받는 adapter: 문서 하네스, PR 템플릿, Codex Desktop 작업 루프.

## H-015 — 시작 전 후보 계획은 pending으로 분리

- 날짜: 2026-06-25
- 상태: 채택
- 맥락: Phase 3 PR이 최종 통합되기 전에 Phase 4 계획이 `plans/active`와 roadmap의 현재 Phase로 올라가면서, 에이전트가 다음 Phase를 현재 작업으로 오해했다.
- 선택지: 세부 상태 머신 도입, PR 상태 artifact 도입, `pending` 계획 폴더 추가.
- 결정: 시작 전 후보로 계획만 잡아둘 작업은 `docs/plan/pending`에 둔다. `active`는 현재 실제로 실행할 하나의 작업만 의미한다.
- 이유: 지금 규모에서는 `pending`이 로컬 완료와 최종 통합 상태를 충분히 분리하면서도 상태 모델을 과하게 복잡하게 만들지 않는다.
- 포기한 것: `implemented`, `verified`, `pr-ready`, `merged` 같은 세분화된 plan 상태 머신을 즉시 도입하는 것.
- 재검토 트리거: 여러 PR과 장기 worktree가 동시에 열려 pending만으로 선행 조건과 통합 상태를 표현하기 어려워질 때.
- 검증 방법: `node scripts/harness/check-docs.mjs`가 active, pending, completed 디렉터리와 frontmatter 상태를 검사한다.
- 영향받는 adapter: 문서 하네스, roadmap orientation, Codex Desktop 작업 루프.

## H-016 — 커밋 전 safety check와 사용자 승인

- 날짜: 2026-06-25
- 상태: 채택
- 맥락: 컨텍스트별 커밋 자동화가 빨라지면서 사용자가 커밋 전 최종 검토권을 잃는 피로와 불안을 느꼈다.
- 선택지: 자동 커밋 유지, 모든 커밋마다 사전 승인 요구, 커밋 묶음 계획 단위 safety check 요구.
- 결정: 에이전트는 커밋 실행 전에 staged diff, 커밋 메시지, 실행한 검증, 제외한 변경, 남은 위험을 요약하고 사용자 승인을 받은 뒤에만 `git commit`을 실행한다. 여러 커밋으로 나누는 작업은 커밋 묶음 계획을 한 번 승인받으면 승인한 계획 안에서 커밋마다 다시 묻지 않는다.
- 이유: 작업 중 질문 수는 늘리지 않으면서, Git history가 확정되는 순간에는 사용자의 명시적 승인 경계를 둔다.
- 포기한 것: 스테이징이 끝나면 에이전트가 곧바로 커밋하는 완전 자동화.
- 재검토 트리거: 사용자가 특정 작업 범위에서 자동 커밋을 다시 명시 승인하거나, task manifest/PR 자동화가 커밋 계획 승인 상태를 기계적으로 기록하게 될 때.
- 검증 방법: Git 규칙, 작업 수행 규약, contextual-commits skill이 pre-commit safety check와 승인 대기를 요구한다.
- 영향받는 adapter: Codex Desktop Git 작업, contextual-commits skill, PR 준비 흐름.

## H-017 — 코드 포함 작업 단위 pre-commit-review 기록

- 날짜: 2026-06-25
- 상태: 채택
- 맥락: 코드 변경 후 에이전트가 내부적으로만 점검하고 결과 보고에는 리뷰 관점을 드러내지 않아, 사용자가 리뷰 누락으로 인식하고 직접 확인 부담을 떠안았다.
- 선택지: 리뷰를 대화 관례로만 둠, 모든 작업에 긴 리뷰 보고를 요구, 코드가 포함된 작업 단위에 짧은 pre-commit-review 기록을 요구.
- 결정: 코드가 포함된 작업 단위가 완료되면 완료 보고나 pre-commit safety check 전에 목표 달성, 경계·유연성, 선언성·가독성, 테스트·검증, 운영 위험·문서 정합성 관점의 pre-commit-review를 기록한다. 이 리뷰는 사용자가 아니라 에이전트가 수행한다.
- 이유: 사용자가 매번 같은 리뷰 기준을 다시 지시하지 않아도 되고, 결정적 Gate가 잡지 못하는 의미상 누락을 짧게 드러낼 수 있다.
- 포기한 것: 모든 문서-only 변경에도 같은 pre-commit-review를 강제하는 방식.
- 재검토 트리거: pre-commit-review가 반복적으로 형식적 문구만 남기거나, 실제 결함 발견률보다 사용자 피로가 더 커질 때.
- 검증 방법: 작업 수행 규약, 리뷰 기준, `check-docs`가 코드 포함 작업 단위 pre-commit-review 기록 요구를 보존한다.
- 영향받는 adapter: Codex Desktop 작업 보고, pre-commit safety check, PR 준비 흐름.

## H-018 — 저장소 브랜치 네이밍 우선

- 날짜: 2026-06-25
- 상태: 채택
- 맥락: Codex Desktop의 기본 branch prefix가 저장소의 작업 수행 규약보다 먼저 적용되어, `codex/` 접두어가 붙은 브랜치가 생성됐다.
- 선택지: 플랫폼 기본 prefix 수용, 브랜치 생성 때마다 사용자 확인, project-context adapter에 저장소 규칙 우선순위 고정.
- 결정: 브랜치를 만들거나 이름을 바꿀 때는 저장소 작업 수행 규약의 짧은 kebab-case slug 규칙을 플랫폼 기본값보다 우선한다. 도구나 작업자 접두어는 붙이지 않는다.
- 이유: 브랜치명은 PR과 히스토리의 협업 표면이므로 도구별 기본값보다 저장소 규칙이 우선해야 한다.
- 포기한 것: Codex Desktop 기본 branch prefix를 그대로 사용하는 편의.
- 재검토 트리거: 저장소가 도구별 branch namespace를 공식 정책으로 채택할 때.
- 검증 방법: `project-context` skill이 브랜치 생성 시 저장소 규칙 우선을 명시하고, `check-docs`가 해당 adapter 문구를 검사한다.
- 영향받는 adapter: Codex Desktop Git 작업, project-context skill, 문서 하네스.

## H-019 — active plan 진행 로그는 열린 항목을 하나로 제한

- 날짜: 2026-06-26
- 상태: 채택
- 맥락: 완료된 소작업 로그가 `상태: 진행 중`으로 누적되어, active plan 자체가 진행 중인 것과 이미 끝난 세부 작업이 열린 상태로 남은 것을 구분하기 어려웠다.
- 선택지: 대화 관례로만 처리, 모든 로그 상태를 수동 리뷰, `check-docs`에서 열린 진행 로그 누적을 검사.
- 결정: active plan은 전체 작업이 끝날 때까지 `status: active`일 수 있지만, 진행 로그의 `상태: 진행 중` 항목은 현재 열린 작업 하나를 넘기지 않는다.
- 이유: 사용자가 계획 문서의 현재 상태를 다시 해석하지 않아도 되고, 완료된 소작업 기록이 열린 상태로 쌓이는 실수를 deterministic gate가 잡을 수 있다.
- 포기한 것: 실행 계획에 세분화된 상태 머신을 추가하는 방식.
- 재검토 트리거: 여러 병렬 하위 작업을 하나의 active plan에서 동시에 열어 두는 운영이 필요해질 때.
- 검증 방법: `check-docs`의 plan lifecycle 검사와 harness unit test가 active plan의 열린 `진행 중` 로그가 둘 이상이면 실패한다.
- 영향받는 adapter: 실행 계획 기록, 문서 하네스, Codex Desktop 작업 루프.

## H-020 — pending은 작업 단위 캡슐, roadmap은 계획 정본과 단일 next-up 포인터

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: Market strip, Zod hardening, local compose, 수급 손바뀜 후보가 동시에 `대기 계획`에 나열되면서 에이전트가 여러 pending 문서를 하나의 진행 흐름처럼 다루는 피로가 생겼다. 반대로 모든 후보를 `backlog.md` 하나로 합치면 작업별 배경과 acceptance가 섞여 인간과 AI 모두 필요한 컨텍스트만 읽기 어려워진다.
- 선택지: pending을 하나만 허용, backlog로 모든 후보를 합침, pending은 여러 작업 단위 문서로 유지하되 roadmap은 계획 정본과 next-up 하나만 가리킴.
- 결정: `roadmap.md`를 현재 상태, 넓은 방향, next-up의 계획 정본으로 둔다. `pending/`은 시작 전 작업 단위 후보를 담는 독립 문서 보관소로 유지한다. `roadmap.md`의 `대기 계획`은 전체 pending 목록이 아니라 다음에 뽑을 후보 하나만 연결한다. 별도 `backlog.md`는 두지 않는다.
- 이유: 작업 하나를 읽으면 배경, 목표, 범위, 완료 조건을 충분히 이해할 수 있고, 현재 진행 판단은 roadmap의 단일 포인터로 단순하게 유지된다.
- 포기한 것: pending 전체를 roadmap 현재 상태에 나열하는 방식, 모든 후보를 한 backlog 문서에 합치는 방식, roadmap과 별도 backlog가 계획 정본을 나눠 갖는 방식.
- 재검토 트리거: 여러 pending 후보를 실제로 병렬 진행해야 하는 운영 요구가 생기거나, pending 문서 수가 많아져 별도 index 또는 태그가 필요할 때.
- 검증 방법: `check-docs`가 roadmap의 `대기 계획`에 pending 링크가 둘 이상 있으면 실패한다.
- 영향받는 adapter: 실행 계획 lifecycle, roadmap orientation, 문서 하네스, Codex Desktop 작업 루프.

## H-021 — contextual commits는 Git 규칙의 한국어 제목을 따른다

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: `docs/development/git.md`에는 이미 `type: 한국어 요약` 형식이 있었지만, contextual commit 실행 중 에이전트가 Git 규칙을 확인하지 않고 영어 제목 커밋 4개를 만들었다.
- 선택지: 매번 사용자가 커밋 언어를 재지시, Git 규칙만 유지, contextual-commits skill과 문서 하네스에 언어 규칙 연결.
- 결정: contextual-commits skill은 커밋 메시지를 제안하기 전에 `docs/development/git.md`를 읽고, Conventional Commit 타입 prefix는 유지하되 제목 요약은 한국어로 작성한다.
- 이유: 커밋 실행 루프에서 실제로 읽는 adapter가 언어 규칙을 직접 참조해야 같은 누락이 반복되지 않는다.
- 포기한 것: 영어 제목을 만든 뒤 사용자가 수정 요청하면 rewrite하는 방식.
- 재검토 트리거: 저장소 커밋 언어 정책을 영어 또는 다국어로 바꾸기로 결정할 때.
- 검증 방법: `check-docs`가 Git 규칙과 contextual-commits skill 모두에 `type: 한국어 요약` 규칙이 보존되는지 검사한다.
- 영향받는 adapter: contextual-commits skill, Git 커밋 규칙, 문서 하네스.

## H-022 — 새 PR 생성 시 project-learning-notes 실행

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: 사용자가 AI가 만든 구현과 diff를 나중에 학습 자료로 회수하고 싶어 하지만, 기존 PR 준비 흐름에는 개인 학습 노트 작성 단계가 없어 매번 별도로 기억해야 했다.
- 선택지: 사용자가 매번 학습 노트를 요청, PR 템플릿에 체크박스 추가, 새 PR 생성 흐름에서 `project-learning-notes` skill을 실행하고 작업 보고에 결과를 남김.
- 결정: 에이전트가 새 PR을 만들 때는 PR 생성 직전 또는 PR 보고 전 `project-learning-notes` skill을 실행해 `$VAULT` 개인 학습 노트를 만들고, 작업 보고에 note 경로 또는 미실행 이유를 기록한다.
- 이유: PR은 작업 단위의 diff, 검증, 남은 위험이 모이는 경계이므로 학습 노트 생성에 필요한 맥락이 가장 선명하다. 사용자는 스킬 이름을 다시 말하지 않아도 작업 회고 자료를 얻는다.
- 포기한 것: repository docs에 학습용 해설을 누적하거나, 개인 vault note를 프로젝트 roadmap, 결정 기록, 실행 계획의 정본처럼 다루는 방식.
- 재검토 트리거: 학습 노트 작성이 PR 생성 속도를 의미 있게 늦추거나, note 내용이 repo 정본과 충돌하는 중복 기록으로 반복될 때.
- 검증 방법: `check-docs`가 playbook, `project-learning-notes` skill, 하네스 결정 기록의 연결을 검사한다.
- 영향받는 adapter: Codex Desktop PR 준비 흐름, GitHub PR 생성 흐름, project-learning-notes skill, 문서 하네스.

## H-023 — Small direct-to-main push와 lint gate

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: 아주 작은 문서·하네스 보정까지 별도 브랜치와 PR을 기본으로 강제하면 실제 변경보다 절차 비용이 커진다. 반대로 direct-to-main을 허용하면서 lint를 생략하면 가벼운 작업일수록 검증 누락이 반복될 수 있다.
- 선택지: 모든 작업을 브랜치와 PR로 유지, Small direct push를 허용하되 검증은 대화 관례로 둠, Small direct push를 허용하되 push 전 `pnpm lint`와 변경 범위 gate를 필수화함.
- 결정: Small 문서·하네스 수정처럼 한 영역에 닫히고 충돌 위험이 낮은 순차 작업은 사용자가 push까지 명시한 경우 별도 브랜치 없이 현재 checkout에서 커밋하고 push할 수 있다. 직접 push 전에는 `pnpm lint`와 변경 범위에 맞는 deterministic gate를 통과해야 한다.
- 이유: 작은 작업의 흐름은 가볍게 유지하되, 원격 상태를 바꾸는 순간에는 최소 품질 gate를 항상 둔다.
- 포기한 것: direct-to-main을 모든 변경에 열어두는 방식, lint 없이 문서 변경만 push하는 방식.
- 재검토 트리거: 직접 push가 충돌, 검증 누락, 되돌리기 비용을 반복적으로 만들 때.
- 검증 방법: `check-docs`가 playbook, Git 규칙, 하네스 결정 기록의 Small direct push와 `pnpm lint` 요구를 검사한다.
- 영향받는 adapter: Codex Desktop Git 작업, GitHub push 흐름, 문서 하네스.

## H-024 — 구현·운영 변경 PR 완료는 completed 계획 기록을 동반한다

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: SEC scheduler PR에서 코드와 운영 설정 변경은 완료됐지만, 현재 작업을 완료 상태로 설명하는 `docs/plan/completed` 기록 없이 후속 `pending` 문서만 추가됐다. `active`는 진행 중 기록이고, `pending`은 시작 전 후보라 PR 완료 시점의 목표, 범위, acceptance, 검증 증거를 대신할 수 없다.
- 선택지: 대화 관례로만 주의, PR 템플릿에만 확인 항목 유지, `check-docs`가 branch diff 기준으로 구현·운영 변경과 completed 계획 기록 동반 여부를 검사.
- 결정: branch diff가 `apps/`, `packages/`, `scripts/`, workflow, compose, env 예시, package 설정 같은 구현·운영 파일을 바꾸면 `docs/plan/completed/` 변경이 함께 있어야 하고 최종 tree에는 해당 active plan이 남아 있지 않아야 PR 완료 게이트를 통과한다. docs-first commit으로 생성된 active plan을 completed로 이동하며 생기는 active 삭제는 허용한다. `docs/plan/active/` 또는 `docs/plan/pending/` 변경만으로는 완료 기록을 충족하지 않는다.
- 이유: Medium 이상의 구현 PR에서 작업 문서 누락은 나중에 무엇이 왜 완료됐는지 복원하기 어렵게 만들고, 사용자가 매번 “현재 PR 문서는 어디 있나”를 직접 확인하게 만든다.
- 포기한 것: 모든 문서-only 변경에도 completed 기록을 강제하는 방식, active 계획이나 PR 본문만 완료 기록으로 인정하는 방식.
- 재검토 트리거: Small 구현 변경에서 plan 기록 비용이 반복적으로 과해지거나, PR metadata를 기계적으로 읽어 같은 보장을 더 정확히 할 수 있을 때.
- 검증 방법: `check-docs`가 branch diff의 구현·운영 변경에 대해 completed 계획 기록 동반과 최종 tree의 active 계획 부재를 검사하고, harness unit test가 active-only, active+completed-final-active-present, pending-only는 불충분하며 active-to-completed 이동은 허용됨을 검증한다.
- 영향받는 adapter: 실행 계획 lifecycle, PR 준비 흐름, 문서 하네스, Codex Desktop 작업 루프.

## H-025 — 새 브랜치 구현은 계획 검토와 문서 커밋 뒤 시작한다

- 날짜: 2026-07-10
- 상태: 채택
- 맥락: dev/prod stack 분리 작업에서 새 브랜치와 active plan을 만든 직후 구현으로 바로 넘어갈 수 있었고, 사용자가 계획 문서 완성·검토·문서 커밋 경계를 다시 지시해야 했다.
- 선택지: 대화 관례로 유지, 모든 작업마다 별도 승인 질문 추가, Medium·Large 새 브랜치 구현에 한해 plan review와 docs-first commit을 통합 경계로 둠.
- 결정: 새 브랜치에서 Medium·Large 구현을 시작할 때 에이전트는 먼저 active plan과 roadmap 포인터를 완성하고 사용자 검토를 받는다. 사용자가 허락하면 계획·roadmap·필요한 하네스 문서를 문서 커밋으로 먼저 고정한 뒤 코드·설정 구현을 시작한다.
- 이유: 구현 전에 목표와 비범위를 고정하면 사용자가 “작업이 어떤 방향으로 굳어지는지”를 먼저 검토할 수 있고, 이후 구현 diff가 계획 변경과 섞이지 않는다.
- 포기한 것: active plan을 작성하자마자 같은 턴에서 구현을 시작하는 속도, 구현 커밋과 계획 커밋을 한 커밋으로 묶는 편의.
- 재검토 트리거: task manifest나 PR 자동화가 계획 승인 상태와 docs-first commit을 기계적으로 기록하고, 대화 기반 승인 경계를 대체할 때.
- 검증 방법: 작업 수행 규약과 AGENTS 진입점이 새 브랜치 Medium·Large 구현의 plan review와 docs-first commit 경계를 명시하고, `node scripts/harness/check-docs.mjs`로 문서 정합성을 확인한다.
- 영향받는 adapter: Codex Desktop 작업 루프, 실행 계획 lifecycle, contextual commit 흐름, 문서 하네스.

## H-026 — 외부 데이터 provider 구현 전 source gate를 먼저 통과한다

- 날짜: 2026-07-12
- 상태: 채택
- 맥락: 호르무즈 AIS 대체 source 검토 중 AISHub가 contributor 조건에서 탈락해야 했는데, endpoint 형태를 먼저 보고 provider 구현 방향으로 들어가는 절차 누락이 있었다. 사용자가 다시 자격 조건 확인을 지적해야 했고, 불필요한 구현 diff와 검증 피로가 생겼다.
- 선택지: 대화 관례로만 주의, provider마다 별도 승인 질문 추가, 작업 수행 규약의 외부 데이터 원칙을 source gate로 구체화.
- 결정: 외부 데이터 provider는 adapter 구현 전에 최소 source gate를 통과해야 한다. 최소 gate는 계정·가입·라이선스 자격 조건, API 호출 성공, 제품 대상 범위의 실제 데이터 존재 여부다. 하나라도 실패하면 구현하지 않고 후보 제외로 기록한다.
- 이유: 외부 데이터 제품은 코드 작성보다 이용 조건과 coverage가 먼저 실패하는 경우가 많다. gate를 먼저 두면 사용자가 같은 지적을 반복하지 않아도 되고, 실패한 source가 제품 UI에 실데이터처럼 섞이는 위험을 줄일 수 있다.
- 포기한 것: endpoint 문서만 보고 일단 adapter를 만든 뒤 나중에 source 조건을 확인하는 속도.
- 재검토 트리거: source spike용 disposable script조차 gate 문서화 때문에 과하게 느려지거나, 공식 sandbox/test dataset이 있어 구현 전 coverage 확인이 불가능한 provider를 반복적으로 다뤄야 할 때.
- 검증 방법: 작업 수행 규약의 외부 데이터 원칙에 source gate 문구를 보존하고, source 실패는 active/completed plan 또는 관련 decision에 기록한다.
- 영향받는 adapter: 작업 Intake, source spike, provider adapter 구현, PR 준비 흐름.

## 새 결정 템플릿

```md
## H-NNN — 제목

- 날짜:
- 상태: 제안 / 채택 / 보류 / 제외 / 대체됨
- 맥락:
- 선택지:
- 결정:
- 이유:
- 포기한 것:
- 재검토 트리거:
- 검증 방법:
- 영향받는 adapter:
```
