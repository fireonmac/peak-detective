# 고점탐정 마스터 기술 문서

> **문서 역할:** 구현 전 승인된 목표 아키텍처와 기술 기준의 정본(SSoT)입니다. 아직 실제 구현 구조를 설명하는 문서가 아닙니다. 빠른 개요는 [기술 요약](peak-detective-technical-summary.md), 결정 배경은 [기술 결정 저널](peak-detective-technical-decision-journal.md), 전체 구조는 [문서 안내](README.md)를 참고하세요.

- 문서 버전: 1.0
- 작성일: 2026-06-23
- 상태: 구현 전 기술 기준선
- 우선 목표: 시니어 프론트엔드 포트폴리오
- 확장 목표: 백엔드 및 프로덕트 엔지니어 역할

---

## 1. 문서 목적

이 문서는 고점탐정의 현재 기술 결정을 하나의 기준선으로 정리한다. 단순한 기술 목록이 아니라 다음 내용을 함께 기록한다.

- 현재 확정한 기술과 선택 이유
- 검토했지만 보류하거나 제외한 대안
- 초기 MVP의 구현 경계
- 서비스 성장에 따른 기술 확장 조건
- 프론트엔드·백엔드·프로덕트 역량을 보여줄 포인트
- 나중에 기술을 추가하더라도 다시 작성하지 않을 핵심 경계

고점탐정은 시장의 가격, 변동성, 레버리지, 수급과 대중 반응을 조합해 시장의 과열·공포 단서를 보여주는 투자심리 보조 지표 서비스다.

---

## 2. Executive Decision Summary

| 영역 | 현재 결정 | 상태 |
|---|---|---|
| 웹 | Next.js App Router | 확정 |
| 웹 전략 | 반응형 Web + PWA | 확정 |
| 모바일 | PWA로 검증 후 필요할 때 React Native | 보류 |
| 모바일 WebView | 사용하지 않음 | 제외 |
| Capacitor | 앱스토어 포장만 필요할 때 재검토 | 보류 |
| 패키지 매니저 | PNPM | 확정 |
| 저장소 | PNPM Workspaces 기반 모노레포 | 확정 |
| Turborepo | 두 번째 독립 앱 또는 CI 병목 발생 시 도입 | 보류 |
| 데이터베이스 | PostgreSQL | 확정 |
| ORM | Drizzle ORM | 확정 |
| 초기 백엔드 런타임 | Next.js 단일 런타임 | 확정 |
| 읽기 | RSC → Application Service → Repository → DB | 확정 |
| 웹 변경 작업 | Server Actions → Application Service | 확정 |
| HTTP 엔드포인트 | 필요한 부분만 Next Route Handlers | 확정 |
| 독립 API | React Native 또는 다중 클라이언트 시 Hono 도입 | 보류 |
| 장기 API 계약 | Hono RPC, 외부 공개 시 OpenAPI 병행 | 계획 |
| 데이터 수집 | 사용자 요청과 분리한 Job | 확정 |
| 커뮤니티 | 반복 방문과 제보 수요 검증 후 개발 | 보류 |

### 최종 초기 구성

```text
Next.js Web/PWA
├── React Server Components
├── Client Components
├── Server Actions
└── 필요한 Route Handlers
        │
        ▼
Application Services
        │
        ▼
Drizzle Repositories
        │
        ▼
PostgreSQL

Scheduled Jobs ────────────────┘
```

---

## 3. 기술 목표와 비목표

### 3.1 목표

1. 서로 다른 갱신 주기와 신뢰도를 가진 데이터를 이해하기 쉽게 보여준다.
2. 지표 점수의 근거와 데이터 신선도를 설명할 수 있다.
3. 데스크톱과 모바일 웹 모두에서 완성도 높은 데이터 탐색 경험을 제공한다.
4. 오프라인·지연·결측·외부 API 장애를 정상적인 제품 상태로 다룬다.
5. 웹으로 제품을 검증한 후 RN, 독립 API, 커뮤니티를 점진적으로 추가할 수 있다.
6. 구현 결과뿐 아니라 기술 선택과 트레이드오프를 포트폴리오로 설명할 수 있다.

### 3.2 비목표

- 처음부터 네이티브 앱과 기능을 동일하게 구현하지 않는다.
- 초기부터 마이크로서비스를 도입하지 않는다.
- 실시간 스트리밍 인프라를 만들지 않는다.
- 사용자 요청 중에 외부 금융 데이터를 수집하거나 계산하지 않는다.
- 모든 UI를 웹과 RN이 공유하도록 설계하지 않는다.
- 데이터가 적은 단계에서 시계열 전용 데이터베이스를 추가하지 않는다.
- 기능 수를 늘리기 위해 AI 요약·채팅·추천을 추가하지 않는다.

