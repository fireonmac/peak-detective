---
id: 2026-07-11-hormuz-live-surface
phase: 5
status: completed
created: 2026-07-11
completed: 2026-07-11
---

# Phase 5 — 호르무즈 해협 실시간 V0

## 작업 계약

- 작업 ID: `2026-07-11-hormuz-live-surface`
- 현재 Phase: Phase 5
- 통합 상태: completed. PR #48 병합으로 `/hormuz-live` V0 화면이 main에 반영됐다.
- 목표: `호르무즈 해협 실시간` 탭을 추가해 AIS 관측 기반 1~2분 지연 선박 흐름을 보여주고, 사용자가 지도만 보고 오해하지 않도록 통행 이상 요약·외부 확인 링크·공식 사건 링크를 같은 화면에서 해석하게 한다.
- 관련 컨텍스트: [제품 기준](../../product/README.md#제품-원칙), [시장 기준선](../../product/README.md#시장-기준선), [지표와 점수화 원칙](../../product/README.md#지표와-점수화-원칙), [MVP 범위](../../product/README.md#mvp-범위), [화면 후보](../../product/surfaces.md#단서-보드), [시스템 기준](../../development/architecture.md#기술-기준선), [데이터 신뢰도 표현](../../development/design.md#데이터-신뢰도-표현), [디자인 시스템 기준](../../development/design.md#디자인-시스템-기준)
- 허용 변경 범위: 제품·surface 문서, 신규 `/hormuz-live` route-local README와 page, site navigation 탭, 호르무즈 AIS 전용 source normalization package 또는 route-local V0 boundary, AIS snapshot 저장 schema/migration, ingestion job, scheduler registry/status, web read service, route handler, TanStack Query client boundary, 지도 client component, shadcn-map scaffold 또는 Leaflet/React Leaflet 지도 component, 관련 테스트와 운영 문서.
- 변경 금지 범위: 사용자 요청 중 외부 AIS API 직접 호출, MarineTraffic/VesselFinder 화면 scraping 또는 무단 재표시, AIS 관측을 봉쇄·안전·군사 상황으로 단정하는 문구, 투자 추천·매수·매도 신호화, 합성 위험 점수 V0 도입, 실시간 WebSocket 사용자 연결, 무제한 browser polling, OpenStreetMap public tile을 대량 트래픽 CDN처럼 사용하는 운영 전제, AIS 원천 응답 전체 재배포
- 완료 조건: `/hormuz-live`는 `호르무즈 해협 실시간` 탭으로 접근 가능하고, 저장된 최신 snapshot을 기준으로 지도·선박 흐름 요약·외부 확인 링크·공식 사건 링크를 표시한다. 화면은 `AIS 관측 기준 1~2분 지연`과 결측·지연·실패 상태를 숨기지 않으며, 사용자가 지도만 보고 문제 여부를 판단하지 않도록 평소 대비 흐름과 반대 증거를 함께 제공한다.
- 실행할 검증: `node scripts/harness/check-docs.mjs`, source contract fixture test, AIS normalization unit test, DB migration/repository integration test, ingestion job success/partial/failure test, scheduler registry/status test, web route/component test, TanStack Query polling behavior test, 지도 client component smoke test, `CI=true pnpm typecheck`, `CI=true pnpm lint`, `pnpm --filter web build`, `git diff --check`, 구현 후 모바일·데스크톱 수동 확인
- 결정 변경: 제품 결정 기록 필요 가능. 신규 지도 dependency, TanStack Query 도입, AIS source/storage 경계, tile 운영 정책이 확정되면 개발 결정 기록 필요.

## 제품 질문

이 surface는 사용자가 다음 질문을 확인하게 만드는 단서판이다.

- 지금 해협에 배가 보이는가가 아니라, 평소보다 통과 흐름이 줄었는가?
- 유조선·LNG선처럼 에너지 공급에 민감한 선박의 흐름이 달라졌는가?
- 해협 안이나 양 끝에서 저속·정지·대기 후보가 늘었는가?
- 지도상 이상을 외부 지도나 공식 사건 링크로 교차 확인할 수 있는가?
- 공식 해상 보안 alert나 군 당국 발표가 같은 시간대에 있는가?
- AIS 결측·지연·스푸핑 가능성 때문에 반대로 볼 증거는 무엇인가?

제품은 답을 대신 내리지 않는다. `호르무즈 봉쇄`, `전쟁 임박`, `유가 폭등 확정`, `매수·매도 근거` 같은 결론형 문구를 쓰지 않는다.

## V0 화면 원칙

지도는 첫 화면의 중심이지만, 지도만으로 판단하게 만들지 않는다.

첫 화면은 네 묶음으로 구성한다.

1. 지도: 호르무즈 해협 bounding box 안의 최신 AIS 관측 선박 위치
2. 흐름 요약: 현재 관측 선박 수, tanker 수, 저속·정지 후보, 마지막 수신 시각
3. 비교 단서: 최근 90분·24시간·7일 기준의 관측량 변화
4. 맥락 단서: 외부 지도 확인 링크, UKMTO/CENTCOM 등 공식 사건 링크

상태 문구 예시:

- `AIS 관측 기준 1~2분 지연`
- `마지막 정상 수집: 2026-07-11 21:30 KST`
- `지도상 관측 선박은 있으나 평소 대비 통과량 비교 전`
- `저속·정지 후보 증가`
- `공식 사건 링크 없음`
- `AIS source 지연, 마지막 정상 snapshot 표시 중`

금지 문구:

- `해협 봉쇄`
- `통행 안전`
- `위험 확정`
- `유가 급등 신호`
- `전쟁 신호`
- `매수`
- `매도`

## Source 후보와 무료 조건

V0는 무료 또는 무료로 시작 가능한 source만 후보로 둔다. 구현 전에 이용 조건, rate limit, 재표시 조건, attribution, API key 보호 방식을 다시 확인한다.

| 영역 | 후보 source | V0 역할 | 무료 조건과 위험 |
|---|---|---|---|
| AIS 선박 위치 | AISStream | 호르무즈 bounding box 최신 위치 snapshot | 무료 실험 접근 가능성이 높지만 SLA와 장기 무료 조건은 확인 필요. upstream WebSocket이어도 사용자 브라우저는 직접 연결하지 않는다. |
| AIS 선박 위치 | AISHub | 60~90초 단위 polling 후보 | 무료 API가 있어도 contributor 조건이 있을 수 있다. 1분보다 잦은 호출은 피한다. |
| 외부 확인 링크 | MarineTraffic, VesselFinder | 사용자가 직접 열어보는 외부 지도 링크 | 데이터 scraping·재표시는 금지 범위로 둔다. |
| 공식 사건 | UKMTO, US CENTCOM, EIA/IEA/OPEC 공개 페이지 | 수동 또는 반자동 사건 링크 | 자동 scraping은 V0에서 보류하고, 링크·출처·관측 시각 중심으로 시작한다. |

무료로 시작하되, 안정적 장기 운영을 보장하지 않는다. AIS source가 불안정하면 지도는 `source unavailable` 상태로 내리고, 외부 지도 링크와 공식 사건 링크만 유지할 수 있어야 한다.

Brent/WTI/OVX/EIA 같은 공통 시장·에너지 지표는 이번 V0 범위가 아니다. 후속 작업에서 필요성이 확인되면 `market-baselines`의 provider 독립 DTO와 cache/read service를 확장하거나, EIA 재고·SPR처럼 별도 `에너지 수급 현황` 계획과 겹치는 지표는 해당 에너지 수급 경계에서 먼저 소유한다. `hormuz-live`는 이번 작업에서 AIS 흐름과 공식·외부 확인 링크를 조합하는 화면 책임만 가진다.

## 데이터 해석 모델

V0는 합성 위험 점수를 만들지 않는다. 대신 독립 단서를 같은 화면에 둔다.

### 1. AIS 흐름

최소 snapshot 필드:

- 관측 선박 수
- tanker 후보 수
- LNG/LPG 후보 수, source가 안정적으로 제공할 때만
- 해협 통과 corridor 안 선박 수
- 동쪽·서쪽 입구 대기 후보 수
- 저속 후보 수
- 정지 후보 수
- median speed
- 최신 관측 시각
- source freshness status

평소 대비 비교는 source가 충분히 누적된 뒤 활성화한다.

- 최근 90분 평균
- 최근 24시간 같은 시간대
- 최근 7일 같은 시간대
- 비교 기준이 부족하면 `비교 기준 부족`으로 표시한다.

### 2. 후속 시장 반응 후보

V0는 시장 반응 지표를 직접 수집하거나 완료 조건으로 삼지 않는다. 후속 작업에서 필요성이 확인되면 가격 방향을 단정하지 않고 반응 여부만 보조한다.

- Brent, WTI: 현재 또는 마지막 관측값과 1일·5일 변화
- OVX: 원유 변동성 변화
- EIA 재고·SPR: 별도 에너지 수급 read model이 준비된 경우 링크 또는 compact summary로 연결
- 호르무즈 전용 job은 Brent/WTI/OVX/EIA 값을 직접 수집하지 않는다.

### 3. 공식 사건

V0는 자동 뉴스 판정을 하지 않는다.

- 공식 source 링크
- 관측 시각
- 짧은 제목
- 수동 등록 또는 source-specific feed가 명확한 경우만 반자동 수집

사건 링크가 없으면 `공식 사건 링크 없음`이지 `위험 없음`이 아니다.

## 데이터 흐름

권장 흐름:

```text
scheduler
→ hormuz-live:ingest-ais-snapshot
  → free AIS source
  → normalize vessels
  → compute snapshot summary
  → PostgreSQL latest/history 저장
  → Redis/Valkey hot snapshot cache
web RSC
→ latest snapshot read service
→ initial data render
client map island
→ TanStack Query polling
→ /api/hormuz-live/snapshot
→ cached latest snapshot
```

사용자 브라우저는 외부 AIS API에 직접 연결하지 않는다. 외부 source 호출은 scheduler job 하나가 수행하고, 웹은 저장된 snapshot만 읽는다.

`hormuz-live` package가 직접 소유하는 수집 책임은 AIS snapshot과 호르무즈 전용 사건 링크에 한정한다. 공통 시장 지표는 이번 작업에서 구현하지 않으며, source별 계약이 안정화된 shared boundary가 생긴 뒤 화면 조립 단계에서만 호르무즈 해석 문맥과 나란히 둔다.

## Polling 정책

V0는 사용자 WebSocket을 열지 않는다.

- 기본 polling: 90초
- background tab: polling 중지 또는 5분 이상으로 완화
- 실패 시: 기존 snapshot 유지, 오류 label 표시, retry 제한
- 수동 새로고침: 제공
- 동시 접속 대비: API route는 Redis/Valkey hot snapshot 또는 read service cache를 우선 사용
- API 응답: `updatedAt`, `sourceObservedAt`, `freshness`, `etag` 또는 동일 역할의 version field를 포함

TanStack Query를 사용한다.

- `refetchInterval: 90_000`
- `refetchIntervalInBackground: false`
- `staleTime: 90_000`을 기본값으로 refetch cadence와 맞춘다. source freshness threshold가 더 짧거나 길어져야 한다는 근거가 생기면 route-local README에 이유를 남기고 조정한다.
- `retry`는 제한한다.
- query key는 `["hormuz-live", "snapshot"]`처럼 route 책임을 드러낸다.

RxJS는 V0 필수 dependency가 아니다. 다음 조건 중 하나가 생기면 도입을 재검토한다.

- 지도 viewport, 선박 선택, hover, 필터, 검색, layer toggle을 stream으로 합성해야 한다.
- snapshot 사이 위치 보간이나 marker transition을 선언적으로 관리해야 한다.
- AIS source가 WebSocket/SSE로 바뀌고 UI event stream과 결합해야 한다.
- 위험 event windowing, debounce, throttle, replay가 TanStack Query만으로 불편해진다.

## 지도 UI 선택

V0 지도는 client component다. SSR은 지도 자체가 아니라 초기 snapshot, 상태 카드, skeleton, 기본 텍스트를 담당한다.

1차 선택은 `shadcn-map` scaffold다.

- `shadcn-map`은 Leaflet + React Leaflet 기반의 shadcn 스타일 지도 component다.
- npm black-box 의존이 아니라 scaffold된 component를 repo 안에서 소유하는 방식으로만 채택한다.
- 마지막 업데이트가 멈추더라도 Leaflet/React Leaflet 기반 코드를 직접 유지할 수 있어야 한다.
- marker 업데이트나 성능 문제가 생기면 내부 구현을 Leaflet imperative layer로 교체한다.

대안과 전환 기준:

| 옵션 | 채택 시점 | 장점 | 위험 |
|---|---|---|---|
| shadcn-map scaffold | V0 기본 | shadcn UI 톤, 빠른 구현, repo 소유 가능 | wrapper가 업데이트되지 않을 수 있음 |
| React Leaflet 직접 사용 | shadcn-map wrapper가 방해될 때 | 공식 binding, wrapper 감소 | Leaflet lifecycle 제약은 동일 |
| Leaflet imperative layer | marker 수·업데이트 최적화 필요 시 | marker pool과 layer 직접 제어 | React 코드와 imperative 경계 관리 필요 |
| MapLibre GL JS | 선박 수 증가, 방향 아이콘, vector tile, 부드러운 GeoJSON 업데이트 필요 시 | WebGL과 GeoJSON source 업데이트에 강함 | V0 세팅과 스타일 관리가 무거움 |
| 고정 지도 + SVG/Canvas overlay | tile 비용이나 외부 tile 정책이 부담될 때 | 집 서버 부담 최소, 고정 bbox에 적합 | 실제 지도 탐색감이 약함 |

OpenStreetMap public tile을 쓰는 경우 attribution과 사용 정책을 지킨다. 공개 트래픽이 늘면 tile provider, 자체 tile cache, PMTiles 같은 대안을 검토한다.

OSM public tile 전환 트리거 후보:

- `/hormuz-live` WAU 500명 이상
- 하루 tile request 50,000회 이상
- 동시 사용자 50명 이상이 15분 이상 유지되는 운영 패턴 확인
- OSM tile 응답의 429/403, 지연, 차단 징후 확인
- 운영자가 지도 화면을 광고·SNS 유입 중심 surface로 확장하기로 결정

트리거 중 하나가 충족되면 신규 구현을 더하기 전에 tile provider, 자체 tile cache, PMTiles, 또는 고정 지도 + overlay로 전환 계획을 먼저 작성한다.

## Route와 파일 경계 초안

후보 route:

- `/hormuz-live`
- 네비게이션 라벨: `호르무즈 해협 실시간`
- 페이지 제목: `호르무즈 해협 실시간`
- 보조 문구: `AIS 관측 기준 1~2분 지연 통행 현황`

후보 파일:

```text
apps/web/src/app/hormuz-live/
├── README.md
├── page.tsx
├── _components/
│   ├── hormuz-live-board.tsx
│   ├── hormuz-map.tsx
│   ├── hormuz-risk-cards.tsx
│   └── hormuz-snapshot-query.tsx
└── _lib/
    ├── data.ts
    └── view-model.ts

apps/web/src/app/api/hormuz-live/snapshot/route.ts
packages/hormuz-live/
packages/jobs/src/job-handlers/hormuz-live/
```

패키지 이름은 source가 아니라 제품 책임을 말하는 `hormuz-live` 후보로 둔다. AIS source parser만 분리할 필요가 생기면 package 내부에 source adapter로 둔다.

## DB와 cache 초안

최소 저장 후보:

```text
hormuz_vessel_observations
hormuz_snapshots
hormuz_snapshot_vessels
hormuz_events
```

V0에서 원천 AIS 전체 payload를 그대로 저장하지 않는다. 필요한 필드와 source metadata만 보존한다.

최소 vessel 필드:

```ts
interface HormuzVesselObservation {
  mmsi: string;
  vesselName: string | null;
  vesselType: string | null;
  vesselClass: "tanker" | "lng_lpg" | "cargo" | "other" | "unknown";
  latitude: number;
  longitude: number;
  courseDegrees: number | null;
  speedKnots: number | null;
  headingDegrees: number | null;
  observedAt: string;
  receivedAt: string;
  source: "aisstream" | "aishub";
}
```

최소 snapshot 필드:

```ts
interface HormuzLiveSnapshot {
  observedAt: string | null;
  receivedAt: string;
  freshness: "fresh" | "delayed" | "stale" | "missing" | "failed";
  vessels: HormuzVesselObservation[];
  summary: {
    vesselCount: number;
    tankerCount: number;
    slowOrStoppedCount: number;
    medianSpeedKnots: number | null;
    comparisonStatus: "ready" | "insufficient_history";
  };
  source: {
    provider: "aisstream" | "aishub";
    providerLabel: string;
    attributionUrl: string;
    message: string | null;
  };
}
```

TTL 기준 후보:

- fresh: 최신 source observedAt이 3분 이내
- delayed: 3~10분
- stale: 10~60분
- missing: 수집된 값 없음
- failed: 최근 수집 실패, 마지막 정상 snapshot 유지 가능

정확한 threshold는 source 특성과 운영 확인 뒤 route-local README에서 확정한다.

## Acceptance

- [ ] `/hormuz-live` route-local README가 정보 구조, source, 상태 표현, polling, 지도 정책을 정의한다.
- [ ] site navigation에 `호르무즈 해협 실시간` 탭이 추가된다.
- [ ] 지도 client component는 SSR 경계 밖에 있고, 초기 로딩·실패·빈 snapshot 상태를 가진다.
- [ ] TanStack Query provider와 snapshot polling이 route 또는 app 경계에 도입된다.
- [ ] 외부 AIS API key는 서버에만 있고 브라우저 bundle/API 응답에 노출되지 않는다.
- [ ] scheduler job이 90초 수준의 수집 주기 또는 운영상 동등한 cadence로 최신 snapshot을 저장한다.
- [ ] API route는 외부 source를 호출하지 않고 저장된 snapshot/cache만 반환한다.
- [ ] AIS source 지연·실패 시 마지막 정상 snapshot과 상태 문구가 함께 표시된다.
- [ ] 지도 옆에 통과량·tanker·저속/정지·외부 확인 링크·공식 사건 단서가 함께 표시된다.
- [ ] Brent/WTI/OVX/EIA 같은 공통 지표 수집은 이번 작업에 포함하지 않는다.
- [ ] TanStack Query snapshot query는 `refetchInterval: 90_000`, `staleTime: 90_000`, `refetchIntervalInBackground: false`를 기본 정책으로 둔다.
- [ ] AIS 관측 한계와 무료 source 불안정성을 화면과 README에 명시한다.
- [ ] OSM tile 또는 대체 tile 사용 정책과 attribution이 반영된다.
- [ ] 합성 위험 점수와 투자 판단 문구를 도입하지 않는다.

## 검증 로그

- 2026-07-11 문서 계획 고정 전 검증: `node scripts/harness/check-docs.mjs` 통과.
- 2026-07-11 문서 계획 고정 전 검증: `git diff --check` 통과.
- 2026-07-11 구현 시작: route, fixture snapshot, API route, TanStack Query polling, React Leaflet 지도 client island 추가.
- 2026-07-11 구현 시작 검증: `CI=true pnpm --filter web typecheck` 통과.
- 2026-07-11 구현 시작 검증: `CI=true pnpm --filter web lint` 통과.
- 2026-07-11 구현 시작 검증: `CI=true pnpm --filter web test` 통과.
- 2026-07-11 구현 시작 검증: `CI=true pnpm --filter web build` 통과. 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 로컬 확인: `CI=true pnpm --filter web exec next dev --port 3000` 실행 성공. `curl http://127.0.0.1:3000/api/hormuz-live/snapshot`은 fixture JSON 반환 확인. `/hormuz-live` HTML 확인은 기존 site shell의 market strip Redis/Valkey cache 연결 지연으로 60초 timeout.
- 2026-07-11 CSS import 수정: `leaflet/dist/leaflet.css`를 `globals.css`의 CSS `@import`에서 `layout.tsx`의 JS import로 이동해 Tailwind/PostCSS package CSS 해석 오류를 피함.
- 2026-07-11 CSS import 수정 검증: `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 CSS import 범위 수정: Leaflet CSS를 root `layout.tsx`에서 제거하고 `/hormuz-live` segment layout으로 이동해 다른 route가 Leaflet CSS를 전역으로 가져오지 않게 함. `CI=true pnpm --filter web build` 통과.
- 2026-07-11 compose runtime state 보강: dev `up/start`가 web `node_modules`와 `.next` generated volume을 제거하고 컨테이너 시작 시 `CI=true pnpm install --frozen-lockfile`을 실행하도록 변경. prod `up/start`는 web/scheduler image를 no-cache build로 갱신하고 Dockerfile install도 `CI=true pnpm install --frozen-lockfile`로 실행하도록 변경.
- 2026-07-11 compose runtime state 검증: `node --check scripts/ops/compose.mjs`, `node scripts/ops/compose.mjs dev config --quiet`, `node scripts/ops/compose.mjs prod config --quiet` 통과. `docker compose -f docker-compose.yml --project-name peak-detective-prod --env-file .env.prod.example build --no-cache web` 통과. `node scripts/harness/check-docs.mjs`는 구현 중 active plan이 남아 있어 최종 tree gate 규칙에 따라 예상 실패.
- 2026-07-11 지도 label 보강: OSM raster tile의 지역 원문 지명이 화면 이해를 방해하지 않도록 `/hormuz-live` 지도 위에 route-owned 한국어 label overlay를 추가. 초안의 한국어/영어 토글은 제거하고 한국어 overlay만 유지. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과. stale `.next/dev` generated type cache는 삭제 후 typecheck 통과.
- 2026-07-11 지도 카드 정리: grid stretch 때문에 오른쪽 패널 높이에 맞춰 지도 wrapper 아래 빈 영역이 생기던 문제를 `self-start`와 MapContainer radius/background 명시로 정리. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `git diff --check` 통과.
- 2026-07-11 화면 디자인 정리: 카드형 데모 느낌을 줄이고 operational dashboard 톤으로 정리. 상단을 상태 bar와 짧은 제목으로 재구성하고, fixture는 `샘플 데이터` badge로 명확히 표시하며, 요약/교차확인 패널은 nested card 대신 row/divider 구조로 변경. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 화면 노이즈 제거: 지도 overlay 설명문과 긴 해설 문구를 화면에서 제거하고, 상태 패널/관찰값/지도 3열 구조로 재배치. fixture source label과 외부 링크 문구도 짧게 정리. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 지도 중심 레이아웃 정리: 지도를 좌측 주 영역으로 이동하고, 오른쪽 정보 레일은 보더 박스 밀도를 줄여 `bg-card/90` surface와 muted row 중심으로 정리. 지도 확장 버튼과 `Esc`/`돌아가기` 닫기를 지원하는 route-local fullscreen overlay를 추가. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 정보 레일 최소화: 첫 상태 카드, 수동 새로고침 버튼, 교차확인/공식 링크 패널을 화면에서 제거. 지도 좌측 주 영역은 유지하고 오른쪽은 보더 없는 관찰값 레일 하나로 축소. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 페이지 타이틀/업데이트 정리: 다른 surface와 일관되게 광고 아래 visible title `호르무즈 해협 실시간`을 추가. 지도 아래 `마지막 업데이트` 시각을 표시하고, 오른쪽 레일의 수신/원천/간격 metadata와 중복 제목을 제거. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 우측 레일 추가 정리: 오른쪽 레일에서 `호르무즈 해협`, `샘플 데이터`, `지연`, `갱신 중` 상태 표시를 제거하고 관찰값만 남김. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 우측 관찰 카드 재정리: 오른쪽 관찰 레일을 보더 없는 `bg-card/70` rounded surface로 묶고, 항목은 `bg-muted` tone 차이와 숫자 크기로 위계를 부여. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.
- 2026-07-11 사용자-facing 용어 정리: 우측 관찰 카드에서 `snapshot`, `tanker 후보`, `knots/kt`, `AIS 선종 기준`, `샘플 기준` 같은 내부/영문 용어를 제거. `통행 선박`, `유조선`, `느린 선박`, `m/s` 단위로 교체하고 중간 속도는 knots 원천값을 m/s로 환산 표시. `CI=true pnpm --filter web typecheck`, `CI=true pnpm --filter web lint`, `CI=true pnpm --filter web build`, `git diff --check` 통과. build의 첫 sandbox 실행은 Turbopack 내부 포트 바인딩 제한으로 실패했고, 권한 승인 후 통과.

## 남은 위험

- AISStream/AISHub의 무료 이용 조건, rate limit, 재표시 권한, 장기 안정성은 구현 전에 다시 확인해야 한다.
- 무료 tile 사용은 초기 소규모 트래픽에는 가능하더라도 공개 트래픽이 늘면 운영 비용 또는 자체 tile 전략이 필요할 수 있다. `/hormuz-live` WAU 500명 이상, 하루 tile request 50,000회 이상, 동시 사용자 50명 이상 장시간 유지, OSM 429/403·지연·차단 징후 중 하나가 확인되면 tile 전환 계획을 먼저 세운다.
- AIS는 꺼짐, 지연, 스푸핑, 누락이 가능하므로 통행 안전·봉쇄 여부를 단정할 수 없다.
- 집 서버 운영에서는 동시 접속자 수보다 tile 트래픽, API 캐시, DB write cadence가 먼저 병목이 될 수 있다.
- 기존 `에너지 수급 현황` 계획과 유가·EIA 지표가 겹칠 수 있으므로 이번 작업에서는 공통 시장·에너지 지표를 구현하지 않는다. 후속 연동 시에도 호르무즈 화면은 공통 지표 source를 직접 소유하지 않는 원칙을 유지한다.
