# 작업 수행 규약

이 문서는 **작업 선택, 범위 통제, 검증, 완료 판정, 결과 보고 방식**의 정본입니다. 제품 일정이나 작업 로그를 저장하지 않습니다.

## 작업 원칙

1. 한 세션에서는 검증 가능한 작업 묶음 하나를 완료합니다.
2. 작업 전에 Intake → Route → Impact → Plan → Execute → Verify → Record → PR 순서를 적용합니다.
3. 작업 전에 목표, 허용 변경 범위, 완료 조건, 검증을 선언합니다.
4. 관련 없는 리팩터링과 의존성 추가를 섞지 않습니다.
5. 외부 데이터는 source gate를 통과한 뒤 연결합니다. 최소 gate는 계정·가입·라이선스 자격 조건, API 호출 성공, 제품 대상 범위의 실제 데이터 존재 여부이며, 하나라도 통과하지 못하면 provider 구현 전에 후보 제외로 기록합니다.
6. 제품 방향 변경은 제품 결정 기록, 개발 구조 변경은 개발 결정 기록, 에이전트 작업 시스템 변경은 에이전트 결정 기록에 먼저 남깁니다.
7. 실제 명령 출력이나 수동 확인 없이 완료를 주장하지 않습니다.
8. 복잡한 작업은 실행 계획을 만들고 진행·결정·검증을 같은 파일에 기록합니다.
9. dependency, 테스트 러너, package script, public contract 이름을 바꾸면 시스템 기준, 코드 기준, Git 규칙, 테스트 기준, 관련 결정 기록 중 어느 정본이 함께 바뀌어야 하는지 확인합니다.

## 작업 Intake

| 단계 | 수행 |
|---|---|
| Intake | 요청을 작업 종류와 크기로 분류한다. |
| Route | 문서 지도와 project-context skill로 필요한 정본 문서만 고른다. |
| Impact | 코드, 설정, 문서, 실행 계획, 결정 기록, CI, 보안·데이터 경계 영향을 확인한다. 새 패키지, route feature, component 경계를 만들거나 이름을 바꾸면 원천 데이터 형식이나 구현 태그가 아니라 제품·도메인 책임을 설명하는지 확인한다. 자세한 기준은 시스템 기준과 코드 배치 기준을 따른다. |
| Plan | Medium·Large 또는 기술 스택·package·public contract·schema·하네스 변경이면 active plan을 만들거나 갱신한다. 시작 전 작업 단위 후보는 pending plan으로 두고, pending 승격은 격리와 통합 규칙을 따른다. 넓은 아이디어는 roadmap Later에 짧게 남기고, 목표·범위·완료 조건을 갖추면 pending 독립 문서로 쪼갠다. 패키지 경계를 새로 정했다면 이유를 한 줄 남긴다. |
| Execute | 허용 범위 안에서 수정하고, 코드와 역할 문서를 함께 동기화한다. |
| Verify | 변경 종류에 맞는 deterministic gate를 실행한다. |
| Record | 실행 계획, 역할 문서, 결정 기록, PR 본문에 실제 결과와 생략 이유를 남긴다. 완료한 실행 계획 로그는 `완료`로 닫고, `진행 중`은 현재 열린 작업 하나에만 사용한다. 코드가 포함된 작업 단위는 리뷰 기준으로 pre-commit-review를 기록하고, 커밋 gate는 Git 규칙을 따른다. |
| PR / Push | Medium·Large는 새 PR을 만들 때 `project-learning-notes` skill을 실행해 이번 작업 단위의 개인 학습 노트를 회수한 뒤 PR 템플릿을 채우고 merge-ready에서 멈춘다. Small direct-to-main 작업은 push 전 `pnpm lint`를 포함한 변경 범위 검증을 통과한 뒤 push한다. |

## 작업 크기 판단

| 크기 | 기준 | 기록 방식 |
|---|---|---|
| Small | 한 영역, 명확한 수정, 짧은 검증 | 대화와 Git 변경 기록. 충돌 위험이 낮고 사용자가 직접 push를 지시한 작업은 별도 브랜치 없이 현재 checkout에서 완료할 수 있다. |
| Medium | 여러 파일·계층, 하나 이상의 설계 판단 | `plans/active` 실행 계획. 시작 전 선행 조건이 남아 있으면 `plans/pending` |
| Large | 여러 Phase·도메인, migration·배포·복구 영향 | 실행 계획과 결정 기록 필수 |

## 반복 절차 라우팅

Playbook은 반복 절차의 시작 조건과 완료 기준만 소유합니다. 실제 실행 방식은 다음 adapter를 따릅니다.

