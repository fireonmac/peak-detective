# 시스템 기준

이 문서는 고점탐정의 **승인된 목표 구조, 코드 경계, 데이터 흐름, 저장 모델, 품질·운영 기준**의 정본입니다. 실제 구현이 시작된 항목의 세부 버전·명령·타입 이름은 코드와 설정 파일을 정본으로 삼고, 이 문서는 경계와 의도를 설명합니다.

## 기술 기준선

| 영역 | 결정 |
|---|---|
| 웹 | Next.js App Router, React, TypeScript |
| 제품 전략 | 모바일 우선 반응형 Web + PWA |
| 패키지 관리 | PNPM Workspaces |
| 데이터베이스 | PostgreSQL |
| ORM | Drizzle ORM |
| Runtime contract validation | Zod |
| 테스트 러너 | Vitest |
| 초기 런타임 | Next.js 단일 런타임 |
| 읽기 | RSC → Application Service → Repository → DB |
| 웹 변경 작업 | Server Actions → Application Service |
| HTTP | 필요한 엔드포인트만 Route Handlers |
| 데이터 수집 | 사용자 요청과 분리된 Job |
| 보류 | React Native, Hono, Turborepo, Queue |

정확한 버전은 구현 후 루트 `package.json`을 정본으로 삼는다.

## 설계 원칙

1. 물리적 분리는 늦게 하되 논리적 경계는 처음부터 둔다.
2. 제품 요구가 없는 인프라는 도입하지 않는다.
3. 예측 정확도 주장보다 계산 재현성과 설명 가능성을 우선한다.
4. 지연·결측·실패는 예외가 아니라 도메인 상태다.
5. 웹과 미래 네이티브 UI를 억지로 공유하지 않는다.
6. 사용자 요청 중에 외부 금융 데이터를 수집하거나 점수를 계산하지 않는다.

## 초기 시스템 구조

```mermaid
flowchart LR
    B["Web / PWA"] --> N["Next.js"]
    N --> R["RSC / Server Actions"]
    R --> A["Application Services"]
    A --> D["Domain"]
    A --> P["Repository Interfaces"]
    P --> DR["Drizzle Repositories"]
    DR --> DB["PostgreSQL"]
    S["Scheduler"] --> J["Ingestion / Scoring Jobs"]
    J --> A
```

페이지 컴포넌트와 Server Action 안에 Drizzle 쿼리나 점수 계산을 직접 작성하지 않는다. RSC는 내부 Route Handler를 HTTP로 다시 호출하지 않고 Application Service를 직접 호출한다.

## 저장소 구조

```text
apps/
└── web/                 # Next.js Web/PWA

packages/
├── core/                # domain + application
├── db/                  # schema, repository, migrations
├── jobs/                # ingestion, scoring, backfill, notification
├── market-baselines/    # 시장 기준선 provider contract와 정규화
├── insider-trades/      # SEC Form 4 parser contract와 내부자 거래 정규화
├── task-runner/         # 순차·제한 실행 primitive
├── design-tokens/
├── eslint-config/
└── typescript-config/
```

의존성 방향:

```text
web ───────┐
jobs ──────┼→ core ← db
market-baselines ─┘
```

- `core`는 React, Next.js, Drizzle에 의존하지 않는다.
- `db`가 `core`의 Repository interface를 구현한다.
- 초기 지표 관측 저장소 계약은 `IndicatorObservationRepository`다. 이 이름은 provider 응답 전체나 최종 점수가 아니라, 저장된 `indicator_observations` 레코드를 읽고 쓰는 통로임을 드러낸다.
- `web`과 `jobs`가 Application Service를 사용한다.
- `market-baselines`는 시장 기준선 provider 응답을 provider 독립 DTO와 실패 상태로 정규화한다.
- `insider-trades`는 SEC Ownership XML을 provider 독립 내부자 거래 DTO와 적격·제외 상태로 정규화한다.
- source normalization 패키지는 `web`이나 `db`에 직접 의존하지 않고, Job이나 test harness가 호출하는 교체 가능한 경계로 둔다.
- public DTO, source parser 출력, cache JSON처럼 패키지 경계를 넘는 contract는 Zod schema를 정본으로 두고 TypeScript 타입은 schema에서 파생한다.
- `task-runner`는 source 수집의 순차·제한 실행처럼 도메인과 저장소에 의존하지 않는 작은 task execution primitive만 소유한다.
- 디자인 토큰은 공유할 수 있지만 플랫폼 UI 전체는 공유하지 않는다.

