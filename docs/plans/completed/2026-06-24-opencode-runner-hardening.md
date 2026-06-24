---
id: opencode-runner-hardening
phase: 1
status: completed
completed: 2026-06-24
---

# OpenCode runner 하드닝

## 작업 계약

- 작업 ID: `opencode-runner-hardening`
- 현재 Phase: Phase 1 누락 보완, Phase 2 착수 전
- 목표: OpenCode를 실제 프로젝트 runner로 구성하고 `project-context`의 SSoT 중복을 제거한다.
- 관련 컨텍스트: `@harness`, `@playbook`, 하네스 결정 H-004·H-007
- 허용 변경 범위: OpenCode 설정·skill·agent·command, 하네스 검사, package 설정, 관련 계획·roadmap
- 변경 금지 범위: Phase 2 DB 및 제품 구현
- 완료 조건: 고정 버전 설치, 설정 해석, skill 발견, 로컬 모델 연결, SSoT 검사와 전체 Gate 통과
- 실행할 검증: `pnpm install --frozen-lockfile`, `pnpm exec opencode debug config`, `pnpm exec opencode debug skill`, headless local model smoke, `pnpm harness:verify`, `pnpm harness:review`
- 결정 변경: `harness-decisions`

## 누락 원인 분석

1. Phase 1 계획의 허용 범위가 `advisory-review` adapter에만 한정됐고 OpenCode 설치·설정·권한은 Acceptance에 없었다.
2. `pnpm harness:review`가 Ollama를 직접 호출해 성공하자 이를 OpenCode runner 동작으로 잘못 대리 판정했다.
3. 문서 검사는 `.opencode/skills/project-context/SKILL.md`의 존재와 경로 문자열만 확인해 OpenCode 자체의 설정 해석·skill 발견을 검증하지 않았다.
4. H-004의 “채택” 상태와 실제 구현을 연결하는 실행 증거가 완료 조건에 없었다.
5. `docs/README.md`와 skill에 라우팅 표를 이중 기록하도록 규칙을 만들어 SSoT 원칙과 유지보수 비용을 동시에 악화시켰다.

## 수정 내용

- `opencode-ai`를 workspace 개발 의존성으로 고정하고 허용된 postinstall을 명시했다.
- `opencode.json`에 Ollama provider, 공유 비활성화, 외부 경로 차단, push·파괴 명령 차단과 검증 명령 허용 정책을 구성했다.
- `/task`, `/verify`, `/review` 명령과 읽기 전용 `advisory-reviewer` agent를 추가했다.
- `project-context`가 역할 경로를 복제하지 않고 `docs/README.md`의 라우팅 표를 읽도록 축소했다.
- 문서 Gate가 skill 안의 개별 역할 경로 중복을 실패 처리하도록 변경했다.
- `opencode:check`가 adapter 존재, 보안 정책, 실제 config 해석과 skill 발견을 검사하도록 추가했다.

## 검증 결과

- `pnpm install --frozen-lockfile`: 통과, OpenCode postinstall 실행
- `pnpm exec opencode --version`: `1.17.9`
- `pnpm exec opencode debug config`: project config, agent와 command 로드 확인
- `pnpm exec opencode debug skill`: `project-context`, `advisory-review` 발견 확인
- `pnpm exec opencode models ollama`: `ollama/qwen3.6:27b` 발견 확인
- headless smoke: OpenCode가 로컬 Qwen로 `project-context`를 로드하고 `docs/README.md`를 정본으로 선택
- `pnpm opencode:check`: 통과
- `node scripts/harness/check-docs.mjs`: 통과
- `pnpm harness:verify`: 문서, OpenCode, lint, typecheck, test 2건, Next.js build 통과
- `pnpm harness:review`: Low 지적 2건 분류. 모델 설치 사전검사는 반영했고 `.mjs` Node 테스트의 TypeScript include 지적은 타입검사 대상이 아니므로 기각

## 결과

OpenCode는 더 이상 문서상의 계획이나 skill 파일만 있는 상태가 아니다. 프로젝트에 고정된 실행기, 최소 권한, 반복 명령, 로컬 advisory agent와 자동 검증 Gate를 갖춘 H1 runner로 동작한다.
