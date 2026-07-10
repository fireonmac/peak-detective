---
id: dev-prod-stack-isolation
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — Dev/Prod Stack Isolation

## 배경

같은 서버에서 production stack은 무중단으로 계속 실행되어야 하고, 그 와중에 개발 stack도 별도로 실행할 수 있어야 한다. 단순히 dev/prod env를 나누는 것만으로는 부족하다. dev scheduler가 상시 실행되면 SEC, OpenDART, KRX, Yahoo/Coinbase 같은 외부 source 호출량이 production과 중복되어 rate limit 리스크가 커진다.

## 작업 계약

- 작업 ID: dev-prod-stack-isolation
- 현재 Phase: Phase 5
- 통합 상태: `dev-prod-stack-isolation` 브랜치에서 Draft PR 예정
- 목표: 같은 서버에서 prod와 dev stack을 분리 실행하되, 외부 API 자동 수집자는 prod scheduler 하나로 제한한다.
- 허용 변경 범위: compose project/profile 구조, dev override, ops wrapper scripts, dev/prod env example, operations 문서, 실행 계획
- 변경 금지 범위: 실제 production 재기동, production dump 자동화, scheduler monitoring UI, pg-boss 도입, schema/migration 변경, 외부 API rate limit 시스템 추가
- 결정 변경: dev는 prod snapshot restore와 명시적 단발 job을 기본 데이터 갱신 수단으로 사용한다.

## 결과 그림

같은 물리 서버에서 두 stack을 동시에 띄울 수 있게 하되, 외부 source 자동 수집은 production scheduler만 담당한다.

```text
prod stack
- compose project: peak-detective-prod
- web: 상시 실행
- scheduler: 상시 실행
- postgres/valkey: prod 데이터와 prod volume
- 외부 API 호출: prod scheduler에서만 자동 발생

dev stack
- compose project: peak-detective-dev
- web: `next dev` 기반 실시간 갱신 개발 서버
- scheduler: 기본 비활성화
- postgres/valkey: dev 데이터와 dev volume
- 데이터 갱신: prod snapshot restore 우선
- 외부 API 호출: 명시적 수동 단발 job에서만 발생
```

## 운영 원칙

1. production stack은 개발 작업 중 `down` 또는 recreate 대상이 아니다.
2. dev와 prod는 DB, Redis, volume, host port를 공유하지 않는다.
3. dev scheduler는 기본 실행 경로에서 제외한다.
4. dev 환경에는 OpenDART, KRX, SEC 같은 외부 source credential을 기본으로 넣지 않는다.
5. dev 데이터는 prod snapshot을 dev DB로 restore해서 맞추는 흐름을 우선한다.
6. dev에서 외부 호출이 필요하면 사용자가 명시적으로 단발 job을 실행한다.

## 구현 계획

### 1. Compose 분리 가능 구조

- 고정 `container_name` 때문에 dev/prod container 이름이 충돌하지 않는지 확인하고 제거 또는 project-name 기반 이름으로 전환한다.
- host port를 env로 분리한다.
  - dev 예: web 3001, postgres 55433, valkey 56380
  - prod 예: web 3000, postgres 55432 또는 reverse proxy 뒤 internal, valkey 56379
- volume 이름은 compose project name에 의해 분리되도록 한다.
- `docker compose config` 기준으로 dev/prod가 서로 다른 이름·포트·volume으로 렌더링되는지 확인한다.

### 2. Dev Scheduler 기본 비활성화

- scheduler service를 기본 dev 실행에서 제외한다.
- prod 실행 wrapper는 scheduler profile을 포함한다.
- dev scheduler는 별도 명령 또는 profile을 명시했을 때만 실행한다.
- `pnpm ops:dev:up`은 web/postgres/valkey만 띄우는 것을 목표로 한다.

### 3. Ops Wrapper

긴 compose 명령을 직접 기억하지 않아도 되도록 repository script로 감싼다.

예상 명령:

```text
pnpm ops:dev:config
pnpm ops:dev:up
pnpm ops:dev:down
pnpm ops:dev:job market-strip

pnpm ops:prod:config
pnpm ops:prod:up
pnpm ops:prod:ps
pnpm ops:prod:logs
```

wrapper는 내부에서 project name and env file을 고정한다.

```text
dev  -> --project-name peak-detective-dev  --env-file .env.dev
prod -> --project-name peak-detective-prod --env-file .env.prod
```

### 4. Env Example 분리

- `.env.dev.example`
  - local dev DB/Redis 포트
  - 외부 source credential 기본 미포함
  - dev scheduler 자동 실행을 전제로 하지 않는 값
- `.env.prod.example`
  - prod DB/Redis 연결값 placeholder
  - scheduler 외부 source credential placeholder
  - prod scheduler 주기와 delay/timeout 값

실제 `.env`나 secret 값은 commit하지 않는다.

루트에는 legacy `.env.example` 대신 `.env.dev.example`과 `.env.prod.example`만 둔다.

### 5. Prod Snapshot 기반 Dev 데이터

이번 PR에서는 production dump를 자동화하지 않는다. 대신 안전한 절차와 명령 골격을 문서화한다.

목표 흐름:

```text
prod snapshot 생성 또는 확보
-> dev DB에 restore
-> dev web은 외부 API 호출 없이 실제와 비슷한 데이터로 개발
-> 필요한 경우에만 수동 단발 job 실행
```

민감 데이터나 운영 원본 응답을 repository, 로그, 대화 메모리에 남기지 않는다.

### 6. Dev 단발 Job

초기 단발 job은 안전한 범위부터 연다.