---

## 4. 핵심 설계 원칙

### 4.1 물리적 분리는 늦게, 논리적 경계는 일찍

초기에는 Next.js 하나로 배포한다. 다만 UI, 도메인 규칙, 데이터 접근을 분리한다.

```text
UI → Application → Domain → Repository → Database
```

별도 백엔드 서버가 없다는 이유로 페이지 컴포넌트 안에 Drizzle 쿼리와 점수 계산을 직접 작성하지 않는다.

### 4.2 제품 요구가 없는 인프라는 보류

다음 기술은 실제 신호가 생겼을 때 도입한다.

- React Native: 네이티브 앱 요구가 확인될 때
- Hono: 다중 클라이언트가 같은 API를 사용할 때
- Turborepo: 실행 가능한 앱이 둘 이상이거나 CI 작업 그래프가 필요할 때
- Queue: Job 재시도와 병렬 처리 요구가 커질 때
- OpenAPI: 외부 소비자 또는 비 TypeScript 클라이언트가 생길 때

### 4.3 설명 가능성이 예측 정확도보다 우선

과열 단서 지수는 사용자가 다음을 확인할 수 있어야 한다.

- 어떤 지표가 포함됐는가
- 각 지표의 기준 시각은 언제인가
- 어떤 지표가 누락됐는가
- 어느 계산 버전을 사용했는가
- 전일 대비 점수가 왜 변했는가

### 4.4 플랫폼에 맞는 UI

웹과 미래 RN 앱은 도메인 타입과 API 계약을 공유할 수 있지만 UI 전체 공유는 목표로 삼지 않는다.

- 웹: 차트, 표, 검색, 공유, 접근성
- RN: 빠른 확인, 알림, 위젯, 네이티브 내비게이션

---

## 5. 저장소 전략

### 5.1 초기 저장소 구조

```text
peak-detective/
├── apps/
│   └── web/
│       ├── app/
│       ├── components/
│       ├── modules/
│       └── public/
│
├── packages/
│   ├── core/
│   │   ├── domain/
│   │   └── application/
│   ├── db/
│   │   ├── schema/
│   │   ├── repositories/
│   │   └── migrations/
│   ├── jobs/
│   ├── contracts/
│   ├── design-tokens/
│   ├── eslint-config/
│   └── typescript-config/
│
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── package.json
```

### 5.2 패키지 책임

#### `packages/core`

- 프레임워크에 의존하지 않는 타입과 규칙
- 과열 단서 점수 계산
- 데이터 완전성 계산
- 신선도 판정
- Application Service
- Repository interface

#### `packages/db`

- Drizzle schema
- PostgreSQL 연결
- Repository 구현
- Migration
- SQL 기반 통계 쿼리

#### `packages/jobs`

- 외부 데이터 수집
- 데이터 정규화
- 점수 스냅샷 계산
- 백필
- 알림 대상 판정

#### `packages/contracts`

초기에는 공용 DTO와 런타임 스키마를 보관한다. Hono 도입 이후 API 요청·응답 계약으로 확장한다.

#### `packages/design-tokens`

- 색상
- 간격
- 타이포그래피
- 위험 단계 토큰

DOM 또는 React Native 컴포넌트는 포함하지 않는다.

### 5.3 내부 의존성 방향

```mermaid
flowchart LR
    WEB["apps/web"] --> CORE["packages/core"]
    WEB --> DB["packages/db"]
    JOBS["packages/jobs"] --> CORE
    JOBS --> DB
    DB --> CORE
    CORE --> CONTRACTS["packages/contracts"]
```

`core`는 Next.js, React, Drizzle에 의존하지 않는다.

---

## 6. PNPM과 Turborepo

### 6.1 현재 결정

PNPM Workspaces를 처음부터 사용한다. Turborepo는 아직 도입하지 않는다.

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

초기에는 다음 명령으로 충분하다.

```text
pnpm --filter web dev
pnpm --filter web build
pnpm --filter jobs ingest
pnpm -r typecheck
pnpm -r test
```

### 6.2 Turbo 도입 조건

다음 중 하나가 발생하면 도입한다.

- `apps/api`가 추가됨
- `apps/mobile`이 추가됨
- CI에서 불필요한 중복 빌드가 측정됨
- 패키지 간 작업 순서 관리가 복잡해짐
- 로컬에서 여러 앱을 동시에 실행해야 함
- 변경된 패키지만 테스트·배포할 필요가 생김

### 6.3 Turbo 도입 후 범위

