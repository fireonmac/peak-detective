# 개발 결정 기록

이 문서는 프레임워크, 런타임, 데이터 저장, API 경계, 수집 Job, 외부 source adapter 같은 구현 구조 결정의 정본입니다.

## 현재 결정 요약

| ID | 결정 | 상태 | 재검토 트리거 |
|---|---|---|---|
| D-001 | Next.js App Router 사용 | 채택 | SSR·공유 이점 없이 복잡도만 증가할 때 |
| D-003 | React Native 보류 | 보류 | 네이티브 기능과 앱스토어 수요 확인 |
| D-004 | RN WebView 래퍼 제외 | 제외 | 재검토하지 않음; 포장만 필요하면 Capacitor 검토 |
| D-005 | PostgreSQL 사용 | 채택 | 사실상 재검토하지 않음 |
| D-006 | Drizzle ORM 사용 | 채택 | PostgreSQL 기능이나 migration이 반복적으로 막힐 때 |
| D-007 | PNPM Workspaces 사용 | 채택 | 저장소·조직 분리가 필요할 정도로 성장할 때 |
| D-008 | Turborepo 보류 | 보류 | 앱 2개 이상 또는 CI 중복 빌드 측정 |
| D-009 | 초기 독립 API 없음 | 채택 | 다중 클라이언트 또는 독립 배포 필요 |
| D-010 | Application·Repository 경계 유지 | 채택 | 재검토하지 않음 |
| D-011 | Web mutation은 Server Actions | 채택 | RN 등장 또는 mutation 계약 공유 필요 |
| D-012 | 데이터 수집은 독립 Job | 채택 | 재검토하지 않음 |
| D-013 | 초기 Job은 command 기반 | 채택 | 동시성·독립 재시도 때문에 Queue 필요 |
| D-018 | 특정 시장 데이터 provider를 Phase 0 Gate로 두지 않는다 | 채택 | provider별 계약 차이가 Domain 계약을 요구할 때 |
| D-023 | SEC 전광판 V0는 서버 캐시 live slice로 먼저 검증한다 | 채택 | 공개 배포 또는 반복 트래픽 검증 전 |
| D-024 | 시장 스트립 latest 값은 TTL cache 경계로 둔다 | 채택 | Redis 도입 또는 유료 market data provider 전환 시 |
| D-025 | 초기 운영은 Local Production Compose로 시작한다 | 채택 | 로컬 장애 원인이 독립 인프라 요구로 반복될 때 |
| D-026 | Runtime contract validation은 Zod를 표준으로 둔다 | 채택 | 성능 병목이 측정되거나 외부 schema 표준이 필요할 때 |
| D-027 | KRX 수급 수집은 서버 job 전용 저빈도 adapter로 제한한다 | 채택 | 직접 호출 필요, 차단, 다중 source 전환 필요 |
| D-028 | 초기 scheduler는 단일 컨테이너와 실행 기록까지만 직접 구현한다 | 채택 | retry/backoff, worker pool, durable queue가 필요할 때 |
| D-029 | KOSDAQ 수급은 KOSPI와 같은 profile의 시장별 job으로 확장한다 | 채택 | 시장 수 증가, 시장별 실행 정책 분화 |
| D-030 | 시장 수급 및 내부자 거래 화면 디자인과 금융 색상 시스템 통합 | 채택 | 다중 시장 테마 추가 또는 차트 주체 정의 변경 |

## 결정 상세

### D-001 — Next.js App Router

- 맥락: SSR, 공유 가능한 URL 상태, 서버 렌더링과 웹 중심 데이터 탐색이 필요하다.
- 결정: 초기 Web/PWA를 Next.js App Router로 구현한다.
- 경계: 모든 코드를 Server Component로 만들지 않고 차트·필터·설치 UX만 Client Component로 둔다.
- 포기: 프레임워크 없는 React SPA의 단순성.

### D-003·D-004 — RN 보류, WebView 제외

