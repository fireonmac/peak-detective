# 운영 Runbook

이 문서는 같은 서버에서 고점탐정 production stack과 development stack을 Docker Compose로 분리 운영할 때의 최소 절차를 기록합니다. 클라우드 배포, managed database/cache, full observability는 별도 결정 전까지 다루지 않습니다.

## 빠른 명령 참조

일상 개발은 dev stack을 사용하고, 실제 서비스 운영은 prod stack을 사용합니다. 두 stack은 compose project, env file, host port, volume을 공유하지 않습니다.

| 하고 싶은 일 | 명령 | 비고 |
|---|---|---|
| dev 원 커맨드 시작 | `pnpm ops:dev:start` | `.env.dev`가 없으면 example에서 만들고 config 검증 후 web/postgres/valkey 실행. web generated cache와 dependency volume을 새로 만든다. |
| dev env 파일 직접 만들기 | `cp .env.dev.example .env.dev` | 수동으로 먼저 수정하고 싶을 때 |
| dev 설정 렌더링 확인 | `pnpm ops:dev:config` | 실제 실행 전 port, volume, service 확인 |
| dev 전체 실행 | `pnpm ops:dev:up` | web/postgres/valkey 실행, scheduler 제외. env 자동 생성은 하지 않음. web generated cache와 dependency volume을 새로 만든다. |
| dev 상태 확인 | `pnpm ops:dev:ps` | `peak-detective-dev` project 확인 |
| dev 로그 보기 | `pnpm ops:dev:logs` | 필요하면 뒤에 service 이름 추가 가능 |
| dev 중지 | `pnpm ops:dev:down` | dev project만 중지 |
| dev DB/cache만 실행 | `pnpm db:up` | web 없이 postgres/valkey만 필요할 때 |
| dev market strip 단발 갱신 | `pnpm ops:dev:job market-strip` | dev에서 열린 유일한 외부 호출 단발 job |
| prod env 파일 만들기 | `cp .env.prod.example .env.prod` | 최초 1회. 실제 secret으로 교체 |
| prod 원 커맨드 시작 | `pnpm ops:prod:start` | `.env.prod`가 있을 때만 config 검증 후 scheduler 포함 실행. web/scheduler image는 no-cache build로 갱신한다. |
| prod 설정 렌더링 확인 | `pnpm ops:prod:config` | prod 재기동 전 필수 확인 |
| prod 시작 또는 갱신 | `pnpm ops:prod:up` | scheduler 포함. 배포 타이밍에만 실행. web/scheduler image는 no-cache build로 갱신한다. |
| prod 상태 확인 | `pnpm ops:prod:ps` | `peak-detective-prod` project 확인 |
| prod 로그 보기 | `pnpm ops:prod:logs` | 필요하면 뒤에 service 이름 추가 가능 |
| prod scheduler job 상태 보기 | `pnpm ops:prod:jobs` | 외부 API 호출 없이 prod DB의 `job_status` 조회 |

dev web은 `http://localhost:3001`을 기본으로 사용합니다. repository source가 dev web 컨테이너의 `/app`에 bind mount되므로 일반 코드 변경은 `next dev`에 바로 반영됩니다. `.env.dev`, dependency, Dockerfile, migration처럼 런타임 경계가 바뀌는 변경은 재시작이나 rebuild가 필요할 수 있습니다.

기존 production이 이전 compose project/volume으로 떠 있었다면 `pnpm ops:prod:up` 전에 운영 DB volume 이전이나 dump/restore 경로를 먼저 확인합니다. 새 project name으로 올리면 의도치 않게 빈 production DB처럼 보일 수 있습니다.

## Compose Stack Model

Compose stack은 역할별 컨테이너를 하나의 운영 단위로 묶습니다. production과 development는 같은 `docker-compose.yml`을 사용하지만 compose project name, env file, host port, volume을 분리합니다. dev만 `docker-compose.dev.yml` override를 추가로 사용해 `next dev`와 source bind mount를 켭니다.

```text
prod project: peak-detective-prod
- web        public web server
- scheduler  recurring external-source jobs
- postgres   prod database volume
- valkey     prod cache volume

dev project: peak-detective-dev
- web        Next.js dev server with source bind mount
- postgres   dev database volume
- valkey     dev cache volume
- scheduler  off by default; run only by explicit dev job command
```

컨테이너 하나가 죽어도 Compose project 전체가 같이 죽는 구조가 아닙니다. `restart: unless-stopped`가 붙은 서비스는 Docker가 재시작을 시도합니다.

