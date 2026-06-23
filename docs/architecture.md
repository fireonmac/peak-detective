# @architecture — 시스템 기준

이 문서는 고점탐정의 **승인된 목표 구조, 코드 경계, 데이터 흐름, 저장 모델, 품질·운영 기준**의 정본입니다. 아직 실행 가능한 코드가 없으므로 아래 내용은 현재 구현 설명이 아니라 초기 구현 기준선입니다.

- 제품 요구는 [@product](product.md)
- 화면과 상태 표현은 [@design](design.md)
- 선택 이유와 재검토 조건은 [@decisions](decisions.md)
- 작업 순서는 [@playbook](playbook.md)

## 기술 기준선

| 영역 | 결정 |
|---|---|
| 웹 | Next.js App Router, React, TypeScript |
| 제품 전략 | 모바일 우선 반응형 Web + PWA |
| 패키지 관리 | PNPM Workspaces |
| 데이터베이스 | PostgreSQL |
| ORM | Drizzle ORM |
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
├── contracts/           # DTO와 런타임 스키마
├── design-tokens/
├── eslint-config/
└── typescript-config/
```

의존성 방향:

```text
web ───────┐
jobs ──────┼→ core ← db
contracts ─┘
```

- `core`는 React, Next.js, Drizzle에 의존하지 않는다.
- `db`가 `core`의 Repository interface를 구현한다.
- `web`과 `jobs`가 Application Service를 사용한다.
- `contracts`는 외부 경계 DTO와 런타임 검증만 담당한다.
- 디자인 토큰은 공유할 수 있지만 플랫폼 UI 전체는 공유하지 않는다.

## 웹 경계

### Server Components

- 오늘의 수사 현황과 초기 지표
- 사건일지의 초기 데이터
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
| 시장 지표 관측 | 지표·시장·출처·원본 값·정규화 점수·관측 시각·저장 시각·상태 |
| 점수 스냅샷 | 거래일·총점·구간·요약·방법론 버전·데이터 완전성 |
| 점수 구성요소 | 스냅샷·지표 관측·정규화 값·가중치·포함 여부와 제외 이유 |
| 시장 사건 | 날짜·유형·연결된 지표·설명·중요도 |
| 인간지표 | 제목·발췌·출처·종목·감정 태그·관측 시각·당시 가격·검수 상태 |
| Job 실행 | 종류·대상 기간·시작·종료·상태·처리량·오류 요약 |

원천 데이터와 계산 결과를 분리한다.

```text
market_bars              가격·환율 등 시장 기준선 원천 시계열
indicator_observations   원천·정규화 관측값
score_snapshots          특정 시점의 최종 점수
score_components         계산에 포함된 구성요소
methodology_versions     공식과 가중치 버전
```

각 점수 스냅샷에는 계산 시각, 방법론 버전, 포함·제외 구성요소, 데이터 완전성을 저장해 특정 날짜 결과를 재현할 수 있게 한다.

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

- `ingest-market-data`
- `normalize-indicators`
- `calculate-score-snapshots`
- `backfill-range`
- `detect-market-events`
- `send-push-notifications`

모든 Job은 idempotency, 실행별 `job_runs`, 소스별 재시도와 backoff, 부분 성공 기록, 특정 날짜 재실행, 수동 backfill, 데이터 품질 검사를 지원해야 한다.

## 데이터 신선도와 캐시

- DB는 동일 관측값의 중복을 제약조건으로 방지한다.
- 서버 캐시는 소스 갱신 주기보다 오래 유지하지 않는다.
- Job 완료 후 필요한 경로만 무효화한다.
- 클라이언트 캐시는 인터랙션에 필요한 범위에서만 사용한다.
- PWA는 정적 자산과 마지막 정상 스냅샷을 캐시하되 오래된 데이터를 최신처럼 보이지 않는다.

구체적인 사용자 표현은 [@design의 데이터 상태 모델](design.md#데이터-상태-모델)을 따른다.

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

실제 실행·배포·백업 절차는 첫 세로 슬라이스 후 `@operations` 문서와 실행 스크립트를 정본으로 분리한다.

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
