# 고점탐정 기술 요약

> **문서 역할:** [기술 마스터 플랜](peak-detective-technical-master-plan.md)의 읽기용 파생 요약입니다. 새로운 결정, 현재 상태, 완료 여부를 이 문서에 먼저 기록하지 않습니다. 내용이 다를 경우 기술 마스터 플랜과 [구현 체크리스트](peak-detective-implementation-checklist.md)를 따릅니다. 전체 구조는 [문서 안내](README.md)를 참고하세요.

- 버전: 1.0
- 작성일: 2026-06-23
- 우선 목표: 시니어 프론트엔드 포트폴리오
- 확장 목표: 백엔드·프로덕트 엔지니어 역량

## 1. 기술 결정 요약

| 영역 | 결정 | 상태 |
|---|---|---|
| Web | Next.js App Router | 확정 |
| Mobile 전략 | 반응형 Web + PWA 우선 | 확정 |
| Native | 서비스 성장 후 React Native 검토 | 보류 |
| WebView | RN WebView 래퍼 사용 안 함 | 제외 |
| Package Manager | PNPM | 확정 |
| Repository | PNPM Workspaces 모노레포 | 확정 |
| Task Runner | 두 번째 앱 또는 CI 병목 이후 Turborepo | 보류 |
| Database | PostgreSQL | 확정 |
| ORM | Drizzle | 확정 |
| 초기 Backend | Next.js 단일 런타임 | 확정 |
| Read | RSC → Application Service → Repository → DB | 확정 |
| Mutation | Server Actions → Application Service | 확정 |
| HTTP | 필요한 엔드포인트만 Route Handlers | 확정 |
| 독립 API | 다중 클라이언트 시 Hono RPC | 보류 |
| Data Ingestion | 사용자 요청과 분리한 Job | 확정 |

## 2. 초기 아키텍처

```mermaid
flowchart LR
    Browser["Web / PWA"] --> Next["Next.js"]
    Next --> RSC["RSC / Server Actions"]
    RSC --> App["Application Services"]
    App --> Repo["Drizzle Repositories"]
    Repo --> DB["PostgreSQL"]
    Scheduler["Scheduler"] --> Jobs["Ingestion / Scoring Jobs"]
    Jobs --> DB
```

초기에는 독립 API 서버를 만들지 않는다. 대신 UI와 백엔드 로직의 코드 경계는 유지한다.

```text
UI → Application → Domain → Repository → PostgreSQL
```

페이지 컴포넌트와 Server Action 안에 Drizzle 쿼리와 점수 계산을 직접 작성하지 않는다.

## 3. 저장소 구조

```text
apps/
└── web/

packages/
├── core/           # domain + application
├── db/             # Drizzle schema, repository, migrations
├── jobs/           # ingestion, scoring, backfill, notification
├── contracts/      # DTO와 런타임 스키마
├── design-tokens/
├── eslint-config/
└── typescript-config/
```

### 의존성 원칙

- `core`는 React, Next.js, Drizzle에 의존하지 않는다.
- `db`가 `core`의 Repository interface를 구현한다.
- `web`과 `jobs`가 Application Service를 사용한다.
- 디자인 토큰만 공유하고 플랫폼 UI는 공유하지 않는다.

## 4. Web과 PWA

### RSC

- 오늘의 수사 현황
- 종목별 초기 데이터
- 사건일지
- 인간지표 상세
- 방법론과 출처

RSC는 내부 Route Handler를 HTTP로 호출하지 않고 Application Service를 직접 호출한다.

### Client Components

- 인터랙티브 차트
- 종목·기간 필터
- 날짜 호버와 터치
- URL 상태
- 설치·알림 UX
- 브라우저 API

### PWA

- Web App Manifest
- Service Worker
- 홈 화면 설치
- 마지막 정상 스냅샷 오프라인 조회
- 새 버전 업데이트 UX
- Web Push
- 알림 딥링크