production scheduler만 외부 source를 자동 수집합니다. development stack은 prod snapshot restore를 우선 사용하고, 외부 API 호출이 필요한 경우 명시적인 단발 job만 실행합니다.

## 환경변수

Compose env file은 repository root에 둡니다. 실제 운영 값은 git에 커밋하지 않는 env file에 둡니다.

```text
.env.dev.example   dev stack 예시
.env.dev           dev stack 실제 값, commit 금지
.env.prod.example  prod stack 예시
.env.prod          prod stack 실제 값, commit 금지
```

Next.js web 전용 secret은 로컬 개발과 Compose web 컨테이너가 함께 읽는 `apps/web/.env.local`에 둘 수 있습니다. 이 파일도 `.gitignore`의 `.env*` 규칙으로 커밋하지 않습니다.

production에서 필수로 점검할 값:

- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `COMPOSE_DATABASE_URL`
- `COMPOSE_MARKET_STRIP_CACHE_URL`
- `KRX_ID`
- `KRX_PW`
- `OPENDART_API_KEY`

`POSTGRES_PASSWORD`와 외부 API key는 예시 값을 그대로 쓰지 않습니다.

development env example은 외부 API credential을 기본으로 포함하지 않습니다. development scheduler가 자동으로 뜨지 않으므로, dev 데이터는 prod snapshot restore 또는 명시적인 단발 job으로 갱신합니다.

## 시작과 갱신

production config 확인:

```bash
cp .env.prod.example .env.prod
# .env.prod의 secret과 port를 실제 값으로 수정
pnpm ops:prod:start
```

production 시작 또는 갱신 전 config 확인:

```bash
git pull --ff-only
pnpm ops:prod:config
```

schema 변경이 포함된 배포라면 정해진 maintenance 절차에서 migration을 먼저 검토한 뒤 실행합니다. `pnpm ops:prod:up`은 `peak-detective-prod` compose project와 `.env.prod`를 사용하며 scheduler profile을 포함합니다. 실제 production container 재생성은 배포 타이밍에만 수행합니다.

`pnpm ops:prod:up`과 `pnpm ops:prod:start`는 web 또는 scheduler가 대상에 포함되면 먼저 해당 image를 `docker compose build --no-cache`로 다시 빌드합니다. 이로써 Docker build cache에 남은 dependency install layer와 Next.js `.next` build cache가 재사용되지 않고, 현재 `package.json`과 `pnpm-lock.yaml` 기준으로 `CI=true pnpm install --frozen-lockfile`과 build가 다시 수행됩니다. production DB/Valkey volume은 제거하지 않습니다.

development 시작:

```bash
pnpm ops:dev:start
```

`pnpm ops:dev:start`는 `.env.dev`가 없으면 `.env.dev.example`에서 생성하고, config 검증 후 `peak-detective-dev` compose project에서 web, postgres, valkey만 띄웁니다. scheduler는 기본 실행 대상이 아닙니다.

development web은 `docker-compose.dev.yml` override를 통해 `next dev`로 실행됩니다. repository source가 `/app`에 bind mount되므로 코드 변경이 dev web 컨테이너에 즉시 반영됩니다. dev 전용 `node_modules`와 `.next` cache는 compose project별 Docker volume에 보관합니다. `pnpm ops:dev:start`와 web을 포함한 `pnpm ops:dev:up`은 오래된 CSS asset을 피하기 위해 dev web `.next` cache를 먼저 비운 뒤 web을 다시 띄웁니다.

`pnpm ops:dev:up`과 `pnpm ops:dev:start`는 web service가 대상에 포함되면 web 컨테이너를 멈추고 제거한 뒤 `peak-detective-dev_web-node-modules`, `peak-detective-dev_web-next-cache` volume을 제거합니다. 새 web 컨테이너는 시작할 때 `CI=true pnpm install --frozen-lockfile`을 먼저 실행하고 나서 `next dev`를 띄웁니다. 이 동작은 package 추가와 lockfile 변경이 컨테이너의 오래된 `node_modules` volume에 가려지는 문제와 stale `.next` cache 문제를 피하기 위한 것입니다. PostgreSQL과 Valkey data volume은 제거하지 않습니다.

로그 확인:

```bash
pnpm ops:prod:logs
pnpm ops:dev:logs
```

상태 확인:

```bash
pnpm ops:prod:ps
pnpm ops:dev:ps
pnpm ops:prod:jobs
curl http://localhost:${WEB_HOST_PORT:-3000}/api/health
```