- RN을 이력서 범위를 위해 먼저 추가하지 않는다.
- WebView 래퍼는 RN 역량과 네이티브 품질을 충분히 보여주지 못하므로 사용하지 않는다.
- 앱스토어 포장만 필요하면 Capacitor를 별도로 검토한다.
- RN을 시작하면 오늘 현황, 관심 종목, 사건 상세, Push, deep link, offline snapshot에 집중한다.

### D-005·D-006 — PostgreSQL과 Drizzle

- 수집 Job과 사용자 요청의 동시 쓰기, 시계열 조회, backfill, JSON metadata, 제약조건을 고려해 PostgreSQL로 시작한다.
- 개발·테스트·운영의 DB 동작을 맞추며 SQLite를 테스트 대역으로 사용하지 않는다.
- Drizzle은 SQL에 가까운 schema와 migration 통제를 위해 선택한다.
- Repository 경계 밖으로 Drizzle 타입을 직접 노출하지 않는다.

### D-007·D-008 — PNPM Workspaces, Turbo 보류

- web, db, jobs, framework-independent core는 실제 생명주기와 책임이 달라 workspace로 분리한다.
- 초기 실행 앱은 사실상 하나이므로 `pnpm -r`로 시작한다.
- 두 번째 앱이나 측정된 CI 병목이 생기기 전에는 Turbo와 Remote Cache를 추가하지 않는다.

### D-009·D-010 — 초기 독립 API 없음

- 웹 하나뿐인 시점에는 Next.js 런타임 안에서 RSC와 Server Actions를 사용한다.
- 별도 API가 없어도 UI → Application → Domain → Repository 경계를 유지한다.
- 페이지에서 DB를 직접 조회하거나 내부 Route Handler를 HTTP로 호출하지 않는다.
- RN 또는 다른 클라이언트가 등장하면 기존 Application Service 앞에 Hono를 추가한다.

### D-011 — Server Actions의 범위

- 웹 전용 mutation에만 사용한다.
- 입력 검증, 인증·인가, Application Service 호출을 담당한다.
- webhook, push, health check와 외부 계약에는 Route Handler 또는 미래 API를 사용한다.

### D-012·D-013 — 데이터 수집 Job

- 페이지 요청에서 외부 금융 API 호출, 계산, 저장을 수행하지 않는다.
- Scheduler가 idempotent command를 실행하는 구조로 시작한다.
- 중첩 실행, 소스별 독립 재시도, 대량 알림, 처리량 제어가 필요할 때 Queue를 도입한다.

### D-018 — 시장 데이터 provider는 교체 가능한 adapter다

- 날짜: 2026-06-23
- 맥락: 특정 provider의 API key, 영업 답변과 추가 라이선스를 Phase 0 완료 조건으로 두면 제품·데이터 계약보다 vendor 절차가 개발 순서를 지배한다.
- 결정: Phase 0은 provider 독립 입력·저장·상태 계약과 대표 fixture를 확정한다. 실제 provider는 Phase 3에서 adapter 뒤에 연결하고 접근성·비용·이용 조건이 불리하면 교체한다.
- 경계: 공개 배포 전에 실제 사용 source의 상업 표시·재배포·보관·출처 표시 조건을 확인해야 한다. 이를 무시한다는 뜻은 아니다.
- 선택 이유: 공급자 교체 비용을 낮추고 외부 영업 절차가 개발 기반을 막지 않게 한다.
- 포기한 것: Phase 0에서 Twelve Data를 최종 provider로 확정하고 서면 답변을 기다리는 것.
- 재검토 트리거: provider마다 데이터 의미와 계산 계약이 달라 공통 adapter가 정확성을 훼손할 때.
- 검증 방법: 동일 fixture contract를 두 provider adapter에 적용하고 UI·Domain이 provider symbol을 알지 못하는지 확인.
- 영향받는 문서와 코드: 시스템 기준, roadmap, Phase 0·3·10 계획, market data adapter.