### 패키지 경계 선택 원칙

새 패키지 이름은 파일 종류가 아니라 책임을 말해야 한다. `contracts`, `types`, `utils`처럼 “무엇에 쓰는지”가 빠진 이름은 피한다.

도메인 무관 helper가 여러 패키지에서 반복될 때도 `utils` 같은 잡동사니 패키지를 만들지 않는다. 책임이 분명한 경우에만 `task-runner`처럼 실제 실행 책임을 말하는 패키지로 제한한다.

예를 들어 시장 기준선 provider 교체 계약은 `contracts` 패키지가 아니라 `market-baselines` 패키지 안에 둔다. 반대로 여러 기능이 함께 쓰는 공개 API 버전 계약이 생기면 그때 독립 `contracts` 패키지를 검토한다.

SEC Form 4 parser 계약은 `contracts`나 `sec` 같은 범용 패키지가 아니라 `insider-trades` 패키지 안에 둔다. 이름은 원천 파일 형식이 아니라 제품이 보존하려는 책임, 즉 내부자 거래 단서 정규화를 말해야 한다.

## 웹 경계

### Server Components

- 시장 단서 관찰 surface와 초기 지표
- 필요성이 확인된 사건일지의 초기 데이터
- 인간지표 상세
- 방법론과 출처

### Client Components

- 인터랙티브 차트
- 종목·기간 필터와 URL 상태
- 날짜 hover·touch 탐색
- PWA 설치와 알림 UX

### Server Actions

웹 전용 mutation에 사용한다. 입력 검증, 인증·인가, Application Service 호출까지만 담당하며 제품 API의 장기 계약으로 사용하지 않는다.

### Route Handlers

외부 HTTP 경계가 실제로 필요한 webhook, health check, push endpoint, 공유 이미지 등에만 사용한다.

## 데이터 모델

초기 핵심 테이블:

```text
market_instruments
market_bars
source_filings
insider_transactions
indicator_definitions
indicator_observations
methodology_versions
score_snapshots
score_components
market_events
human_signals
job_runs
```

확장 시 추가:

```text
users
watchlists
push_subscriptions
notification_deliveries
```

핵심 레코드가 표현해야 하는 정보:

| 레코드 | 필수 정보 |
|---|---|
| 시장 기준선 봉 | 상품·출처·주기·시가·고가·저가·종가·거래량·기간 시작과 종료·저장 시각·상태 |
| 원천 공시 | 출처·issuer CIK·accession number·form·제출·접수 시각·원문 URL·원문 hash·수정 대상·현재 버전 여부·파싱 상태 |
| 내부자 거래 | 공시·reporting owner CIK·관계·거래 코드·일자·수량·가격·취득/처분·거래 후 보유량·직접/간접 소유·10b5-1·각주 참조 |
| 시장 지표 관측 | 지표·시장·출처·원본 값·정규화 점수·관측 시각·저장 시각·상태 |
| 점수 스냅샷 | 거래일·총점·구간·요약·방법론 버전·데이터 완전성 |
| 점수 구성요소 | 스냅샷·지표 관측·정규화 값·가중치·포함 여부와 제외 이유 |
| 시장 사건 | 날짜·유형·연결된 지표·설명·중요도 |
| 인간지표 | 제목·발췌·출처·종목·감정 태그·관측 시각·당시 가격·검수 상태 |
| Job 실행 | 종류·대상 기간·시작·종료·상태·처리량·오류 요약 |

