# 운영 Runbook

이 문서는 로컬 24시간 서버에서 고점탐정을 Docker Compose로 운영할 때의 최소 절차를 기록합니다. 클라우드 배포, managed database/cache, full observability는 별도 결정 전까지 다루지 않습니다.

## Local Production Compose

Compose stack은 역할별 컨테이너를 하나의 운영 단위로 묶습니다.

```text
web                  Next.js web server
postgres             PostgreSQL
valkey               Redis-compatible market strip cache
scheduler            unified recurring job runner for cache warmup, data ingest, and retention cleanup
```

컨테이너 하나가 죽어도 Compose project 전체가 같이 죽는 구조가 아닙니다. `restart: unless-stopped`가 붙은 서비스는 Docker가 재시작을 시도합니다.

## 환경변수

실제 운영 값은 git에 커밋하지 않는 `.env`에 둡니다. `.env.example`은 키 이름과 로컬 기본 형태만 보여줍니다.

Next.js web 전용 secret은 로컬 개발과 Compose web 컨테이너가 함께 읽는 `apps/web/.env.local`에 둘 수 있습니다. 이 파일도 `.gitignore`의 `.env*` 규칙으로 커밋하지 않습니다.

필수로 점검할 값:

- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `COMPOSE_DATABASE_URL`
- `COMPOSE_MARKET_STRIP_CACHE_URL`
- `KRX_ID`
- `KRX_PW`
- `OPENDART_API_KEY`

`POSTGRES_PASSWORD`와 외부 API key는 예시 값을 그대로 쓰지 않습니다.

## 시작과 갱신

처음 시작:

```bash
cp .env.example .env
pnpm ops:config
pnpm ops:up
```

코드 갱신 후 재배포:

```bash
git pull --ff-only
pnpm db:migrate
pnpm ops:up
```

`pnpm ops:up`은 Compose 서비스 이름 변경 후 남는 이전 background job 컨테이너를 정리하기 위해 `--remove-orphans`를 포함합니다.

로그 확인:

```bash
pnpm ops:logs
docker compose logs -f scheduler
```

상태 확인:

```bash
docker compose ps
curl http://localhost:${WEB_HOST_PORT:-3000}/api/health
```

## Scheduler

`scheduler`는 같은 Compose stack 안에서 별도 컨테이너로 실행됩니다. market strip latest cache warmup, KOSPI·KOSDAQ 수급 일일 수집, SEC 내부자 거래 수집, OpenDART 임원·주요주주 소유보고 수집, job run retention cleanup을 하나의 실행기에서 관리합니다.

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
- `JOB_RUN_RETENTION_DAYS=30`: 완료된 job run 보존 기간
- `JOB_RUN_CLEANUP_INTERVAL_SECONDS=86400`: retention cleanup 실행 간격

scheduler가 멈추면 web은 계속 뜰 수 있지만 market strip latest 값, KOSPI·KOSDAQ 수급 데이터, SEC 내부자 저장 데이터, OpenDART 내부자 저장 데이터는 갱신되지 않습니다. 화면은 마지막 저장값 또는 cache 상태를 표시합니다.

market strip을 수동으로 한 번 갱신하려면:

```bash
docker compose exec scheduler pnpm --filter @peak-detective/jobs market-strip:warm
```

KRX 수급 데이터의 공식 갱신 시각을 문서화된 정본으로 확인하지 못했으므로, 장 마감과 시간외 거래 이후 데이터가 안정화됐을 가능성이 높은 저녁 시간대를 기본값으로 둡니다. 실제 운영에서 결측이 반복되면 이 값을 더 늦은 시각으로 조정합니다.

수급 수집 실패 대응은 다음 정상 실행 때 `INVESTOR_FLOW_INGEST_LOOKBACK_DAYS=10` 기간을 다시 upsert하는 방식입니다. 전날 실패나 휴장일 주변 결측은 중복 row 없이 보정됩니다. scheduler 자체는 별도 durable retry queue를 만들지 않습니다.

주말에는 기본적으로 새 실행을 건너뜁니다. 이 동작은 `INVESTOR_FLOW_INGEST_SKIP_WEEKENDS=0`으로 끌 수 있습니다.

수급을 수동으로 한 번 갱신하려면:

```bash
docker compose exec scheduler pnpm --filter @peak-detective/jobs ingest-investor-flows:pykrx -- --market KOSPI
```

OpenDART 임원·주요주주 소유보고를 수동으로 한 번 수집하려면:

```bash
docker compose exec scheduler pnpm --filter @peak-detective/jobs ingest-opendart-elestock
```

코스닥 수급을 수동으로 한 번 갱신하려면:

```bash
docker compose exec scheduler pnpm --filter @peak-detective/jobs ingest-investor-flows:pykrx -- --market KOSDAQ
```

## PostgreSQL 백업과 복구 초안

백업 파일은 git 밖의 `backups/` 같은 디렉터리에 둡니다.

백업:

```bash
mkdir -p backups
docker compose exec -T postgres pg_dump \
  -U "${POSTGRES_USER:-peak}" \
  "${POSTGRES_DB:-peak_detective_dev}" \
  > "backups/peak_detective_$(date +%Y%m%d_%H%M%S).sql"
```

복구 전에는 현재 DB volume과 dump 파일을 다시 확인합니다. 복구는 파괴적일 수 있으므로 자동 script로 숨기지 않습니다.

```bash
docker compose exec -T postgres psql \
  -U "${POSTGRES_USER:-peak}" \
  "${POSTGRES_DB:-peak_detective_dev}" \
  < backups/<backup-file>.sql
```

## 장애 범위

| 장애 | 예상 영향 | 1차 확인 |
|---|---|---|
| `web` down | 사용자 접속 실패 | `docker compose logs web` |
| `postgres` down | DB 의존 화면·수집 실패 | `docker compose logs postgres` |
| `valkey` down | 시장 스트립 latest/stale read 실패 | `docker compose logs valkey` |
| `scheduler` down | 시장 스트립 값, KOSPI 수급, SEC 내부자 거래, OpenDART 내부자 저장 데이터 갱신 중단. 화면은 마지막 저장값 또는 임시 read path 표시 | `docker compose logs scheduler` |

로컬 서버의 전원, 디스크, 네트워크 장애는 Compose가 해결하지 못합니다. 이런 문제가 반복되면 web, DB, cache, job 중 문제가 되는 부분부터 cloud/managed service로 분리합니다.
