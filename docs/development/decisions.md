# @development-decisions — 개발 결정 기록

이 문서는 프레임워크, 런타임, 데이터 저장, API 경계, 수집 Job, 외부 source adapter 같은 구현 구조 결정의 정본입니다. 제품 surface와 사용자 가치 결정은 [@product-decisions](../product/decisions.md), 에이전트 작업 시스템 결정은 [@agent-decisions](../agent/decisions.md)에 둡니다.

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
- 영향받는 문서와 코드: `@architecture`, `@roadmap`, Phase 0·3·10 계획, market data adapter.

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
- 영향받는 문서와 코드: `@architecture`, 홈 README, Phase 5 활성 계획, `packages/insider-trades`, `apps/web/src/app/page.tsx`.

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