원천 데이터와 계산 결과를 분리한다.

```text
market_bars              가격·환율 등 시장 기준선 원천 시계열
source_filings           SEC 제출 단위 원천 문서와 파싱 증거
insider_transactions     Form 4에서 정규화한 거래 행
indicator_observations   원천·정규화 관측값
score_snapshots          특정 시점의 최종 점수
score_components         계산에 포함된 구성요소
methodology_versions     공식과 가중치 버전
```

점수 스냅샷은 사용자가 승인한 최소 지표가 생긴 뒤에만 구현한다. 구현할 경우 계산 시각, 방법론 버전, 포함·제외 구성요소, 데이터 완전성을 저장해 특정 날짜 결과를 재현할 수 있게 한다.

시간 원칙:

- 관측 시각과 저장 시각을 분리한다.
- 거래일과 timestamp를 구분한다.
- 소스가 제공한 원본 시각을 보존한다.
- DB 저장 기준을 명시하고 사용자 표시 시 `Asia/Seoul`로 변환한다.
- 시장별 거래 calendar와 timezone을 상품 metadata로 관리한다.
- 거래소 상품의 일간 변화는 마지막 완료 거래일 종가끼리, 24시간 자산은 명시한 일일 경계끼리 비교한다.
- 서로 다른 시장의 값에 하나의 공통 `현재` 시각이 있다고 가정하지 않는다.

### 시장 기준선 조회 계약

홈 기준선 DTO는 상품 식별자, 표시 이름, 현재 값과 단위, 비교 기준 값, 변화량·변화율, sparkline, 관측 시각, 시장 상태와 신선도 상태를 제공한다. 원천 provider의 응답 타입이나 symbol을 UI에 직접 노출하지 않는다.

가격 원값과 자체 해석을 구분하며, 공급자의 외부 표시·파생 데이터·과거 데이터 보관 조건을 source metadata에 기록한다. 기준선 하나의 실패는 다른 기준선과 과열 단서 조회를 막지 않는다.

### 내부자 매도 레이더 계약

SEC 제출 목록에서 Form 4와 Form 4/A를 증분 탐색하고 Ownership XML을 원천으로 사용한다. `accession_number`를 공시 중복 방지 키로, 공시·reporting owner·거래 행 식별값을 정규화 거래의 중복 방지 기준으로 삼는다. 수정 공시는 원본을 삭제하지 않고 `amends_accession_number`와 현재 버전 여부를 기록한다. 원본과 수정본을 결정적으로 연결하지 못하면 둘 다 집계에서 제외하고 검수 상태로 남기며, 집계에는 현재 유효한 버전의 거래만 포함한다.

v0 수집 대상은 NVIDIA, AMD, Broadcom, Micron, Intel의 issuer CIK다. 수집 Job은 SEC `data.sec.gov/submissions/CIK##########.json`에서 회사별 최근 제출 이력을 읽고, `form`이 `4` 또는 `4/A`인 제출만 후보로 삼는다. 제출 상세와 원문은 `/Archives/edgar/data/{issuer_cik}/{accession_number_without_dashes}/` 하위 문서에서 가져오며, 파싱 정본은 Ownership XML이다. HTML index나 전체 filing text는 XML 문서 위치 확인과 감사 링크 보존에만 사용한다.

SEC 접근 경계는 SEC의 [Accessing EDGAR Data](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data)와 [EDGAR Application Programming Interfaces](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) 문서를 기준으로 둔다.

- 인증이나 API key가 필요 없는 공개 EDGAR 데이터만 사용한다.
- 요청마다 제품명과 연락처가 포함된 `User-Agent`를 보낸다.
- SEC Fair Access 기준인 초당 최대 10회 요청보다 낮은 Job 내부 rate limit를 적용한다.
- 사용자 요청 중 SEC를 직접 호출하지 않고, 증분 수집 Job이 PostgreSQL에 저장한 값만 RSC가 조회한다.
- 회사 ticker와 CIK 연결은 SEC 제공 파일을 초기 seed로 사용하되, 정확성·범위 보장이 없으므로 v0 대상 5개 issuer는 fixture와 검수 목록으로 고정한다.