| 상황 | 실행 기준 |
|---|---|
| 필요한 정본 문서 선택 | `project-context` skill |
| 여러 변경을 맥락별 커밋으로 나누기 | `contextual-commits` skill과 Git 커밋 규칙 |
| 반복된 하네스 누락의 원인 분석과 재발 방지 | `harness-feedback-loop` skill과 하네스 결정 기록 |
| 코드 포함 작업 단위의 리뷰 기록 | `pre-commit-review` skill과 pre-commit-review 기준 |
| 새 PR 생성 시 개인 학습 노트 회수 | `project-learning-notes` skill과 작업 보고 기록 |

## UI 작업 문서 Gate

UI 작업은 디자인 기준을 먼저 읽고, 변경 대상과 같은 경로 또는 가장 가까운 상위 경로의 `README.md`를 함께 읽은 뒤 시작합니다.

- 근접 README가 있으면 해당 페이지·컴포넌트의 정보 구조, 상태 표현과 acceptance의 정본으로 봅니다.
- 근접 README가 없고 화면의 지속적인 디자인 의도가 새로 생기면, 작업 범위에 README 생성 또는 갱신을 포함합니다.
- 근접 README와 디자인 기준이 충돌하면 디자인 기준의 전역 원칙을 우선하고, 페이지 세부 의도는 README에서 정리합니다.
- 단순 오타, import 정리, 테스트 수정처럼 사용자 경험을 바꾸지 않는 변경은 이 Gate를 생략할 수 있습니다.

## 격리와 통합

- 기능·수정 작업은 브랜치와 PR을 기본 통합 단위로 삼는다. 브랜치 이름은 도구나 작업자 접두어 없이 현재 작업 맥락을 잘 나타내는 짧은 kebab-case slug를 사용한다.
- 새 브랜치에서 Medium·Large 구현을 시작할 때는 먼저 active plan과 roadmap 포인터를 완성하고 사용자 검토를 받는다. 사용자가 계획을 승인하면 계획·roadmap·필요한 하네스 문서를 문서 커밋으로 먼저 고정한 뒤 코드·설정 구현을 시작한다.
- 계획 검토 전에는 구현 파일을 수정하지 않는다. 단, 사용자가 명시적으로 계획 없이 구현을 지시한 Small 작업은 예외다.
- Small 문서·하네스 수정처럼 한 영역에 닫히고 충돌 위험이 낮은 순차 작업은 사용자가 push까지 명시한 경우 별도 브랜치 없이 현재 checkout에서 커밋하고 push할 수 있다. 이 경우에도 push 전 `pnpm lint`와 변경 범위에 맞는 deterministic gate를 통과해야 한다.
- Small 작업에서 별도 브랜치를 생략해도 커밋 전 safety check와 push 승인 경계는 유지한다.
- 별도 Git worktree는 병렬 작업, 장기 작업, main checkout 유지가 필요한 작업에만 선택한다.
- Medium·Large 구현은 검증·커밋 후 Draft PR을 만들고 diff, Gate 결과와 남은 위험을 리뷰 evidence로 남긴다.
- Final Review와 CI를 통과하면 merge-ready 상태로 보고하고 멈춘다.
- 에이전트가 소유한 완료 조건과 검증이 끝났다면 실행 계획은 completed로 이동한다. 최종 merge가 사용자 소유라는 이유로 완료된 계획을 active에 남기지 않는다.
- 다음 Phase 계획을 미리 작성할 수는 있지만, 시작 전 후보라면 pending에 두고 현재 active로 취급하지 않는다.
- pending 문서는 작업 단위별 캡슐로 여러 개 존재할 수 있지만, `roadmap.md`의 `대기 계획`은 next-up pending 하나만 연결한다.
- 한 작업 단위에서는 active 하나만 진행하고 여러 pending 문서를 동시에 진행하지 않는다. 새 후속 작업이 생기면 현재 계획의 남은 위험에 남기거나 pending 독립 문서 하나로 분리하되, 같은 작업 안에서 이어서 구현하지 않는다.
- active가 없고 pending 계획만 있을 때는 pending을 자동 실행하지 않는다. 사용자에게 현재 브랜치에서 진행할지, 현재 작업을 마무리하고 PR을 올린 뒤 새 브랜치에서 진행할지, 또는 다른 작업을 시작할지 확인한 뒤 active로 승격한다.
- 커밋과 PR 메타데이터는 Git 규칙을 따른다. 커밋 전에는 pre-commit safety check와 사용자 승인을 거치며, 여러 커밋은 커밋 묶음 계획 단위로 승인받을 수 있다.
- 새 PR을 생성할 때는 PR 생성 직전 또는 PR 보고 전 `project-learning-notes` skill을 실행해 이번 작업 단위의 개인 학습 노트를 회수하고, 작업 보고에 note 경로 또는 미실행 이유를 남긴다. 학습 노트는 `$VAULT`의 개인 artifact이며 실행 계획, 결정 기록, roadmap, runbook의 정본을 대체하지 않는다.
- 최종 merge 실행은 사용자 소유다. 사용자가 특정 PR 번호와 merge 실행을 명시한 경우에만 에이전트가 merge를 수행할 수 있다.
- push, PR 생성, merge와 원격 branch 삭제는 저장소 권한 정책에 따라 각각 명시적으로 승인받는다. push 전에는 `pnpm lint` 결과를 보고한다.