초기 Turbo 태스크는 다음만 둔다.

- `dev`
- `build`
- `lint`
- `typecheck`
- `test`

Remote Cache, 배포 자동화, 코드 생성기는 실제 병목 이후에 추가한다.

---

## 7. 웹 기술 전략

### 7.1 Next.js App Router를 선택한 이유

고점탐정에는 공개되고 공유 가능한 화면이 많다.

- 오늘의 수사 현황
- 종목 상세
- 사건일지
- 인간지표 상세
- 방법론과 출처

따라서 검색, 공유 메타데이터, 초기 HTML, 클라이언트 인터랙션을 함께 다루기 좋은 Next.js를 사용한다.

### 7.2 Server Component와 Client Component 경계

#### Server Components

- 페이지 셸
- 오늘의 초기 스냅샷
- 사건일지 초기 목록
- 방법론과 출처
- 공유 상세 페이지
- 사용자 인증이 필요한 초기 데이터

#### Client Components

- 다중 차트
- 기간·종목 필터
- 날짜 호버 동기화
- 모바일 제스처
- 관심 종목 인터랙션
- 설치 및 알림 UX
- 클라이언트에서만 가능한 브라우저 API

### 7.3 권장 데이터 흐름

```tsx
export default async function Page() {
  const overview = await getMarketOverview({
    market: "semiconductor",
  });

  return <Dashboard initialOverview={overview} />;
}
```

RSC가 Route Handler를 다시 HTTP로 호출하지 않는다. Application Service를 직접 호출해 불필요한 서버 내부 왕복을 피한다.

### 7.4 URL을 제품 상태로 사용

다음 상태는 URL에 반영한다.

- 종목
- 기간
- 활성 지표
- 비교 대상
- 선택 날짜

```text
/investigate/semiconductor?range=90d&signals=vix,credit&at=2026-06-20
```

공유, 뒤로 가기, 새로고침, 서버 렌더링을 자연스럽게 지원한다.

---

## 8. PWA 전략

### 8.1 목표

PWA는 네이티브 앱을 흉내 내는 장식이 아니라 다음 사용성을 제공해야 한다.

- 홈 화면 설치
- 빠른 재방문
- 마지막 정상 데이터 오프라인 조회
- Web Push
- 알림 딥링크
- 새 버전 업데이트 UX
- 네트워크 불안정 상태 처리

### 8.2 캐시 정책

| 리소스 | 권장 전략 |
|---|---|
| 해시가 있는 정적 자산 | Cache First |
| 문서 페이지 | Network First + Offline Fallback |
| 최근 시장 스냅샷 | Network First + Last Known Data |
| 긴 과거 시계열 | 필요 시 캐시, 용량 제한 |
| 사용자 변경 요청 | 캐시하지 않음 |
| 인증 응답 | 민감 데이터 저장 금지 |

### 8.3 오프라인 화면

```text
현재 오프라인입니다.

마지막 갱신: 2026.06.23 15:40
과열 단서 지수: 74

표시 중인 데이터는 최신 값이 아닐 수 있습니다.
```

### 8.4 Web Push

알림 하나 때문에 RN을 만들지 않는다.

초기 알림 범위:

- 관심 종목이 고점 용의 구간에 진입
- 과열 단서 지수가 하루에 일정 수준 이상 변화

권한 요청 흐름:

```text
관심 종목 추가
→ 알림 가치 설명
→ 설치 여부 확인
→ 사용자 버튼 클릭
→ 브라우저 권한 요청
→ Push Subscription 저장
```

iOS에서는 홈 화면에 추가된 웹 앱에서 Web Push를 사용할 수 있으므로 설치 안내가 제품 퍼널에 포함된다.

### 8.5 업데이트 전략

Service Worker 업데이트를 강제로 즉시 적용하지 않는다.

```text
새 버전이 준비되었습니다.
[업데이트] [나중에]
```

사용 중인 차트나 작성 중인 제보를 잃지 않도록 업데이트 시점을 사용자가 선택하게 한다.

---

## 9. 프론트엔드 포트폴리오 핵심

### 9.1 설명 가능한 데이터 시각화

핵심 화면은 단순 차트 모음이 아니라 지표 관계를 탐색하는 도구다.

- 과열 단서 지수와 개별 지표 동기화
- 특정 날짜 호버 시 전체 지표 값 표시
- 사건일지 선택 시 차트 포커스 이동
- 지표 활성화·비활성화
- 모바일 터치와 데스크톱 포인터 UX 분리
- 데이터 테이블 대체 표현

### 9.2 데이터 상태 모델링