## Scheduler

production `scheduler`는 같은 Compose stack 안에서 별도 컨테이너로 실행됩니다. market strip latest cache warmup, KOSPI·KOSDAQ 수급 일일 수집, SEC 내부자 거래 수집, OpenDART 임원·주요주주 소유보고 수집, job run retention cleanup을 하나의 실행기에서 관리합니다.

development `scheduler`는 기본 비활성화되어 있습니다. development에서 외부 source 호출이 필요한 경우 단발 job만 명시적으로 실행합니다.

로컬 dev DB에 live SEC 내부자 거래를 한 번 채우려면 fixture command가 아니라 다음 명령을 사용합니다.

```bash
pnpm ops:dev:job insider-trades-sec
```

여러 job이 같은 tick에 due 되면 priority와 registry 등록 순서대로 순차 실행합니다. due 목록은 DB에 pending queue로 저장하지 않고 process memory에서만 다룹니다. 같은 job 중복 실행은 PostgreSQL advisory lock으로 skip하고, 결과는 `job_runs`와 `job_status`에 기록합니다.

반복 background 작업은 저장소가 달라도 scheduler registry에 등록합니다. scheduler는 실행·lock·로그·최신 상태를 통합하고, 각 job은 `profile`로 domain, category, source, storage, cadence, freshness policy를 드러냅니다.

| job | domain | category | source | storage | cadence |
|---|---|---|---|---|---|
| `market-strip:warm` | `market-baselines` | `cache-warm` | `yahoo+coinbase` | `valkey` | interval |
| `investor-flows:ingest-kospi` | `investor-flows` | `data-ingest` | `krx-pykrx` | `postgres` | daily KST |
| `investor-flows:ingest-kosdaq` | `investor-flows` | `data-ingest` | `krx-pykrx` | `postgres` | daily KST |
| `insider-trades:ingest-sec` | `insider-trades` | `data-ingest` | `sec-edgar` | `postgres` | daily KST |
| `insider-trades:ingest-opendart-elestock` | `insider-trades` | `data-ingest` | `opendart-elestock` | `postgres` | daily KST |
| `job-runs:cleanup` | `operations` | `maintenance` | `postgres` | `postgres` | interval |

새 외부 데이터 수집은 기본적으로 `data-ingest` job으로 추가합니다. 화면 요청에서 외부 API를 직접 호출하지 않고, job이 최근 window를 수집해 대상 저장소에 upsert한 뒤 화면은 마지막 정상 데이터를 읽습니다. 단, latest cache만 필요한 market baseline류 작업은 `cache-warm` job으로 scheduler에 남기고 저장 backend만 Valkey를 사용할 수 있습니다.

### Scheduler Task Inventory

반복 실행되거나 화면 데이터에 영향을 주는 태스크는 아래 상태 중 하나로 분류합니다.

- `scheduler-managed`: scheduler registry에 등록되어 실행·lock·로그·최신 상태가 통합됨
- `request-time-temporary`: 화면 요청 중 외부 source를 읽는 현재 임시 구현. 공개 배포와 반복 트래픽 전 scheduler-managed로 전환해야 함
- `cli-only`: 수동 command 또는 fixture/backfill 용도이며 Local Production Compose scheduler에는 등록하지 않음
- `planned`: 제품 후보이나 아직 수집·저장 계약이 없음

`data-ingest`는 전체 history를 수집한다는 뜻이 아니라, 외부 source에서 제품 화면에 필요한 최근 window를 읽어 대상 저장소에 idempotent upsert하는 작업을 뜻합니다. 내부자·주요주주 전광판의 목표 운영 형태는 request-time 15분 cache가 아니라 하루 1회 수준의 scheduler-managed recent-window upsert입니다.

내부자 거래 전광판의 화면 표시 issuer와 scheduler 수집 issuer는 `@peak-detective/insider-trades`의 board 정의에서 함께 파생합니다. 수집 대상이 늘어날 때는 web 설정만 늘리지 않고 scheduler 기본 대상도 같은 변경으로 따라가야 합니다.

SEC와 OpenDART 같은 외부 source의 요청 제어는 현재 단계에서 별도 pending queue를 만들지 않고 provider/job handler 내부의 순차 실행 helper로 처리합니다. 이 helper는 요청 직렬화, delay, timeout, 부분 실패 집계만 담당하며 retry engine, dead-letter, worker pool은 구현하지 않습니다. durable queue가 필요해지면 D-028의 재검토 트리거에 따라 pg-boss 전환에서 다룹니다.