### D-023 — SEC 전광판 V0는 서버 캐시 live slice로 먼저 검증한다

- 날짜: 2026-07-05
- 상태: 채택
- 맥락: 내부자 매도 전광판은 placeholder만으로는 제품 감각을 검증하기 어렵다. 기존 원칙은 사용자 요청 중 외부 source를 직접 호출하지 않고 수집 Job과 DB를 경유하는 것이지만, 지금 단계에서는 SEC EDGAR source와 화면 DTO의 세로 슬라이스를 빠르게 확인해야 한다.
- 선택지: DB ingestion job을 먼저 완성 / placeholder 유지 / Next.js 서버에서 짧은 캐시를 둔 live SEC slice로 먼저 검증
- 결정: V0 홈은 `SEC EDGAR submissions + Ownership XML`을 Next.js 서버에서 읽고, 프로세스 메모리 15분 캐시를 둔 전광판 DTO로 표시한다. 이는 제품 검증용 임시 경로이며, 공개 배포와 반복 트래픽 전에는 수집 Job → PostgreSQL → RSC 조회 경계로 되돌린다.
- 선택 이유: 실제 SEC 행이 있어야 전광판 정보 밀도, 문구, 원문 링크, 사용자 흥미를 판단할 수 있다. 동시에 cache와 작은 issuer 범위로 SEC Fair Access 부담을 낮춘다.
- 포기한 것: 이번 작업에서 DB schema, scheduler, backfill, 가격 고점 근접도 결합까지 한 번에 완성하는 것.
- 재검토 트리거: 공개 배포 전, 반복 트래픽 검증 전, SEC 요청 실패가 잦을 때, issuer 범위를 늘릴 때, 원문 보존과 중복 제거가 필요할 때.
- 검증 방법: SEC fetch는 `User-Agent`를 보내고, 테스트는 network stub으로 고정한다. 홈은 실패 시 실패 행을 보여주고 전체 페이지를 깨뜨리지 않는다.
- 영향받는 문서와 코드: 시스템 기준, 홈 README, Phase 5 활성 계획, `packages/insider-trades`, `apps/web/src/app/page.tsx`.

### D-024 — 시장 스트립 latest 값은 TTL cache 경계로 둔다

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: 상단 shell의 `USD/KRW`, `JPY/KRW`, `WTI`, `NASDAQ`, `Gold`, `BTC/USD`는 변동성이 강한 latest 표시값이다. 사용자 요청마다 무료 Yahoo-compatible source를 직접 호출하면 rate limit, 차단, 응답 변경에 취약하다.
- 선택지: PostgreSQL latest 조회 / Redis hot cache / 프로세스 TTL cache 뒤에 Redis 교체 경계 확보
- 결정: market strip latest snapshot은 `MarketStripCacheStore` TTL cache 경계 뒤에서 읽는다. 운영 경계는 Redis protocol 호환 Valkey/Redis adapter를 사용하고, 로컬 개발 fallback만 프로세스 TTL cache로 둔다.
- 선택 이유: volatile display 값에는 Redis 성격의 TTL cache가 PostgreSQL보다 자연스럽다. RSC는 cache read-only로 유지하고, 외부 market source 갱신은 background warmer command에서 수행한다.
- 포기한 것: 이번 작업에서 production scheduler container, queue, 유료 vendor, 사용자별 realtime stream까지 한 번에 도입하는 것.
- 재검토 트리거: 다중 서버 인스턴스 배포, cache warmup job 필요, 5분보다 짧은 refresh, Yahoo rate limit 증가, 유료 vendor 전환.
- 검증 방법: 테스트는 network stub으로 cache hit에서 source fetch가 반복되지 않는지 확인한다. UI는 cache miss와 source 실패를 item별 실패 상태로 표시한다.