```ts
type DataFreshness =
  | { status: "fresh"; observedAt: string }
  | { status: "delayed"; observedAt: string; expectedAt: string }
  | { status: "stale"; observedAt: string }
  | { status: "missing"; reason: string }
  | { status: "failed"; retryable: boolean };
```

정상·로딩·에러 세 상태로 끝내지 않는다.

### 9.3 접근성

- 차트와 동등한 데이터 표 제공
- 키보드로 날짜 이동
- 색상 외 아이콘·패턴·문구 제공
- 모션 감소 설정 대응
- 동적 갱신 내용 안내
- 충분한 터치 영역

### 9.4 성능

- 첫 화면에는 요약 데이터만 포함
- 차트 코드는 지연 로딩
- 과거 시계열은 범위별 조회
- 툴팁 이동 시 전체 차트 재렌더 방지
- 대용량 시계열 다운샘플링
- 모바일 저사양 환경 프로파일링

성능 개선 전후의 실제 수치를 포트폴리오에 기록한다.

---

## 10. 논리적 백엔드 계층

### 10.1 RSC에서 쿼리를 직접 쓰지 않는 이유

다음 코드는 금지하지는 않지만 페이지 수준에서는 사용하지 않는다.

```tsx
export default async function Page() {
  const rows = await db.select().from(indicators);
  return <Dashboard rows={rows} />;
}
```

대신 Application Service를 호출한다.

```tsx
export default async function Page() {
  const overview = await getMarketOverview({ market: "semiconductor" });
  return <Dashboard initialOverview={overview} />;
}
```

### 10.2 Application Service

```ts
export async function getMarketOverview(
  input: GetMarketOverviewInput,
  deps: GetMarketOverviewDependencies,
) {
  const indicators = await deps.indicatorRepository.findLatest(input.market);

  return {
    indicators,
    score: calculateClueScore(indicators),
    completeness: calculateCompleteness(indicators),
  };
}
```

Application Service의 책임:

- 사용 사례 조율
- 권한 확인
- 트랜잭션 경계
- Domain 규칙 호출
- Repository 호출
- UI와 독립된 결과 반환

### 10.3 Repository

Repository interface는 `core`, Drizzle 구현은 `db`에 둔다.

```ts
export interface IndicatorRepository {
  findLatest(market: MarketId): Promise<Indicator[]>;
  findRange(input: IndicatorRangeQuery): Promise<Indicator[]>;
}
```

### 10.4 Server Actions

초기 웹 변경 작업에 사용한다.

- 관심 종목 추가
- 알림 설정
- 인간지표 제보
- 관리자 작업

Server Action도 Application Service만 호출한다.

```text
RSC ────────────┐
Server Action ──┼──> Application Service → Repository → DB
Future Hono ────┘
Job ────────────┘
```

### 10.5 Next Route Handlers

다음과 같이 HTTP가 실제로 필요한 경우에만 사용한다.

- Push Subscription 등록·삭제
- Service Worker의 데이터 갱신
- 외부 webhook
- Open Graph 이미지
- PWA 관련 응답
- 클라이언트 폴링

핵심 비즈니스 로직은 Route Handler에 넣지 않는다.

---

## 11. PostgreSQL과 Drizzle

### 11.1 PostgreSQL 선택 이유

- 수집 Job과 사용자 요청의 동시 쓰기
- 시계열 범위 조회와 집계
- 백필과 재계산
- JSON 메타데이터
- 복잡한 인덱스와 제약조건
- 장기 운영과 관리형 서비스 선택지

SQLite는 폐기 가능한 로컬 프로토타입에는 적합하지만 PostgreSQL로의 전환이 무료가 아니므로 사용하지 않는다.

### 11.2 개발·테스트·운영 일치

```text
Local       PostgreSQL
Test        격리된 PostgreSQL
Production  Managed PostgreSQL
```

SQLite를 테스트용 대체 DB로 사용하지 않는다.

### 11.3 주요 테이블 초안

```text
market_instruments
indicator_definitions
indicator_observations
methodology_versions
score_snapshots
score_components
market_events
human_signals
users
watchlists
push_subscriptions
notification_deliveries
job_runs
```

### 11.4 데이터 모델 원칙

#### 원천 데이터와 계산 결과 분리

```text
indicator_observations   원천·정규화 관측값
score_snapshots          특정 시점의 최종 점수
score_components         점수에 포함된 구성요소
methodology_versions     계산 공식 버전
```

#### 재현 가능성

각 점수 스냅샷은 다음을 포함한다.

```text
calculated_at
methodology_version_id
included_components
excluded_components
data_completeness
```

#### 시간 저장