알림 하나 때문에 RN을 만들지 않는다. iOS Web Push는 홈 화면에 설치된 웹 앱과 사용자 제스처 기반 권한 요청을 전제로 설계한다.

## 5. 프론트엔드 포트폴리오 포인트

1. 여러 지표가 동기화된 인터랙티브 차트
2. URL로 복원 가능한 종목·기간·날짜 상태
3. fresh·delayed·stale·missing·failed 데이터 모델
4. 차트와 동등한 접근 가능한 데이터 표
5. 모바일 터치와 데스크톱 포인터 UX 분리
6. 차트 지연 로딩과 시계열 데이터 최적화
7. PWA 설치·오프라인·업데이트·Push
8. 성능과 접근성 개선 전후 측정

## 6. PostgreSQL과 Drizzle

PostgreSQL을 초기부터 사용한다.

- 데이터 수집과 사용자 요청의 동시 쓰기
- 시계열 범위 조회와 집계
- 백필과 재계산
- 계산 버전과 데이터 계보
- 장기 운영

로컬·테스트·운영 모두 PostgreSQL을 사용하며 SQLite를 테스트 대역으로 사용하지 않는다.

### 주요 테이블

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

### 데이터 원칙

- 원천 관측값과 계산 결과를 분리한다.
- 관측 시각, 저장 시각, 거래일을 구분한다.
- 모든 점수에 계산 버전과 포함·제외 지표를 저장한다.
- Migration은 Git에 포함하고 배포 단계에서 실행한다.
- 앱 시작 시 자동 Migration을 실행하지 않는다.

## 7. Application과 Repository

```ts
export async function getMarketOverview(input, deps) {
  const indicators = await deps.indicatorRepository.findLatest(input.market);

  return {
    indicators,
    score: calculateClueScore(indicators),
    completeness: calculateCompleteness(indicators),
  };
}
```

Application Service 책임:

- 사용 사례 조율
- 권한 검사
- Domain 규칙 호출
- 트랜잭션 경계
- Repository 호출
- UI 독립 DTO 반환

RSC, Server Action, 미래 Hono handler, Job이 같은 Application Service를 재사용한다.

## 8. Server Actions와 Route Handlers

### Server Actions

- 관심 종목
- 알림 설정
- 인간지표 제보
- 관리자 변경 작업

Server Action에도 인증·인가와 입력 검증을 적용한다.

### Route Handlers

- Push Subscription 등록·삭제
- Service Worker의 JSON 갱신
- 외부 webhook
- Open Graph 이미지
- 클라이언트 폴링

Route Handler에는 비즈니스 로직을 넣지 않는다.

## 9. 데이터 수집 Job

```text
Scheduler
→ Ingestion Job
→ indicator_observations
→ Scoring Job
→ score_snapshots + score_components
→ RSC 조회
```

Job 요구사항:

- idempotency
- 실행별 `job_runs` 기록
- 재시도와 backoff
- 부분 성공 기록
- 특정 날짜 재실행
- 백필
- 데이터 품질 검사

초기에는 Scheduler가 명령을 실행한다. 병렬 처리와 개별 재시도가 필요해질 때 Queue를 도입한다.

## 10. 장기 API 확장

다음 조건에서 Hono를 도입한다.

- React Native 개발 시작
- 별도 관리자 클라이언트 등장
- Next Route Handler가 제품 API로 커짐
- 웹과 API 독립 배포 필요

```text
apps/
├── web/
├── api/       # Hono
└── mobile/    # React Native
```

Hono handler는 Application Service를 호출하는 얇은 transport로 유지한다. 웹과 RN은 Hono RPC client를 공유한다. TypeScript 외부 소비자가 생기면 동일한 런타임 스키마를 바탕으로 OpenAPI를 추가한다.

## 11. React Native 확장

RN은 웹 기능 전체를 복제하지 않는다.

- 오늘의 수사 현황
- 관심 종목
- 사건 상세
- 네이티브 Push
- 딥링크
- 오프라인 스냅샷
- 네이티브 공유와 햅틱

