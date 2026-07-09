# 운영 Runbook

이 문서는 로컬 24시간 서버에서 고점탐정을 Docker Compose로 운영할 때의 최소 절차를 기록합니다. 클라우드 배포, managed database/cache, full observability는 별도 결정 전까지 다루지 않습니다.

## Local Production Compose

Compose stack은 역할별 컨테이너를 하나의 운영 단위로 묶습니다.

```text
web                  Next.js web server
postgres             PostgreSQL
valkey               Redis-compatible market strip cache
market-strip-warmer  market strip latest cache warmer
investor-flow-ingester  KRX investor flow daily ingester
```

컨테이너 하나가 죽어도 Compose project 전체가 같이 죽는 구조가 아닙니다. `restart: unless-stopped`가 붙은 서비스는 Docker가 재시작을 시도합니다.

## 환경변수

실제 운영 값은 git에 커밋하지 않는 `.env`에 둡니다. `.env.example`은 키 이름과 로컬 기본 형태만 보여줍니다.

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
pnpm ops:up
```

로그 확인:

```bash
pnpm ops:logs
docker compose logs -f market-strip-warmer
docker compose logs -f investor-flow-ingester
```

상태 확인:

```bash
docker compose ps
curl http://localhost:${WEB_HOST_PORT:-3000}/api/health
```

## Market Strip Warmer

`market-strip-warmer`는 같은 Compose stack 안에서 별도 컨테이너로 실행됩니다. 기본 주기는 `MARKET_STRIP_WARM_INTERVAL_SECONDS=60`입니다.

warmer가 멈추면 web은 계속 뜰 수 있지만 시장 스트립 latest 값은 갱신되지 않습니다. latest TTL과 stale TTL이 모두 지나면 화면은 일반 실패 문구를 표시하고, 내부 원인은 서버 콘솔에 기록합니다.

수동으로 한 번 갱신하려면:

```bash
docker compose exec market-strip-warmer pnpm --filter @peak-detective/jobs market-strip:warm
```

## Investor Flow Ingester

`investor-flow-ingester`는 같은 Compose stack 안에서 별도 컨테이너로 실행됩니다. 기본 실행 시각은 `INVESTOR_FLOW_INGEST_RUN_AT_KST=18:30`입니다.

KRX 수급 데이터의 공식 갱신 시각을 문서화된 정본으로 확인하지 못했으므로, 장 마감과 시간외 거래 이후 데이터가 안정화됐을 가능성이 높은 저녁 시간대를 기본값으로 둡니다. 실제 운영에서 결측이 반복되면 이 값을 더 늦은 시각으로 조정합니다.

실패 대응은 두 겹입니다.

- 한 실행 안에서 `INVESTOR_FLOW_INGEST_RETRY_COUNT=3`만큼 재시도합니다. 기본 간격은 `INVESTOR_FLOW_INGEST_RETRY_DELAY_SECONDS=1800`입니다.
- 다음 정상 실행 때 `INVESTOR_FLOW_INGEST_LOOKBACK_DAYS=10` 기간을 다시 upsert합니다. 전날 실패나 휴장일 주변 결측은 중복 row 없이 보정됩니다.

주말에는 기본적으로 새 실행을 건너뜁니다. 이 동작은 `INVESTOR_FLOW_INGEST_SKIP_WEEKENDS=0`으로 끌 수 있습니다.

수동으로 한 번 갱신하려면:

```bash
docker compose exec investor-flow-ingester pnpm --filter @peak-detective/jobs ingest-investor-flows:pykrx -- --market KOSPI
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
| `market-strip-warmer` down | 시장 스트립 값 갱신 중단 | `docker compose logs market-strip-warmer` |
| `investor-flow-ingester` down | KOSPI 수급 일일 수집 중단. 화면은 마지막 저장값 표시 | `docker compose logs investor-flow-ingester` |

로컬 서버의 전원, 디스크, 네트워크 장애는 Compose가 해결하지 못합니다. 이런 문제가 반복되면 web, DB, cache, job 중 문제가 되는 부분부터 cloud/managed service로 분리합니다.