- 데이터베이스는 명확한 timezone 기준 사용
- 거래일과 관측 시각을 구분
- 사용자 표시 시 Asia/Seoul 변환
- 소스가 제공한 원본 시각 보존

### 11.5 Migration

- Drizzle migration을 Git에 포함
- 앱 시작 시 자동 migration 금지
- 배포 단계에서 migration 실행
- 위험한 변경은 expand → migrate → contract 순서 사용
- 대규모 백필은 migration과 분리

---

## 12. 데이터 수집 및 계산 Job

### 12.1 사용자 요청과 분리

잘못된 구조:

```text
페이지 방문
→ 외부 금융 API 호출
→ 계산
→ DB 저장
→ 응답
```

권장 구조:

```mermaid
flowchart LR
    S["Scheduler"] --> I["Ingestion Job"]
    I --> R["Raw / Normalized Observations"]
    R --> C["Scoring Job"]
    C --> DB["PostgreSQL"]
    DB --> RSC["Next.js RSC"]
```

### 12.2 Job 종류

- `ingest-market-data`
- `normalize-indicators`
- `calculate-score-snapshots`
- `backfill-range`
- `detect-market-events`
- `send-push-notifications`

### 12.3 Job 요구사항

- 같은 작업을 다시 실행해도 안전한 idempotency
- 실행별 `job_runs` 기록
- 소스별 재시도와 backoff
- 중복 관측값 방지
- 부분 성공 기록
- 특정 날짜 재실행
- 수동 백필
- 데이터 품질 검사

### 12.4 Queue 도입 조건

초기에는 Scheduler가 명령을 실행하는 방식으로 충분하다. 다음이 발생하면 Queue를 검토한다.

- Job 실행 시간이 겹침
- 소스별 독립 재시도가 필요
- 알림 발송량이 크게 증가
- 실패 작업을 개별 재처리해야 함
- 동시 처리량 제어가 필요

---

## 13. 캐시 전략

캐시는 계층별 목적을 분리한다.

### 13.1 데이터베이스

영구적인 원천과 계산 결과의 source of truth다.

### 13.2 서버 렌더링 캐시

- 사용자 공통 시장 데이터는 짧은 주기로 재사용
- 개인화 페이지는 사용자 단위 동적 처리
- 데이터 갱신 Job 완료 후 필요한 경로만 무효화
- 캐시가 데이터 시점보다 최신인 것처럼 보이지 않게 함

### 13.3 클라이언트 캐시

- 차트 탐색 중 불필요한 재요청 방지
- URL 상태와 서버 데이터 상태를 구분
- 서버에서 전달한 초기 데이터를 재사용

### 13.4 PWA 캐시

오프라인 가용성을 위한 last-known snapshot이며 최신 데이터의 source of truth가 아니다.

---

## 14. API 확장 전략

### 14.1 초기

독립 API 서버가 없다.

```text
RSC → Application Service
Server Action → Application Service
Route Handler → Application Service
```

### 14.2 Hono 도입 조건

- React Native 개발 시작
- 외부 또는 별도 관리자 클라이언트 등장
- 같은 use case를 여러 클라이언트가 사용
- Next와 API를 독립 배포해야 함
- Route Handler가 제품 API 역할로 커짐

### 14.3 Hono 도입 후 구조

```text
apps/
├── web/
├── api/
└── mobile/

packages/
├── core/
├── db/
├── contracts/
└── api-client/
```

```mermaid
flowchart LR
    API["Hono API"] --> CORE["Application Services"]
    WEB["Next.js"] --> API
    RN["React Native"] --> API
    API --> DB["PostgreSQL"]
```

Hono handler는 얇게 유지한다.

```ts
app.get("/market/overview", validator, async (c) => {
  const result = await getMarketOverview(c.req.valid("query"), deps);
  return c.json(result);
});
```

### 14.4 Hono RPC

웹과 RN이 모두 TypeScript이므로 Hono RPC를 우선 사용한다.

- 코드 생성 없이 타입 공유
- 요청 입력과 응답 타입 추론
- 모노레포에서 빠른 변경 감지

다만 런타임 검증은 별도로 유지한다.

### 14.5 OpenAPI 도입 조건

- 외부 개발자 API
- TypeScript가 아닌 소비자
- 파트너 연동
- 공개 API 문서
- SDK 생성

Hono RPC와 OpenAPI는 상호 배타적이지 않다.

---

## 15. React Native 확장 전략

### 15.1 현재 결론

RN은 MVP 필수 기술이 아니다. PWA로 먼저 검증한다.

### 15.2 RN 도입 조건

