# @decisions — 기술 결정 기록

이 문서는 현재 유효한 기술 결정과 재검토 조건의 정본입니다. 구현 방법은 [@architecture](architecture.md), 작업 순서는 [@roadmap](roadmap.md)을 따릅니다.

결정이 바뀌면 기존 항목을 조용히 덮어쓰지 않습니다. 상태를 `대체됨`으로 바꾸고 날짜가 있는 새 결정을 추가합니다. 재구성 전의 상세 논의는 [기존 기술 결정 저널](archive/2026-06-23/peak-detective-technical-decision-journal.md)에 보존되어 있습니다.

## 현재 결정 요약

| ID | 결정 | 상태 | 재검토 트리거 |
|---|---|---|---|
| D-001 | Next.js App Router 사용 | 채택 | SSR·공유 이점 없이 복잡도만 증가할 때 |
| D-002 | 반응형 Web + PWA 우선 | 채택 | 설치·알림 전환이 핵심 병목일 때 |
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
| D-014 | 데이터 제품 우선, 커뮤니티 단계적 개방 | 채택 | 반복 방문과 자발적 제보 확인 |
| D-015 | 홈에 작은 시장 기준선 보드를 먼저 둔다 | 채택 | 기준선이 사용되지 않거나 홈의 핵심 단서를 가릴 때 |

## 결정 상세

### D-001 — Next.js App Router

- 맥락: SSR, 공유 가능한 URL 상태, 서버 렌더링과 웹 중심 데이터 탐색이 필요하다.
- 결정: 초기 Web/PWA를 Next.js App Router로 구현한다.
- 경계: 모든 코드를 Server Component로 만들지 않고 차트·필터·설치 UX만 Client Component로 둔다.
- 포기: 프레임워크 없는 React SPA의 단순성.

### D-002 — Web/PWA 우선

- 맥락: 핵심 기능 대부분이 웹에서 가능하고 차트·표·공유·SEO에 유리하다.
- 결정: 제품 가설과 모바일 수요를 PWA로 먼저 검증한다.
- 포기: 초기 앱스토어 유입, 위젯과 깊은 네이티브 통합.
- 재검토: 모바일 비중이 높고 PWA 설치가 병목이며 Push·위젯 요구가 확인될 때.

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

### D-014 — 데이터 제품 우선, 커뮤니티 단계적 개방

- 장기 제품은 실제 숏 참여자가 thesis·포지션·밈을 만들고 FOMO 관전자가 소비·확산하는 커뮤니티를 지향한다.
- 초기에는 글과 참여가 없는 콜드스타트를 피하기 위해 자동 데이터와 운영자 큐레이션만으로 반복 방문 가치를 먼저 만든다.
- 반도체는 첫 관찰 테마 후보이지 핵심 사용자 정의가 아니다.
- 방문과 제보 수요가 확인된 뒤 링크 제보, 평가, 숏 thesis와 선택적 포지션 인증, 제한적 토론 순으로 연다.
- 신고·삭제·제재와 롱·숏 양쪽의 결과 복기 장치 없이 공개 댓글과 토론을 추가하지 않는다.

### D-015 — 홈에 작은 시장 기준선 보드를 먼저 둔다

- 날짜: 2026-06-23
- 맥락: 과열 점수나 내부자 매도 같은 특수 단서만으로는 사용자가 현재 시장의 위치와 최근 흐름을 해석하기 어렵고, 별도 금융 사이트를 다시 확인해야 한다.
- 결정: 홈은 주요 시장 기준선 → 오늘의 이상 징후 → 특수 단서와 사건 순으로 구성한다.
- 범위: KOSPI, NASDAQ 계열, 반도체, Bitcoin, Gold, USD/KRW 중 5~7개를 현재 값·변화율·작은 과거 차트로 제공한다.
- 경계: 기준선은 해석을 위한 계기판이며 상세 호가·매매·다수 보조지표를 제공하는 범용 금융 포털로 확장하지 않는다.
- 선택 이유: 뻔한 기초 정보라도 특수 단서의 비교 기준이자 반복 방문의 최소 효용이며, 사용자의 탐색 이탈을 줄인다.
- 재검토 트리거: 기준선 사용률이 낮거나 작은 화면에서 오늘의 과열 단서 발견을 방해할 때 구성·위치·개수를 축소한다.
- 검증 방법: 홈 10초 이해도 테스트, 기준선 상호작용과 외부 이탈 측정, 모바일 화면 밀도 확인.
- 영향받는 문서와 코드: `@product`, `@design`, `@architecture`, `@roadmap`, 홈 기준선 Application Service와 UI.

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
- 검증 방법:
- 영향받는 문서와 코드:
```