초기 적격 매도는 non-derivative 보통주의 거래 코드 `S`, 처분 코드 `D`, 유효한 수량과 가격이 있는 행이다. SEC의 `S`는 공개시장 또는 사적 매도를 함께 뜻하므로 추가 근거 없이 공개시장 거래로 분류하지 않는다. `F` 세금 원천징수, `A` 보상, `G` 증여, `M` 행사 등은 원천에는 보존하되 적격 매도 합계에서 제외한다. 같은 공시에서 `M` 뒤 `S`가 이어지면 행사 후 매도 맥락으로 표시하되 의도를 추론하지 않는다.

문서 수준 `aff10b5One`과 거래 행의 각주 참조를 함께 보존해 각 거래의 `planned_status`를 `yes`, `no`, `unknown`으로 파생한다. 혼합 공시나 각주 연결이 불명확하면 `unknown`으로 두며 form-level checkbox만으로 모든 행을 예정 거래라고 단정하지 않는다. officer·director의 거래를 본문 집계로 사용하고 10% owner만 해당하는 보고자는 별도 유형으로 표시한다.

초기 계산 입력:

- 최근 30일 적격 매도 금액·건수와 고유 매도자 수
- issuer별 과거 적격 매도 분포와 비교한 상대적 크기
- 10b5-1 예정 거래 비중과 행사 후 매도 맥락
- 같은 기간 내부자 매수 코드 `P`
- 각 거래일 기준 52주 고점 거리·직전 30일 수익률과 현재 가격 맥락

보유지분 대비 매도 비율은 v0 입력에서 제외한다. 직접·간접 소유와 여러 보유 주체를 결정적으로 연결하는 규칙과 fixture가 생긴 뒤에만 추가하며, 단순히 매도 수량을 Form 4의 모든 거래 후 보유량으로 나누지 않는다.

### OpenDART 임원·주요주주 소유보고 계약

한국 반도체 전광판 v0는 scheduler가 OpenDART 지분공시 종합정보의 `elestock.json`에서 수집해 PostgreSQL에 저장한 row를 사용한다. 대상은 삼성전자와 SK하이닉스의 고유번호이며, 사용자 요청 중 OpenDART를 직접 호출하지 않는다.

OpenDART `elestock` 응답은 임원·주요주주 특정증권등 소유상황보고서에서 추출된 정보다. 전광판 행은 다음 필드를 사용한다.

- 접수번호와 접수일자
- 회사 고유번호와 회사명
- 보고자, 등기 여부, 직위, 주요주주 관계
- 특정증권등 소유 수
- 특정증권등 소유 증감 수와 증감 비율

소유 증감은 내부자·주요주주의 포지션 변화 흐름으로 읽는다. 전광판의 1차 스캔 언어는 SEC Form 4와 맞춰 한국 행도 `매수`, `매도`, `변동 없음`으로 표시하되, OpenDART만으로 실제 장내 체결 방식까지 단정하지는 않는다.

## 데이터 수집과 계산

```mermaid
flowchart LR
    S["Scheduler"] --> I["Ingestion Job"]
    I --> O["Indicator Observations"]
    O --> C["Scoring Job"]
    C --> DB["Score Snapshots"]
    DB --> RSC["Next.js RSC"]
```

Job 종류:

- `ingest-market-baselines`
- `normalize-indicators`
- `calculate-score-snapshots`
- `backfill-range`
- `detect-market-events`
- `send-push-notifications`

모든 Job은 idempotency, 실행별 `job_runs`, 소스별 재시도와 backoff, 부분 성공 기록, 특정 날짜 재실행, 수동 backfill, 데이터 품질 검사를 지원해야 한다.