- 모바일 사용자가 전체의 대부분을 차지
- PWA 설치 과정이 알림 전환의 병목
- 앱스토어 유입 요구 확인
- 홈 위젯 또는 Live Activity 수요
- 네이티브 내비게이션·제스처가 핵심 경험
- 오프라인 사용 요구 증가
- 일일 반복 사용자가 충분히 확보

### 15.3 RN 앱의 역할

웹 기능 전체를 복사하지 않는다.

```text
1. 오늘의 수사 현황
2. 관심 종목
3. 사건 상세
4. 네이티브 Push
5. 오프라인 스냅샷
```

웹은 분석 도구, RN은 빠른 확인과 알림 도구로 분리한다.

### 15.4 공유 범위

공유:

- 도메인 타입
- API 계약
- API 클라이언트
- 날짜·숫자 포맷
- 분석 이벤트
- 디자인 토큰

분리:

- UI 컴포넌트
- 내비게이션
- 차트 구현
- 접근성 구현
- 제스처
- 플랫폼별 저장소

### 15.5 제외한 WebView 전략

RN WebView로 Next.js 사이트를 감싸는 방식은 사용하지 않는다.

- RN 역량을 충분히 보여주지 못함
- 인증·딥링크·뒤로 가기·브리지 복잡도
- UI가 자동으로 네이티브화되지 않음
- 웹과 RN 양쪽의 단점을 가질 가능성

앱스토어 배포만 필요하면 Capacitor를 별도로 재검토한다.

---

## 16. 인증·보안 기본 원칙

구체적인 인증 제공자는 아직 선택하지 않는다.

### 16.1 원칙

- 인증과 권한 검사는 Application Service 경계에서 수행
- Server Action도 공개 POST 요청처럼 취급
- Route Handler 입력은 런타임 검증
- DB 모듈은 클라이언트 번들에 포함되지 않도록 제한
- 외부 API 키는 서버에서만 사용
- 사용자에게 내부 오류와 비밀 정보 노출 금지
- Push Subscription은 사용자 또는 익명 설치 식별자와 연결
- 로그에 인증 토큰과 구독 endpoint 전체를 남기지 않음

### 16.2 커뮤니티 추가 시

- rate limit
- 신고
- 차단
- 개인정보 제거
- 콘텐츠 삭제 이력
- 관리자 감사 로그
- 업로드 파일 검증

---

## 17. 테스트 전략

### 17.1 Domain Unit Test

- 점수 정규화
- 방향 반전
- 결측치 처리
- 가중치 계산
- 신선도 판정
- 계산 버전

### 17.2 Repository Integration Test

실제 PostgreSQL을 사용한다.

- 기간 조회
- 최신 관측값
- upsert
- unique constraint
- transaction
- migration 검증

### 17.3 Component Test

- 지연·결측·오류 UI
- 키보드 탐색
- 위험 단계 표현
- 모바일 레이아웃

### 17.4 E2E Test

핵심 경로만 유지한다.

1. 홈에서 오늘의 수사 현황 확인
2. 사건일지에서 특정 날짜 선택
3. 차트가 해당 날짜로 이동
4. 관심 종목 추가
5. 알림 신청
6. 오프라인 fallback 확인

### 17.5 Job Test

- 같은 Job 두 번 실행
- 외부 API 부분 실패
- 이미 존재하는 데이터
- 특정 날짜 백필
- 잘못된 데이터 형식

---

## 18. 관측 가능성과 운영

### 18.1 기술 지표

- 페이지 응답 시간
- 차트 렌더링 시간
- Job 성공률과 실행 시간
- 외부 소스별 오류율
- 마지막 정상 수집 시각
- 데이터 완전성
- Push 발송·실패율
- 서버 오류율

### 18.2 제품 지표

- 7일 재방문율
- 주간 사용자당 방문 일수
- 세부 단서 열람률
- 사건일지 사용률
- PWA 설치 전환율
- 알림 권한 허용률
- 알림 클릭률
- 인간지표 공유율

### 18.3 관리자 화면

초기 관리자 화면은 다음만 제공한다.

- 데이터 소스별 최신 수집 시각
- 실패 Job 확인
- 특정 날짜 재실행
- 지표 포함·제외 상태
- 계산 버전 확인
- 인간지표 등록·숨김

---

## 19. CI/CD 단계

### Phase 1

- install
- lint
- typecheck
- unit test
- integration test
- web build
- migration dry run

### Phase 2

- 변경 패키지 기반 작업 실행
- Turborepo 도입
- 배포 전 migration
- Job 별도 배포
- Preview 환경

### Phase 3

- Remote Cache
- 웹·API·RN 독립 배포
- API contract 검증
- 모바일 빌드 파이프라인
- 점진적 배포와 rollback