| 태스크 | 화면·용도 | 현재 상태 | 현재 저장·cache | 목표 scheduler 분류 | 목표 저장·주기 | 다음 조치 |
|---|---|---|---|---|---|---|
| 상단 시장 스트립 | app shell header의 USD/KRW, JPY/KRW, WTI, NASDAQ, Gold, BTC/USD | `scheduler-managed` | Valkey latest + stale cache | `market-baselines / cache-warm / yahoo+coinbase / valkey / interval` | Valkey, 짧은 interval | 현재 구조 유지. history가 필요해질 때만 Postgres observation 검토 |
| KOSPI·KOSDAQ 수급 | `/investor-flows` 시장 수급 chart | `scheduler-managed` | Postgres `investor_flow_observations` | `investor-flows / data-ingest / krx-pykrx / postgres / daily-kst` | Postgres, 하루 1회 + lookback upsert | 현재 구조 유지. 시장별 job run metadata와 화면 결측 상태를 함께 확인 |
| 한국 반도체 내부자·주요주주 저장 수집 | `/insider-trades` 한국 반도체 탭의 DB 조회 모델 | `scheduler-managed` | Postgres `source_filings`, `insider_transactions` | `insider-trades / data-ingest / opendart-elestock / postgres / daily-kst` | Postgres, 하루 1회 recent-window upsert | 현재 구조 유지 |
| 한국 반도체 내부자·주요주주 화면 | `/insider-trades` 한국 반도체 탭 | `scheduler-managed` | Postgres `source_filings`, `insider_transactions` | `insider-trades / web-read / opendart-stored-db / postgres` | scheduler 저장 row 조회 | 현재 구조 유지 |
| SEC 내부자 저장 수집 | `/insider-trades` SEC 테마 DB 조회 모델 | `scheduler-managed` | Postgres `source_filings`, `insider_transactions` | `insider-trades / data-ingest / sec-edgar / postgres / daily-kst` | Postgres, 하루 1회 recent-window upsert | 현재 구조 유지 |
| 미국 반도체·AI 플랫폼·에너지 내부자 화면 | `/insider-trades` SEC 테마 탭 | `scheduler-managed` | Postgres `source_filings`, `insider_transactions` | `insider-trades / web-read / sec-stored-db / postgres` | scheduler 저장 row 조회 | 현재 구조 유지 |
| `ingest-insider-trades:fixture` | 내부자 거래 fixture DB smoke | `cli-only` | Postgres `source_filings`, `insider_transactions` | 수동 fixture command | 운영 주기 없음 | 운영 scheduler에 등록하지 않음 |
| `ingest-market-baselines:fixture` | market baseline fixture observation | `cli-only` | Postgres `indicator_observations` | 수동 fixture command | 운영 주기 없음 | 실제 source 계약 전 운영 scheduler에 등록하지 않음 |
| `ingest-margin-supply:freesis-file` | 신용·미수·반대매매 후보 수집 | `cli-only` | Postgres `indicator_observations` | 수동 candidate command | 운영 주기 없음 | source 재표시 조건과 제품 surface가 확정되기 전 scheduler 등록 보류 |
| `job-runs:cleanup` | job run retention 정리 | `scheduler-managed` | Postgres `job_runs` | `operations / maintenance / postgres / postgres / interval` | Postgres, interval | 현재 구조 유지 |

기본 설정:

- `MARKET_STRIP_WARM_INTERVAL_SECONDS=300`: market strip latest cache warmup 주기
- `MARKET_STRIP_WARM_REQUEST_DELAY_MS=250`: market strip source 요청 간 기본 지연
- `MARKET_STRIP_WARM_REQUEST_TIMEOUT_MS=5000`: market strip source 요청 timeout
- `INVESTOR_FLOW_INGEST_MARKETS=KOSPI,KOSDAQ`: scheduler에 등록할 수급 수집 시장 목록. 쉼표로 구분한다.
- `INVESTOR_FLOW_INGEST_RUN_AT_KST=18:30`: KRX 수급 수집 실행 시각
- `INVESTOR_FLOW_INGEST_LOOKBACK_DAYS=10`: 수급 수집 lookback 기간
- `INVESTOR_FLOW_INGEST_REQUEST_DELAY_MS=1000`: pykrx section 요청 간 기본 지연
- `INVESTOR_FLOW_INGEST_REQUEST_TIMEOUT_MS=60000`: pykrx section 요청 timeout
- `INVESTOR_FLOW_INGEST_SKIP_WEEKENDS=1`: 주말 수급 수집 skip
- `SEC_USER_AGENT`: SEC EDGAR 요청 식별용 User-Agent
- `SEC_INSIDER_INGEST_RUN_AT_KST=12:30`: SEC 내부자 거래 수집 실행 시각
- `SEC_INSIDER_INGEST_SKIP_WEEKENDS=0`: 주말 SEC 수집 skip 여부
- `SEC_INSIDER_INGEST_MAX_FILINGS_PER_ISSUER=8`: issuer별 최근 Form 4 후보 확인 수
- `SEC_INSIDER_INGEST_REQUEST_DELAY_MS=250`: SEC 요청 간 기본 지연
- `SEC_INSIDER_INGEST_REQUEST_TIMEOUT_MS=10000`: SEC 요청 timeout
- `OPENDART_API_KEY`: OpenDART `elestock.json` 요청 인증키
- `OPENDART_ELESTOCK_INGEST_RUN_AT_KST=20:00`: OpenDART 임원·주요주주 소유보고 수집 실행 시각
- `OPENDART_ELESTOCK_INGEST_SKIP_WEEKENDS=0`: 주말 OpenDART 수집 skip 여부
- `OPENDART_ELESTOCK_INGEST_REQUEST_DELAY_MS=1000`: OpenDART issuer 요청 간 기본 지연
- `OPENDART_ELESTOCK_INGEST_REQUEST_TIMEOUT_MS=10000`: OpenDART issuer 요청 timeout
- `SCHEDULER_POLL_INTERVAL_SECONDS=30`: 다음 due job 확인 최대 대기 간격
- `SCHEDULER_STATUS_INTERVAL_GRACE_SECONDS=120`: interval job 상태 조회 시 overdue 허용 지연
- `SCHEDULER_STATUS_DAILY_GRACE_MINUTES=120`: daily KST job 상태 조회 시 overdue 허용 지연
- `JOB_RUN_RETENTION_DAYS=30`: 완료된 job run 보존 기간
- `JOB_RUN_CLEANUP_INTERVAL_SECONDS=86400`: retention cleanup 실행 간격

scheduler가 멈추면 web은 계속 뜰 수 있지만 market strip latest 값, KOSPI·KOSDAQ 수급 데이터, SEC 내부자 저장 데이터, OpenDART 내부자 저장 데이터는 갱신되지 않습니다. 화면은 마지막 저장값 또는 cache 상태를 표시합니다.

scheduler job 상태는 production DB의 `job_status`를 기준으로 확인합니다. 이 조회는 scheduler provider를 구성하지 않고 외부 API를 호출하지 않습니다.

```bash
pnpm ops:prod:jobs
```

development scheduler는 기본적으로 돌지 않으므로 scheduler health 확인 대상이 아닙니다. prod snapshot을 dev DB로 restore한 뒤 dev에서 `job_status.next_scheduled_for`를 보면 오래된 production schedule 때문에 가짜 FAIL/UNKNOWN이 나올 수 있습니다. dev에서는 `pnpm ops:dev:ps`, 화면 확인, 필요한 단발 job 결과만 확인합니다.

판정 기준은 다음과 같습니다.

- `OK`: 마지막 실행이 성공했고 `next_scheduled_for`가 허용 지연 안에 있음
- `WARN`: 마지막 실행이 partial 또는 skipped
- `FAIL`: 마지막 실행이 failed이거나 `next_scheduled_for`가 허용 지연을 초과함
- `UNKNOWN`: 아직 `job_status` row가 없음

기본 허용 지연은 interval job 2분, daily KST job 120분입니다. 필요하면 `SCHEDULER_STATUS_INTERVAL_GRACE_SECONDS`, `SCHEDULER_STATUS_DAILY_GRACE_MINUTES`로 조정합니다. 자동화에서 실패 exit code가 필요하면 뒤에 `-- --fail-on-unhealthy`를 붙입니다. JSON 출력은 `-- --json`을 사용합니다.

production market strip을 수동으로 한 번 갱신하려면:

```bash
docker compose --project-name peak-detective-prod --env-file .env.prod --profile scheduler exec scheduler \
  pnpm --filter @peak-detective/jobs market-strip:warm
```

KRX 수급 데이터의 공식 갱신 시각을 문서화된 정본으로 확인하지 못했으므로, 장 마감과 시간외 거래 이후 데이터가 안정화됐을 가능성이 높은 저녁 시간대를 기본값으로 둡니다. 실제 운영에서 결측이 반복되면 이 값을 더 늦은 시각으로 조정합니다.