도입 조건:

- 모바일 사용 비중이 높음
- PWA 설치 과정이 핵심 병목
- 앱스토어 유입 가치 확인
- 위젯·네이티브 Push 요구
- 유지 비용 감당 가능

## 12. Turborepo 확장

현재는 PNPM Workspaces만 사용한다.

도입 조건:

- 실행 가능한 앱이 둘 이상
- CI 중복 빌드 측정
- 패키지 작업 순서 복잡

처음에는 `dev`, `build`, `lint`, `typecheck`, `test`만 관리한다. Remote Cache는 실제 시간을 측정한 후 추가한다.

## 13. 테스트 전략

- Domain: 점수, 결측치, 신선도 unit test
- Repository: 실제 PostgreSQL integration test
- Component: 지연·오류·접근성 상태
- E2E: 홈 → 사건일지 → 차트 → 관심 종목 → 알림
- Job: 중복 실행, 부분 실패, 백필
- Migration: 빈 DB와 기존 DB 적용 검증

## 14. 보안과 운영

- DB와 외부 API 키는 서버 전용
- Application Service에서 권한 검사
- Route Handler와 Server Action 런타임 입력 검증
- 민감한 로그 제거
- Push Subscription 보호와 삭제 지원
- 데이터 소스별 마지막 성공 시각 기록
- 실패 Job 확인과 수동 재실행
- 데이터가 오래되면 최신처럼 표시하지 않음

## 15. 단계별 로드맵 요약

> 아래 내용은 기술 도입 흐름을 빠르게 읽기 위한 요약입니다. 실제 작업 순서와 완료 여부는 [구현 체크리스트](peak-detective-implementation-checklist.md)를 따릅니다.

### Phase 0

첫 데이터 소스와 이용 조건 확정

### Phase 1

PNPM Workspaces, Next.js, PostgreSQL, Drizzle

### Phase 2

실제 데이터 하나의 세로 슬라이스

```text
외부 데이터 → Job → DB → Application → RSC → 반응형 UI
```

### Phase 3

지표 5~6개, 계산 버전, 점수 스냅샷

### Phase 4

인터랙티브 차트, 사건일지, 방법론

### Phase 5

PWA, 오프라인, 설치, Web Push

### Phase 6

실제 사용자 지표 측정

### Phase 7

조건 충족 시 커뮤니티, Hono, Turborepo, RN

## 16. 구현하지 않을 것

- 초기 React Native
- RN WebView 래퍼
- 초기 Hono 서버
- 초기 Turborepo Remote Cache
- 마이크로서비스
- 실시간 스트리밍
- 복잡한 Queue
- UI 전체 플랫폼 공유
- 근거 없는 AI 기능

## 17. 최종 기술 정의

> 고점탐정은 Next.js RSC와 PWA를 중심으로 시작하며 PostgreSQL과 Drizzle 위에 설명 가능한 투자심리 데이터를 구축한다. 초기에는 별도 API 서버 없이 Application Service와 Repository 경계를 유지하고, 데이터 수집은 독립 Job으로 처리한다. 서비스가 성장해 React Native나 다중 클라이언트가 필요해지면 Hono RPC 기반 API와 Turborepo를 추가한다.

## 18. 참고 문서

- [Next.js App Router](https://nextjs.org/docs/app)
- [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Fetching Data](https://nextjs.org/docs/app/getting-started/fetching-data)
- [Next.js Mutating Data](https://nextjs.org/docs/app/getting-started/mutating-data)
- [Next.js Backend for Frontend](https://nextjs.org/docs/app/guides/backend-for-frontend)
- [Drizzle ORM](https://orm.drizzle.team/docs/overview)
- [Hono RPC](https://hono.dev/docs/guides/rpc)
- [Expo Monorepos](https://docs.expo.dev/guides/monorepos/)
- [Apple Web Push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)
- [Turborepo Workspaces](https://turborepo.com/repo/docs/handbook/workspaces)