- 우선 후보: `market-strip`
- 신중 대상: SEC, OpenDART, KRX 수급

SEC, OpenDART, KRX는 credential과 rate limit 영향이 있으므로 dev 기본 path에 넣지 않는다. 필요하면 별도 명시 명령으로만 확장한다.

## 완료 조건

- [x] dev/prod compose config가 서로 다른 project, port, volume, env 기준으로 렌더링된다.
- [x] dev 기본 실행에서 scheduler가 자동으로 뜨지 않는다.
- [x] prod 실행 경로에서는 scheduler가 profile 포함으로 상시 실행 대상이다.
- [x] dev 데이터 갱신은 snapshot restore 또는 명시적 단발 job 명령으로만 안내된다.
- [x] dev env example에는 외부 API credential 기본값이 없다.
- [x] ops wrapper를 통해 긴 compose 명령 없이 dev/prod config와 up/down 경로를 사용할 수 있다.
- [x] 실제 production 재기동 없이 config 렌더링과 문서 검증만으로 PR 범위를 검증한다.
- [x] 관련 문서와 검증이 통과한다.

## 비범위

- 실제 production container 재기동
- production DB dump 자동화 완성
- production snapshot 파일 commit
- 운영 secret commit
- scheduler monitoring UI
- pg-boss 도입
- schema/migration 변경
- source별 전역 rate-limit budget 시스템 추가

## 남은 위험과 대응

- 같은 서버에서 dev/prod를 같이 운영하면 사람이 명령을 잘못 칠 위험이 있다. `pnpm ops:*` wrapper로 project name과 env file을 고정해 실수를 줄인다.
- dev 단발 job도 외부 API 호출을 만들 수 있다. 초기에는 `market-strip` 같은 낮은 위험 job부터 열고, credential이 필요한 job은 별도 명시 확장으로 남긴다.
- prod snapshot restore는 운영 데이터 취급 문제가 있다. 이번 작업은 자동 dump가 아니라 절차와 안전 경계만 문서화한다.

## 진행 기록

- 2026-07-10: 작업 시작. 구현 범위를 compose/profile, ops script, env example, operations 문서로 제한했다.
- 2026-07-10: 작업 시작 전 논의 결과를 반영해 dev scheduler 자동 실행 금지, prod snapshot 기반 dev 데이터, 수동 단발 job 전략을 계획에 명시했다.
- 2026-07-10: 구현 전 계획 검토와 문서 커밋 경계를 하네스 규칙에 반영하고, roadmap의 활성 계획을 이 문서로 연결했다.
- 2026-07-10: `docker-compose.yml`의 고정 container name을 제거하고 scheduler를 `scheduler` profile 뒤로 이동했다.
- 2026-07-10: `docker-compose.dev.yml`을 추가해 dev web을 bind mount 기반 `next dev`로 실행하도록 했다.
- 2026-07-10: `scripts/ops/compose.mjs`와 `pnpm ops:dev:*`, `pnpm ops:prod:*` wrapper를 추가했다.
- 2026-07-10: 루트 `.env.example`을 제거하고 `.env.dev.example`, `.env.prod.example`으로 compose env example을 단일화했다. 실제 `.env.dev`, `.env.prod`는 commit하지 않도록 `.gitignore`에 반영했다.
- 2026-07-10: operations runbook에 prod 상시 scheduler, dev scheduler off, prod snapshot 기반 dev 데이터 갱신, dev 단발 market strip job 흐름을 기록했다.
- 2026-07-10: docs-first active plan commit과 구현 완료 시 completed 이동 규칙이 충돌하지 않도록 `check-docs`의 completed plan rule을 최종 tree 기준으로 조정했다.
- 2026-07-10: dev 단발 job wrapper가 prod target으로 호출되는 경로를 명시적으로 차단했다.
- 2026-07-10: operations runbook에서 root env file 위치와 production 갱신 전 config 확인 절차를 더 명확히 했다.

## 검증 기록

- `node scripts/ops/compose.mjs dev services`: 통과, `postgres`, `valkey`, `web`
- `node scripts/ops/compose.mjs dev services --with-scheduler`: 통과, `postgres`, `valkey`, `scheduler`, `web`
- `node scripts/ops/compose.mjs prod services`: 통과, `postgres`, `valkey`, `scheduler`, `web`
- `node --check scripts/ops/compose.mjs`: 통과
- `CI=true pnpm ops:dev:services`: 통과, `postgres`, `valkey`, `web`
- `CI=true pnpm ops:prod:services`: 통과, `postgres`, `valkey`, `scheduler`, `web`
- `node scripts/ops/compose.mjs dev config`: 통과, project `peak-detective-dev`, web 3001, postgres 55433, valkey 56380, scheduler 제외
- `node scripts/ops/compose.mjs prod config`: 통과, project `peak-detective-prod`, web 3000, postgres 55432, valkey 56379, scheduler 포함
- `node scripts/ops/compose.mjs dev config --with-scheduler`: 통과, dev project에서 scheduler profile 포함 렌더링
- `node scripts/ops/compose.mjs prod job market-strip`: 의도된 실패, prod 단발 job wrapper 차단 확인
- `node scripts/harness/check-docs.mjs`: 통과, 59 Markdown files / 15 role aliases / 18 rule groups
- `CI=true pnpm test:harness`: 통과, 1 file / 24 tests
- `node --check scripts/ops/compose.mjs`: 통과
- `node --check scripts/harness/check-docs.mjs`: 통과
- `CI=true pnpm lint`: 통과
- `CI=true pnpm typecheck`: 통과
- `git diff --check`: 통과