### 외부 소스 수집과 조회 경계

사용자 요청에서 SEC EDGAR나 시장 데이터 provider를 직접 호출하지 않는다. 외부 소스의 요청 제한과 화면 응답시간은 서로 다른 문제로 취급한다. 예를 들어 SEC EDGAR의 현재 Fair Access 기준인 초당 최대 10회 요청은 수집 Job이 지켜야 할 upstream 정책이지, 사용자 화면의 응답시간 계약이 아니다.

사용자 화면은 수집 Job이 저장한 지표 관측값을 DB에서 조회한다. 이 완충층은 같은 화면을 여러 사용자가 보더라도 외부 provider 호출이 선형으로 늘지 않게 하며, 요금·쿼터·rate limit·provider 장애를 Job 경계에서 통제하게 한다.

예외: D-023에 따라 SEC 내부자 매도 전광판 V0는 제품 감각 검증을 위해 Next.js 서버에서 SEC EDGAR를 읽고 15분 프로세스 캐시로 표시한다. 이 경로는 공개 배포와 반복 트래픽 전 임시 경로이며, 이후 `ingest-insider-trades` Job과 PostgreSQL 조회 모델로 되돌린다.

```mermaid
flowchart LR
    E["SEC EDGAR·시장 provider"] --> J["증분 수집 Job"]
    J --> R["원천·정규화 레코드"]
    R --> P["PostgreSQL 조회 모델"]
    P --> A["Application Service"]
    A --> U["RSC·UI"]
```

초기 원칙:

- 수집 Job은 명시적인 `User-Agent`, 소스별 rate limit, 재시도와 backoff를 적용한다.
- accession number나 provider 관측 식별자를 기준으로 새 데이터만 증분 수집하고 중복 저장을 막는다.
- 원천 응답 또는 재처리에 필요한 필드를 보존하고, 화면은 정규화된 DB 레코드만 조회한다.
- PostgreSQL을 영속 캐시이자 애플리케이션 조회 정본으로 사용한다.
- 외부 소스가 실패해도 마지막 정상 관측값과 `delayed`, `stale`, `failed` 상태를 제공한다.
- 새 데이터가 없는 상태와 수집 실패를 구분한다. 예를 들어 `새로운 내부자 매도 없음`은 정상 결과이며 오류가 아니다.

확장 순서:

1. 초기에는 PostgreSQL 조회와 Next.js의 제한적인 서버 캐시만 사용한다.
2. Job 완료 후 관련 종목·화면 경로만 무효화한다.
3. 실제 조회 부하나 반복 계산이 병목으로 측정되면 materialized view 또는 사전 계산 snapshot을 추가한다.
4. 다중 인스턴스 간 공유 캐시, 높은 읽기 부하, 짧은 TTL 데이터가 필요할 때만 Redis 같은 별도 캐시를 도입한다.
5. 외부 요청 동시성, 독립 재시도와 처리량 제어가 command 기반 Job의 한계를 넘을 때 Queue로 전환한다.

캐시는 원천의 이용 조건, 관측 시각과 신선도 표시를 지우지 않으며 데이터 영구 보관이 허용된다는 뜻으로 해석하지 않는다.

## 데이터 신선도와 캐시

- DB는 동일 관측값의 중복을 제약조건으로 방지한다.
- 서버 캐시는 소스 갱신 주기보다 오래 유지하지 않는다.
- Job 완료 후 필요한 경로만 무효화한다.
- 클라이언트 캐시는 인터랙션에 필요한 범위에서만 사용한다.
- PWA는 정적 자산과 마지막 정상 스냅샷을 캐시하되 오래된 데이터를 최신처럼 보이지 않는다.