### D-025 — 초기 운영은 Local Production Compose로 시작한다

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: 24시간 구동 가능한 로컬 서버가 있고, 초기 제품 검증 단계에서 클라우드 운영 지식과 비용을 먼저 크게 늘리고 싶지 않다. 동시에 서버 OS 자체를 앱 의존성으로 오염시키지 않아야 한다.
- 선택지: 클라우드 우선 배포 / 로컬 서버에 직접 설치 / Docker Compose 기반 로컬 운영 후 필요한 부분만 점진 이전
- 결정: 초기 공개 운영은 로컬 서버의 Docker Compose 기반 `Local Production Compose`로 시작한다. web, PostgreSQL, Valkey/Redis, background job은 컨테이너로 격리하고, OS에는 Docker와 최소 운영 도구만 둔다.
- 운영 wrapper는 dependency 변경과 Next.js cache 불일치를 숨기지 않도록 generated web runtime state를 재생성한다. dev `up/start`는 web 전용 `node_modules`와 `.next` volume을 제거하고 컨테이너 시작 시 `CI=true pnpm install --frozen-lockfile`을 실행한다. prod `up/start`는 web/scheduler image를 no-cache build로 갱신하고 Dockerfile install 단계도 `CI=true pnpm install --frozen-lockfile`로 실행한다. PostgreSQL과 Valkey data volume은 자동 제거하지 않는다.
- 선택 이유: 제품 검증보다 DevOps 학습과 클라우드 선택이 앞서지 않게 한다. 로컬 운영에서 실제로 만나는 장애를 기준으로 web, DB, cache, job 중 필요한 부분만 클라우드나 managed service로 분리한다.
- 경계: 데이터 손실과 secret 노출은 학습용 장애로 취급하지 않는다. `.env`는 git 밖에서 관리하고, PostgreSQL volume 백업, restart policy, healthcheck, 로그 확인 루틴은 Local Production Compose V0의 최소 범위에 포함한다.
- 포기한 것: 초기부터 managed Postgres, managed Redis, cloud deploy, full CI/CD, observability stack을 모두 갖추는 것.
- 재검토 트리거: 로컬 네트워크 불안정, 전원/하드웨어 장애, 백업 신뢰도 부족, 외부 HTTPS/DNS 운영 부담, 다중 사용자 트래픽, uptime 요구, 원격 접근과 배포 자동화 필요가 반복될 때.
- 이전 원칙: 한 번에 전체 클라우드 이전을 하지 않는다. 먼저 web, 그 다음 DB, 그 다음 cache, 그 다음 worker/job 순서로 병목과 장애 증거가 있는 부분만 떼어낸다.

### D-026 — Runtime contract validation은 Zod를 표준으로 둔다

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: 외부 provider 응답, cache JSON, DB repository DTO, 화면 view DTO가 늘어나면서 TypeScript 타입만으로는 런타임 경계의 신뢰를 보장할 수 없다.
- 선택지: 수동 type guard 유지 / Zod 표준화 / Valibot 등 대체 schema library 검토
- 결정: 패키지 public DTO, source parser 출력, cache serialization, Server Action·Route Handler 입력은 Zod schema를 정본으로 둔다. TypeScript 타입은 가능하면 `z.infer`로 schema에서 파생한다.
- 선택 이유: Zod는 TypeScript 친화성이 높고, 현재 프로젝트 규모에서 사람이 읽는 contract 문서와 런타임 검증을 한 곳에 둘 수 있다.
- 포기한 것: 모든 기존 parser를 한 번에 재작성하는 것. 기존 SEC/OpenDART/XML parser는 후속 작업에서 경계별로 전환한다.
- 재검토 트리거: schema parse가 hot path 병목으로 측정될 때, OpenAPI/JSON Schema 생성이 주 계약이 될 때, 더 작은 runtime validator가 명확한 이점을 보일 때.
- 검증 방법: 새 contract는 schema export와 `z.infer` 타입을 함께 제공하고, 외부/cache 경계 테스트에서 invalid payload가 실패 상태로 변환되는지 확인한다.