---

## 20. 단계별 기술 로드맵

> 이 로드맵은 기술 도입 순서와 확장 조건을 설명합니다. 실제 작업 순서와 완료 여부의 정본은 [구현 체크리스트](peak-detective-implementation-checklist.md)입니다.

### Phase 0: 세로 슬라이스

목표: 아키텍처 가설 검증

```text
외부 데이터 1개
→ Job 수집
→ PostgreSQL 저장
→ Application Service
→ RSC 표시
→ 모바일 반응형 확인
→ 지연·오류 상태 표시
```

완료 기준:

- 한 지표가 끝까지 흐름
- 소스 시각과 갱신 상태 표시
- 실패 후 재실행 가능
- 모바일과 데스크톱에서 사용 가능

### Phase 1: Web MVP

- 지표 5~6개
- 과열 단서 지수
- 90일 차트
- 단서 보드
- 사건일지
- 방법론과 출처
- PostgreSQL + Drizzle
- Job 기록
- 반응형 웹

### Phase 2: PWA

- Manifest
- Service Worker
- 오프라인 마지막 스냅샷
- 업데이트 UX
- 관심 종목
- Web Push
- 알림 딥링크

### Phase 3: 참여 기능

진입 조건:

- 반복 방문자 확보
- 자발적 제보 수요 확인
- 운영 정책 준비

기능:

- 계정
- 인간지표 목격 제보
- 공감·과장 평가
- 신고
- 탐정 평판

### Phase 4: 독립 API

진입 조건:

- RN 또는 별도 클라이언트 개발
- Next Route Handler가 제품 API로 커짐

기술:

- Hono
- Hono RPC
- 런타임 스키마 검증
- `apps/api`
- `packages/api-client`
- Turborepo

### Phase 5: React Native

- 오늘의 수사 현황
- 관심 종목
- 사건 상세
- 네이티브 Push
- 딥링크
- 오프라인 캐시
- 앱 생명주기
- 네이티브 공유와 햅틱

---

## 21. 포트폴리오 전략

### 21.1 중심 서사

> 서로 다른 갱신 주기와 신뢰도를 가진 금융 데이터를 정규화하고, 계산 근거와 데이터 신선도를 설명 가능한 인터랙티브 시각화로 제공한 데이터 프로덕트.

### 21.2 프론트엔드 역량

- RSC와 Client Component 경계
- URL 중심 상태 설계
- 동기화된 데이터 시각화
- 반응형·터치 UX
- 접근성
- 성능 프로파일링
- PWA와 오프라인
- Web Push
- 복잡한 데이터 상태 모델링

### 21.3 백엔드 역량

- PostgreSQL 데이터 모델링
- Drizzle migration
- Repository와 Application Service
- idempotent Job
- 계산 버전과 데이터 계보
- 결측·백필·재시도
- 장기 API 분리 전략

### 21.4 프로덕트 엔지니어 역량

- 웹 우선으로 검증 비용 최소화
- RN 도입 조건을 제품 지표로 정의
- 기술 선택과 사용자 가치 연결
- 커뮤니티 개방 조건 설정
- 구현하지 않은 기능과 이유 기록
- 실제 사용 데이터 기반 확장

### 21.5 포트폴리오 산출물

- 아키텍처 다이어그램
- ADR 문서
- 데이터 모델
- 상태 전이 문서
- 성능 개선 전후 수치
- 접근성 검사 결과
- PWA 설치·알림 퍼널
- 장애 또는 데이터 누락 대응 사례
- 기술 부채와 다음 단계

---

## 22. Architecture Decision Records

### ADR-001: Next.js App Router

- 결정: 사용
- 이유: 공개 페이지, 공유, 초기 HTML, RSC, 인터랙티브 차트의 혼합
- 대안: React Router Framework, Vite SPA

### ADR-002: Web + PWA 우선

- 결정: RN보다 먼저 구현
- 이유: 현재 기능 대부분이 웹으로 가능하고 검증 비용이 낮음
- 대안: RN 동시 개발, Capacitor, RN WebView

### ADR-003: PostgreSQL

- 결정: 초기부터 사용
- 이유: 수집·계산·사용자 작업의 동시성, 분석 쿼리, 장기 운영
- 대안: SQLite

### ADR-004: Drizzle

- 결정: 사용
- 이유: SQL 친화적 TypeScript ORM과 migration

### ADR-005: 초기 독립 API 없음

- 결정: RSC와 Server Actions가 Application Service 직접 호출
- 이유: 불필요한 HTTP 계층과 배포 복잡도 제거
- 대안: Hono API 즉시 분리