구체적인 사용자 표현은 [데이터 신뢰도 표현](design.md#데이터-신뢰도-표현)을 따른다.

## Migration

- Drizzle migration을 Git에 포함한다.
- 앱 시작 시 자동 migration하지 않는다.
- 배포 단계에서 명시적으로 실행한다.
- 위험한 변경은 expand → migrate → contract 순서로 진행한다.
- 대규모 backfill은 schema migration과 분리한다.
- 개발·테스트·운영 모두 PostgreSQL을 사용한다.

## PWA와 알림

- 정적 자산, 오프라인 문서 fallback, 마지막 정상 스냅샷만 선택적으로 캐시한다.
- 업데이트 준비 상태를 알리고 사용자가 적용 시점을 선택하게 한다.
- 알림 권한은 기능 가치를 설명한 후 사용자 제스처로 요청한다.
- subscription 갱신·삭제와 중복 발송 방지를 지원한다.
- 알림 클릭은 정확한 사건 또는 지표로 deep link한다.

## 보안

- 환경변수는 시작 시 런타임 스키마로 검증한다.
- 서버 전용 모듈을 클라이언트 번들에서 보호한다.
- 모든 Server Action에서 입력 검증과 필요한 인증·인가를 수행한다.
- Route Handler의 입력도 런타임 검증한다.
- 민감 정보와 subscription을 로그에 남기지 않는다.
- 공개 endpoint의 rate limit과 보안 헤더를 검토한다.
- 커뮤니티 도입 시 신고, 제재, 감사 로그를 추가한다.

## 테스트 기준

단위, 통합, 패키지 테스트는 Vitest로 실행한다. Repository integration은 테스트 러너와 무관하게 실제 PostgreSQL을 사용하며 SQLite나 in-memory 대역으로 대체하지 않는다.

| 계층 | 핵심 검증 |
|---|---|
| Domain unit | 정규화, 방향 반전, 결측치, 가중치, 신선도, 계산 버전 |
| Repository integration | 실제 PostgreSQL 기간 조회, upsert, 제약조건, transaction, migration |
| Component | 지연·결측·오류 UI, 키보드 탐색, 위험 단계, 모바일 레이아웃 |
| E2E | 홈 → 사건 선택 → 차트 동기화, 관심 종목, 알림, 오프라인 |
| Job | 중복 실행, 부분 실패, 기존 데이터, backfill, 잘못된 응답 |

## 관측과 운영 기준

측정할 기술 지표:

- 페이지 응답과 차트 렌더링 시간
- Job 성공률·실행 시간과 외부 소스별 오류율
- 마지막 정상 수집 시각과 데이터 완전성
- Push 성공·실패율과 서버 오류율

관리자 화면은 소스별 최신 수집 시각, 실패 Job, 특정 날짜 재실행, 지표 포함·제외, 계산 버전, 인간지표 등록·숨김을 제공한다.

실제 실행·배포·백업 절차는 첫 세로 슬라이스 후 운영 문서와 실행 스크립트를 정본으로 분리한다.

## 확장 경계

- Hono: React Native 또는 독립 클라이언트가 Application Service를 공유할 때
- Hono RPC: 내부 TypeScript 클라이언트 계약이 필요할 때
- OpenAPI: 외부 또는 비 TypeScript 소비자가 생길 때
- Turborepo: 실행 앱이 둘 이상이거나 CI 작업 중복이 측정될 때
- Queue: Job 중첩, 독립 재시도, 처리량 제어가 필요할 때
- React Native: PWA로 해결하지 못하는 네이티브 가치가 검증될 때

## 기술 참고 자료

- [Next.js App Router](https://nextjs.org/docs/app)
- [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Backend for Frontend](https://nextjs.org/docs/app/guides/backend-for-frontend)
- [Drizzle ORM](https://orm.drizzle.team/docs/overview)
- [Hono RPC](https://hono.dev/docs/guides/rpc)
- [Expo Monorepos](https://docs.expo.dev/guides/monorepos/)
- [Apple Web Push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)
- [Turborepo Workspaces](https://turborepo.com/repo/docs/handbook/workspaces)