### D-027 — KRX 수급 수집은 서버 job 전용 저빈도 adapter로 제한한다

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: pykrx 최신 로그인 세션으로 KOSPI 투자자별 일별 수급 availability가 확인됐다. 다만 source가 Python 기반 KRX scraping이므로 사용자 트래픽과 결합하면 차단과 운영 리스크가 커진다.
- 선택지: 웹 요청에서 직접 조회 / Next.js 서버 cache live slice / 독립 job이 수집하고 웹은 DB만 조회
- 결정: KRX 수급 데이터는 Python 기반 source adapter를 독립 job에서만 호출한다. 웹 RSC, Server Action, Route Handler, Client Component는 KRX나 pykrx를 직접 호출하지 않고 Postgres repository만 읽는다.
- 선택 이유: 수집 트래픽을 장마감 이후 저빈도 batch로 제한할 수 있고, 실패·지연·결측을 job run으로 기록할 수 있다. 외부 source 변경 시 web UI와 domain 계약을 유지한 채 adapter만 교체할 수 있다.
- 경계: 기본 수집은 KOSPI 일별 시장 수급부터 시작한다. `순매수`, `매수`, `매도`를 각각 가져와 Postgres에 idempotent upsert한다. `기관합계`는 source 원천 컬럼이 아니라 기관 하위 컬럼 합산으로 계산한다. backfill은 날짜 범위와 sleep/throttle을 명시한 command로만 수행한다.
- 포기한 것: 사용자 요청마다 pykrx를 호출하는 실시간 화면, 브라우저 직접 KRX 호출, 원천 HTML/JSON 전체 저장.
- 재검토 트리거: KRX login/session 정책 변경, rate limit 또는 blocking 발생, 다중 market/backfill 처리량 증가, vendor source 전환, queue 필요성이 확인될 때.
- 검증 방법: source parser unit test, repository upsert test, job idempotency test, 실패 응답의 job run 기록, 수동 smoke에서 요청 수와 날짜 범위를 출력한다.

### D-028 — 초기 scheduler는 단일 컨테이너와 실행 기록까지만 직접 구현한다

- 날짜: 2026-07-09
- 상태: 채택
- 맥락: Local Production Compose에 `market-strip-warmer`와 `investor-flow-ingester`가 별도 컨테이너로 추가되면서, 앞으로 job이 늘어날수록 컨테이너·로그·운영 확인 지점이 job 수만큼 증가할 위험이 생겼다. 동시에 지금 단계의 job은 저빈도 수집과 cache warmup 중심이라 durable queue, worker pool, priority queue를 직접 만들 필요는 아직 없다.
- 선택지: job별 컨테이너 유지 / 단일 scheduler 컨테이너와 얇은 실행 기록 직접 구현 / pg-boss 즉시 도입 / BullMQ 즉시 도입
- 결정: 초기 운영은 단일 `scheduler` 컨테이너가 코드 기반 job registry를 읽고 due job을 순차 실행하는 구조로 정리한다. DB에는 pending queue를 만들지 않고 `job_runs`와 `job_status` 같은 실행 결과와 최신 상태만 저장한다. 같은 job 중복 실행은 PostgreSQL advisory lock으로 막고, 여러 job이 같은 tick에 due 되면 메모리 배열에서 priority 순으로 순차 실행한다. 반복 background 작업은 저장 backend가 Postgres든 Valkey든 scheduler registry에 등록하고, job profile에 domain, category, source, storage, cadence, freshness policy를 명시한다.
- 선택 이유: 하나의 로그 표면과 실행기로 운영 복잡도를 낮추면서, scheduler·lock·idempotency·실행 이력의 기본 문제를 직접 경험할 수 있다. Postgres MVCC와 짧은 upsert transaction을 전제로 하면 현재 읽기 요청과 저빈도 job 쓰기 부하는 충돌 가능성이 낮다. pg-boss는 이 경험 뒤에 retry/backoff, durable queue, dead letter, dashboard가 실제로 필요해질 때 비교 학습과 이행 대상으로 남긴다.
- 포기한 것: 이번 단계에서 직접 queue table, missed-run replay, worker pool, retry/backoff engine, dead letter queue, dashboard를 구현하지 않는다. pg-boss나 BullMQ도 즉시 도입하지 않는다.
- 재검토 트리거: job별 retry/backoff가 달라짐, 실패 job 수동 재실행이 필요함, 여러 worker가 같은 queue를 나눠 처리해야 함, missed run 보정이 필요함, dead letter가 필요함, job 상태 dashboard가 필요함, advisory lock과 수동 상태 관리가 지저분해짐.
- 다음 이행 후보: PostgreSQL 중심 운영을 유지하면서 queue 기능이 필요해지면 pg-boss를 먼저 검토한다. Redis 기반 고처리량 병렬 queue가 필요하다는 증거가 생기기 전까지 BullMQ는 장기 분기점으로 둔다.

