# 하네스 결정 기록

이 문서는 에이전트 작업 시스템의 도구 선택, 모델 역할, 컨텍스트와 검증 정책을 기록한다. 제품 런타임 기술 결정은 [@decisions](decisions.md)에 둔다.

## 결정 요약

| ID | 결정 | 상태 | 재검토 트리거 |
|---|---|---|---|
| H-001 | 하네스 정본은 저장소에 둔다 | 채택 | 재검토하지 않음 |
| H-002 | Codex GPT-5.5를 설계·최종 리뷰에 사용 | 채택 | 품질·비용 실측이 다른 모델에 열세 |
| H-003 | Antigravity를 주 구현 실행기로 사용 | 채택 | 자동화·모델 제어·안정성 병목 |
| H-004 | OpenCode를 programmable runner로 사용 | 채택 | local review 운영 비용이나 신뢰성이 효용보다 클 때 |
| H-005 | Qwen 3.6 27B는 advisory only | 채택 | 저장소 eval에서 편집 신뢰성 입증 |
| H-006 | deterministic Gate가 모델 리뷰보다 우선 | 채택 | 재검토하지 않음 |
| H-007 | 컨텍스트는 역할별로 선택 로드 | 채택 | 문서 규모가 별도 검색 index를 요구 |
| H-008 | Medium·Large/병렬 작업은 worktree, 구현 통합은 PR 사용 | 채택 | 격리·리뷰 비용이 효용보다 반복적으로 클 때 |
| H-009 | Hermes·OpenHands·LangGraph 도입 보류 | 보류 | 현재 도구로 해결 못 하는 운영 요구 발생 |
| H-010 | ChatGPT Pro는 사용량 병목 후 결정 | 보류 | 반복적인 한도 소진과 추가 credit 발생 |

## H-001 — 저장소 기반 portable harness

- 결정: `AGENTS.md`, `docs`, `harness`, 검증 스크립트와 eval을 정본으로 둔다.
- 이유: 모델·IDE·요금제 변경과 무관하게 작업 기준을 유지한다.
- 포기: 특정 도구의 개인 메모리만으로 더 빠르게 시작하는 편의.
- 원칙: 플랫폼 설정은 정본을 참조하는 얇은 adapter다.

## H-002 — Codex는 설계자와 리뷰어

- 결정: 제품·디자인·아키텍처 설계, task contract, 최종 리뷰를 Codex GPT-5.5가 담당한다.
- 이유: 현재 대부분의 설계가 이미 이 대화 흐름에서 이루어지고 있으며 깊은 문맥 판단에 강한 모델을 집중 사용한다.
- 제한: 독립 검증이 중요한 작업에서는 같은 세션이 설계·구현·승인을 모두 맡지 않는다.
- 비용: 현재 요금제로 사용량을 측정하고 Pro는 반복 병목 후 판단한다.

## H-003 — Antigravity는 주 구현 실행기

- 결정: 코드 작성, 테스트, migration, 브라우저 확인은 Antigravity가 담당한다.
- 이유: IDE·터미널·브라우저와 worktree 기반 구현 흐름이 주 실행 작업에 적합하다.
- 제한: task contract 밖 설계 변경을 독자적으로 승인하지 않는다.
- 안전: 저장소 밖 접근과 파괴적 명령은 막고 push·배포는 승인 대상으로 둔다.

## H-004 — OpenCode는 runner