수급 수집 실패 대응은 다음 정상 실행 때 `INVESTOR_FLOW_INGEST_LOOKBACK_DAYS=10` 기간을 다시 upsert하는 방식입니다. 전날 실패나 휴장일 주변 결측은 중복 row 없이 보정됩니다. scheduler 자체는 별도 durable retry queue를 만들지 않습니다.

주말에는 기본적으로 새 실행을 건너뜁니다. 이 동작은 `INVESTOR_FLOW_INGEST_SKIP_WEEKENDS=0`으로 끌 수 있습니다.

수급을 수동으로 한 번 갱신하려면:

```bash
docker compose --project-name peak-detective-prod --env-file .env.prod --profile scheduler exec scheduler \
  pnpm --filter @peak-detective/jobs ingest-investor-flows:pykrx -- --market KOSPI
```

OpenDART 임원·주요주주 소유보고를 수동으로 한 번 수집하려면:

```bash
docker compose --project-name peak-detective-prod --env-file .env.prod --profile scheduler exec scheduler \
  pnpm --filter @peak-detective/jobs ingest-opendart-elestock
```

코스닥 수급을 수동으로 한 번 갱신하려면:

```bash
docker compose --project-name peak-detective-prod --env-file .env.prod --profile scheduler exec scheduler \
  pnpm --filter @peak-detective/jobs ingest-investor-flows:pykrx -- --market KOSDAQ
```

development에서 SEC, OpenDART, KRX 단발 job을 열지 않는 이유는 production scheduler와 외부 API 호출량이 중복되는 것을 막기 위해서입니다. dev 화면 데이터가 필요하면 production snapshot을 dev DB로 restore하는 흐름을 우선합니다.

## Development 데이터 갱신

development stack은 외부 source를 자동 수집하지 않습니다. 실제와 비슷한 데이터가 필요하면 production snapshot을 확보한 뒤 dev DB에 restore합니다.

기본 흐름:

```text
production snapshot 생성 또는 확보
-> snapshot 파일을 git 밖 안전한 위치에 보관
-> peak-detective-dev postgres에 restore
-> dev web은 외부 API 호출 없이 dev DB/Valkey를 읽음
```

이번 단계에서는 production dump 자동화를 script로 숨기지 않습니다. snapshot 생성과 restore는 데이터 파괴 가능성이 있으므로 파일 경로, 대상 compose project, DB 이름을 명시적으로 확인한 뒤 수행합니다.

development market strip cache만 명시적으로 한 번 갱신하려면 다음 단발 job을 사용합니다.

```bash
pnpm ops:dev:job market-strip
```

## PostgreSQL 백업과 복구 초안

백업 파일은 git 밖의 `backups/` 같은 디렉터리에 둡니다.

백업:

```bash
mkdir -p backups
docker compose --project-name peak-detective-prod --env-file .env.prod exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  > "backups/peak_detective_$(date +%Y%m%d_%H%M%S).sql"
```

복구 전에는 현재 DB volume과 dump 파일을 다시 확인합니다. 복구는 파괴적일 수 있으므로 자동 script로 숨기지 않습니다.

dev DB에 snapshot을 restore할 때는 production project가 아니라 development project를 대상으로 합니다.

```bash
docker compose --project-name peak-detective-dev --env-file .env.dev exec -T postgres \
  sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backups/peak_detective_YYYYMMDD_HHMMSS.sql
```

## 장애 범위

| 장애 | 예상 영향 | 1차 확인 |
|---|---|---|
| `web` down | 사용자 접속 실패 | `pnpm ops:prod:logs web` |
| `postgres` down | DB 의존 화면·수집 실패 | `pnpm ops:prod:logs postgres` |
| `valkey` down | 시장 스트립 latest/stale read 실패 | `pnpm ops:prod:logs valkey` |
| `scheduler` down | 시장 스트립 값, KOSPI 수급, SEC 내부자 거래, OpenDART 내부자 저장 데이터 갱신 중단. 화면은 마지막 저장값 또는 임시 read path 표시 | `pnpm ops:prod:logs scheduler` |

로컬 서버의 전원, 디스크, 네트워크 장애는 Compose가 해결하지 못합니다. 이런 문제가 반복되면 web, DB, cache, job 중 문제가 되는 부분부터 cloud/managed service로 분리합니다.