### D-029 — KOSDAQ 수급은 KOSPI와 같은 profile의 시장별 job으로 확장한다

- 날짜: 2026-07-10
- 상태: 채택
- 맥락: `/investor-flows` V0는 KOSPI 수급을 먼저 구현했고, pykrx/provider-independent DTO와 DB repository contract는 이미 `KOSPI | KOSDAQ` 시장을 구분한다. KOSDAQ 화면 탭을 추가하면 저장 데이터 갱신도 KOSPI를 대체하지 않고 병행되어야 한다.
- 선택지: 단일 scheduler env로 한 시장만 선택 / KOSPI와 KOSDAQ을 별도 scheduler job으로 등록 / 시장별 별도 컨테이너 실행
- 결정: scheduler는 `INVESTOR_FLOW_INGEST_MARKETS=KOSPI,KOSDAQ` 같은 market 목록을 읽어 `investor-flows:ingest-kospi`, `investor-flows:ingest-kosdaq` 시장별 job을 같은 profile로 등록한다.
- 선택 이유: KRX source 호출은 D-027의 서버 job 전용 저빈도 guardrail 안에 남기면서, KOSPI와 KOSDAQ의 실행 기록·실패·processed count를 job 이름과 metadata로 분리할 수 있다.
- 포기한 것: 한 job이 여러 시장을 한 번에 처리해 부분 실패 경계를 흐리는 방식, 같은 scheduler 기능을 위해 컨테이너를 시장별로 늘리는 방식.
- 재검토 트리거: 시장 수가 늘어 동일 tick의 source 요청량이 문제가 되거나, 시장별 run time·retry/backoff·throttle 정책이 달라질 때.

### D-030 — 시장 수급 및 내부자 거래 화면 디자인과 금융 색상 시스템 통합

- 날짜: 2026-07-11
- 상태: 채택
- 맥락: 시장 수급 차트의 주체(개인, 외인, 기관) 식별력을 뚜렷하게 유지하면서도, 수급의 방향성(순매수/순매도)을 나타내는 금융 색상(up/down)이 차트 문법을 방해하지 않아야 한다.
- 선택지:
  1. 하단 요약 정보를 별도 카드와 듀얼 게이지 바 없이 차트 부속 행 구조로 표시
  2. 차트 막대를 순매수/순매도 상태색(up/down) 또는 투명도로 통일
  3. 하단 요약을 투자자별 카드와 매수/매도 비율 게이지로 표시