- 결정: OpenCode를 두 번째 구현자가 아니라 하네스 command, 로컬 모델, batch, 향후 GitHub 자동화 실행기로 사용한다.
- 이유: `AGENTS.md`, on-demand skills, 세밀한 권한, Ollama, headless run, TypeScript SDK가 저장소 하네스와 잘 맞는다.
- 초기 범위: 문서 검사, 실패 요약, local review, task artifact 처리.
- 현재 구현: workspace에 OpenCode 버전을 고정하고 `opencode.json`에 최소 권한과 Ollama provider를 설정했다. `/task`, `/verify`, `/review`, 읽기 전용 `advisory-reviewer` agent가 저장소 명령과 로컬 Qwen를 연결하며 `pnpm opencode:check`가 실제 설정 해석과 skill 발견을 검사한다. advisory review는 로컬 실행과 별개로 self-hosted GitHub Actions 러너에서 PR 코멘트로 비동기 게시된다.
- 재검토: Antigravity보다 구현 자동화 성능이 명확히 우수하면 주 실행기 역할을 비교한다.

## H-005 — Qwen는 advisory only

- 결정: Ollama의 Qwen 3.6 27B는 읽기 전용 보조 분석에 사용한다.
- 이유: 이미 보유한 M4 Max 64GB 서버를 반복 작업에 활용해 cloud token을 절약한다.
- 허용: diff·로그 요약, 누락 후보, 문서 분류, PR 초안.
- 금지: 완료 승인, 보안 통과, migration 안전성, 아키텍처 변경, 무검증 편집.
- 승격 조건: 저장소 전용 eval에서 충분한 tool-use, scope 준수, 수정 정확도를 입증한다.

## H-006 — 결정적 검증 우선

- 결정: 링크, lint, typecheck, test, build, migration과 smoke 결과가 모델 의견보다 우선한다.
- 이유: 모델 리뷰는 비결정적이며 완료 증거를 대신할 수 없다.
- 원칙: LLM이 필요 없는 검사는 LLM을 호출하지 않는다.

## H-007 — 선택적 컨텍스트

- 결정: `AGENTS.md`만 항상 읽고 문서 지도와 project skill을 통해 역할 문서와 heading을 요청에 따라 로드한다.
- 이유: 전체 문서 주입은 비용뿐 아니라 주의 분산과 충돌 가능성을 높인다.
- 도구: skill progressive disclosure, `rg`, heading range. 역할 라우팅은 `docs/README.md`만 정본으로 두고 `project-context`는 그 표를 읽는 adapter로 유지한다.
- 캐시: prompt cache와 대화 압축은 보조 수단이며 불필요한 컨텍스트를 정당화하지 않는다.

## H-008 — 격리와 최소 권한

- 결정: Medium·Large 구현과 병렬 에이전트 작업은 task별 worktree에서 실행하고 PR을 리뷰·CI·검증 evidence의 통합 경계로 사용한다.
- 예외: Small 문서 수정처럼 충돌과 격리 위험이 낮은 순차 작업은 현재 checkout에서 수행할 수 있다.
- 기준: 필요한 파일·명령만 허용하고 외부 경로, 파괴적 명령, production 변경은 막는다. push, PR 생성·merge와 원격 정리는 명시적 승인 대상으로 둔다.
- 종료: PR merge 후 task worktree와 branch를 제거한다.
- 이유: 병렬 작업 충돌과 범위 이탈을 줄이고, worktree의 격리 결과를 PR의 diff·Gate·리뷰 기록으로 연결한다.

## H-009 — 추가 framework 보류

- Hermes: 개인 메모리·cron·메시징 요구가 생길 때 검토한다.
- OpenHands: GitHub Issue → 격리 구현 → PR의 대규모 자동화가 필요할 때 검토한다.
- LangGraph: 장기 실행 상태 머신, 중단·재개, human approval graph가 필요할 때 검토한다.
- 현재 판단: Codex, Antigravity, OpenCode의 역할과 중복되므로 추가하지 않는다.

## H-010 — ChatGPT Pro는 실측 후

- 결정: 선제 업그레이드하지 않는다.
- 측정: 사용량 한도 도달 빈도, 추가 credit, 중단 시간, 병렬 Codex 작업 수.
- 전환 후보: Plus 또는 현재 요금제 한도를 반복 소진하고 추가 credit이 지속 발생할 때.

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