worktree를 사용한 경우 정리는 사용자가 PR merge를 완료했거나 merge 실행을 명시 승인했고, worktree의 clean 상태를 확인한 뒤 다음 순서로 수행한다.

```bash
git worktree remove <worktree-path>
git branch -d <branch>
git worktree list
```

worktree를 쓰지 않은 일반 브랜치 작업은 merge 후 `git branch -d <branch>`로 정리한다. `git branch -D`나 변경이 남은 worktree의 강제 제거는 기본 절차로 사용하지 않는다. 원격 branch 삭제는 별도 승인을 받은 경우에만 수행한다.

PR 본문은 [저장소 PR 템플릿](../../.github/pull_request_template.md)의 범위, 검증 결과와 남은 위험을 채운다.

## 작업 시작 계약

```md
## 작업 계약

- 작업 ID:
- 현재 Phase:
- 통합 상태:
- 목표:
- 관련 컨텍스트:
- 허용 변경 범위:
- 변경 금지 범위:
- 완료 조건:
- 실행할 검증:
- 결정 변경: 없음 / 제품 결정 / 개발 결정 / 에이전트 결정
```

기계 실행 artifact는 실제 CI나 자동화가 소비하게 될 때 추가합니다. 현재 작업 계약의 정본은 active plan과 PR 본문입니다.

## 작업 중 규칙

- 기준과 코드가 충돌하면 추측하지 말고 실제 동작과 결정 기록을 확인합니다.
- 허용 범위를 넘어가야 하면 작업을 넓히지 말고 계획을 갱신하거나 에스컬레이션합니다.
- 실패를 숨기기 위해 테스트를 약화하거나 오류를 삼키지 않습니다.
- 생성된 코드보다 경계, 데이터 정확성, 재현 가능성을 우선합니다.
- 코드가 포함된 작업 단위가 완료되면 pre-commit-review를 기록합니다. 이 리뷰는 사용자가 아니라 에이전트가 수행합니다.
- agent review는 후보를 찾는 보조 수단이며 결정적 Gate를 대체하지 않습니다.

## 검증 선택

| 변경 종류 | 최소 검증 |
|---|---|
| 문서 | 링크, index, 역할, 계획 정합성 |
| 기술 스택·계약 변경 | 문서 검사, architecture 기술 기준선·경계 설명, conventions와 package script 정합성 |
| UI | lint, typecheck, component test, build, 접근성·반응형 확인 |
| Domain | unit test, typecheck |
| Repository | 실제 PostgreSQL integration, migration |
| Job | idempotency, 실패·재실행, backfill |
| 배포 | 전체 test, build, migration dry run, smoke, rollback 검토 |

아직 명령이 없는 단계에서는 실행하지 않은 검증을 통과로 기록하지 않습니다.

## 공통 완료 정의

- [ ] 요구사항이 코드 또는 문서에 반영됨
- [ ] 정상 경로와 관련 오류·빈·지연 상태가 동작함
- [ ] 변경에 해당하는 자동 검증이 통과함
- [ ] 코드 변경은 pre-commit-review 결과가 기록됨
- [ ] 필요한 모바일·데스크톱·접근성 수동 확인을 수행함
- [ ] 결정 변경이 관련 기록에 반영됨
- [ ] 실행 계획에 실제 명령과 결과가 기록됨
- [ ] roadmap의 active/pending 상태와 다음 작업이 실제 결과와 일치함
- [ ] Git 커밋 gate가 충족됨
- [ ] Medium·Large 구현은 PR에 범위·검증·남은 위험이 기록됨

## 작업 종료 보고

새 PR 학습 노트: 새 PR을 만든 작업에서는 생성한 note 경로 또는 미실행 이유를 기록한다.

```md
## 작업 결과

- 상태: complete / partial / blocked
- 완료한 조건:
- 변경 파일:
- 실행한 명령과 결과:
- 수동 확인:
- 남은 위험:
- 다음 작업:
- 갱신한 계획·결정·roadmap:
- 새 PR 학습 노트:
```

기계 실행 결과 artifact는 실제 CI나 자동화가 소비하게 될 때 추가합니다. 현재 종료 보고의 정본은 작업 보고, active plan, PR 본문입니다.

## 차단과 에스컬레이션

다음 경우 임의로 진행하지 않습니다.

- 제품 범위가 두 가지 이상으로 해석됨
- 데이터 이용 조건이나 규제 기준이 불명확함
- 파괴적 migration 또는 production 변경이 필요함
- 보안·개인정보 경계가 달라짐
- 선택한 기술의 도입 Gate가 충족되지 않음
- 작업 범위를 크게 넓혀야만 완료 가능함