### ADR-006: 논리적 백엔드 경계 유지

- 결정: Application, Domain, Repository 분리
- 이유: RN·Hono 추가 시 비즈니스 로직 재사용

### ADR-007: Hono 도입 보류

- 결정: 다중 클라이언트 시 도입
- 이유: 현재는 웹 단일 클라이언트
- 장기: Hono RPC, 외부 공개 시 OpenAPI

### ADR-008: PNPM Workspaces

- 결정: 처음부터 사용
- 이유: core, db, jobs 분리와 장기 RN/API 확장

### ADR-009: Turborepo 보류

- 결정: 두 번째 앱 또는 CI 병목 시 추가
- 이유: 현재 캐시와 작업 그래프의 실익이 작음

### ADR-010: 데이터 수집 Job 분리

- 결정: 사용자 요청 경로에서 실행하지 않음
- 이유: 응답 안정성, 재시도, 백필, 장애 격리

---

## 23. 아직 결정하지 않을 항목

- CSS 및 UI 컴포넌트 체계
- 차트 라이브러리
- 인증 제공자
- PostgreSQL 호스팅 제공자
- 배포 플랫폼
- Service Worker 구현 도구
- 테스트 러너와 E2E 도구의 구체적 조합
- 외부 시장 데이터 제공자
- Queue 제품
- 모니터링 제공자
- RN 프레임워크 세부 구성

각 항목은 세로 슬라이스 또는 해당 Phase 시작 시 결정한다.

---

## 24. 구현 직전 체크리스트

### 제품

- [ ] 첫 번째 시장과 종목 범위 확정
- [ ] MVP 지표 5~6개 후보 확정
- [ ] 각 데이터 소스의 이용 조건 확인
- [ ] 데이터 갱신 주기 기록

### 저장소

- [ ] PNPM workspace 생성
- [ ] `apps/web` 생성
- [ ] `packages/core`, `db`, `jobs` 생성
- [ ] 내부 패키지 dependency 방향 확인

### 데이터

- [ ] PostgreSQL 로컬 환경
- [ ] Drizzle schema와 migration
- [ ] 첫 지표 관측 테이블
- [ ] `job_runs` 테이블

### 세로 슬라이스

- [ ] 외부 데이터 1개 수집
- [ ] idempotent upsert
- [ ] RSC 표시
- [ ] stale·failed 상태
- [ ] 모바일 레이아웃
- [ ] 최소 테스트

---

## 25. 최종 기술 정의

> 고점탐정은 Next.js RSC와 PWA를 중심으로 시작하며, PostgreSQL과 Drizzle 위에 설명 가능한 투자심리 데이터를 구축한다. 초기에는 별도 API 서버 없이 Application Service와 Repository 경계를 유지하고, 데이터 수집은 독립 Job으로 처리한다. 서비스가 성장해 React Native나 다중 클라이언트가 필요해지면 Hono RPC 기반 API와 Turborepo를 추가한다.

초기 기술적 성공 기준은 많은 기술을 사용하는 것이 아니다.

1. 실제 데이터가 안정적으로 수집된다.
2. 계산 결과를 재현할 수 있다.
3. 사용자가 점수의 근거와 데이터 시점을 이해한다.
4. 모바일과 데스크톱에서 탐색 경험이 완성된다.
5. 장애와 오프라인 상태에서도 거짓 최신 정보를 보여주지 않는다.
6. 다음 클라이언트를 추가할 때 도메인 로직을 다시 작성하지 않는다.

---

## 26. 참고 문서

- [Next.js App Router](https://nextjs.org/docs/app)
- [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Fetching Data](https://nextjs.org/docs/app/getting-started/fetching-data)
- [Next.js Mutating Data](https://nextjs.org/docs/app/getting-started/mutating-data)
- [Next.js Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers)
- [Next.js Backend for Frontend](https://nextjs.org/docs/app/guides/backend-for-frontend)
- [Drizzle ORM](https://orm.drizzle.team/docs/overview)
- [Drizzle PostgreSQL Local Setup](https://orm.drizzle.team/docs/guides/postgresql-local-setup)
- [Hono RPC](https://hono.dev/docs/guides/rpc)
- [Hono Validation](https://hono.dev/docs/guides/validation)
- [Expo Monorepos](https://docs.expo.dev/guides/monorepos/)
- [Apple Web Push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)
- [WebKit Web Push for iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [PWA Installation](https://web.dev/learn/pwa/installation)
- [Turborepo Workspaces](https://turborepo.com/repo/docs/handbook/workspaces)
- [Turborepo Caching](https://turborepo.com/repo/docs/core-concepts/caching)