- 결정:
  - 선택지 1을 채택한다.
  - 차트 막대는 명확한 주체별 고유색으로 보존하고, 하단 요약은 같은 주체 swatch를 쓰는 행 단위 band로 차트 아래에 붙인다.
  - 하단 요약은 주체 swatch만 색상으로 구분하고, 순매수 부호와 금액, 매수/매도/거래대금은 모두 중립 텍스트로 표시한다.
  - globals.css에 테마 토큰을 추가하고, 내부자 매수·매도 거래 탭의 destructive/success 클래스 또한 새로운 up/down 전역 토큰으로 통일한다.
  - Recharts SVG의 CSS 변수 미평가 한계를 극복하기 위해, 차트 컴포넌트 런타임에 getComputedStyle 및 MutationObserver를 사용해 실시간으로 테마 헥사를 파싱하여 Recharts에 바인딩한다.
  - 다크모드에서 개인 막대 시인성을 복구하기 위해, 다크모드 시 개인 막대 색상을 Slate 300(#cbd5e1)으로 자동 스위칭한다.
- 선택 이유:
  - 차트의 핵심 기능인 주체 식별력(개인, 외국인, 기관 간 구분)을 살리면서, 하단 요약이 독립된 위젯처럼 튀지 않고 차트의 부속 정보로 읽힌다.
  - 매수/매도 비율 게이지와 하단 요약의 방향색을 제거하면 주체색과 방향색의 의미 충돌이 줄어든다.
  - 하드코딩된 모든 헥사코드를 제거하여 globals.css 한 곳에서만 디자인을 제어하는 SSoT 구조가 달성된다.
- 포기한 것:
  - 하단 요약을 카드형 위젯으로 강조하는 것, 매수/매도 비율 게이지를 기본 화면에 함께 노출하는 것, 차트 막대를 흑백/무채색으로 통일하는 것.
- 재검토 트리거:
  - 다중 시장 테마 추가 또는 차트 주체 정의가 변경될 때.

### D-031 — 호르무즈 AIS 최신 위치는 Valkey cache, 장기 비교는 summary/rollup만 저장한다

- 날짜: 2026-07-11
- 상태: 채택
- 맥락: `/hormuz-live`는 90초 안팎의 최신 선박 위치 표시가 필요하지만, 선박별 상세 좌표를 90초마다 PostgreSQL에 장기 저장하면 row 수와 backup/index 비용이 커진다. 또한 AISStream 같은 source는 브라우저 직접 호출 시 API key 노출과 CORS/throttling 문제가 생긴다.
- 선택지: 브라우저 직접 AIS source 호출 / Next.js request path에서 외부 source 호출 / scheduler가 source를 수집하고 latest snapshot은 Valkey, DB는 summary/rollup 저장 / 상세 vessel row 장기 저장
- 결정: AIS source 호출은 `packages/jobs` scheduler/CLI에서만 수행한다. latest vessel snapshot은 Valkey `hormuz-live:latest-snapshot:v1`에 TTL cache로 저장하고, web RSC와 API route는 이 cache만 읽는다. PostgreSQL에는 `hormuz_ais_summaries`, `hormuz_ais_hourly_rollups`, `hormuz_ais_source_runs`만 저장하며 상세 vessel row 저장은 production 기본값에서 제외한다.
- 선택 이유: 사용자 수와 외부 AIS source 호출 수를 분리하고, 집 서버에서도 저장 부하를 작게 유지할 수 있다. 30분 summary와 1시간 rollup은 평소 대비 비교에 충분한 최소 근거를 남기면서 상세 항적 보관 책임을 피한다.
- 포기한 것: 사용자별 WebSocket, request-time external AIS fetch, AIS 원천 payload 전체 재배포, 상세 선박 위치 장기 보존, MarineTraffic/VesselFinder scraping.
- 재검토 트리거: 무료 AIS coverage가 불안정해 source를 바꿔야 할 때, 평소 대비 비교에 summary/rollup만으로 부족하다는 증거가 생길 때, 사고 재현 목적의 상세 항적 보관이 제품 요구로 승격될 때, scheduler retry/backoff가 현재 단일 컨테이너 구조로 감당되지 않을 때.

## 새 결정 템플릿

```md
## D-NNN — 제목

- 날짜:
- 상태: 제안 / 채택 / 보류 / 제외 / 대체됨
- 맥락:
- 선택지:
- 결정:
- 선택 이유:
- 포기한 것:
- 재검토 트리거:
```
