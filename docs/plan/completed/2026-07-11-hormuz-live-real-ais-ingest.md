---
id: 2026-07-11-hormuz-live-real-ais-ingest
phase: 5
status: completed
created: 2026-07-11
completed: 2026-07-12
---

# Phase 5 — 호르무즈 실시간 AIS 데이터 연동

## 작업 계약

- 작업 ID: `2026-07-11-hormuz-live-real-ais-ingest`
- 현재 Phase: Phase 5
- 통합 상태: completed. 무료 source gate 결과, 분 단위 호르무즈 선박 좌표를 안정적으로 제공할 수 없어 사용자 UI 노출을 중단하고 내부 adapter와 저장 경계만 보존한다.
- 목표: `호르무즈 해협 실시간` 화면이 샘플 데이터가 아니라 서버가 수집·정규화·저장한 최신 AIS snapshot을 읽도록 만든다.
- 관련 컨텍스트: [호르무즈 V0 계획](../completed/2026-07-11-hormuz-live-surface.md), [호르무즈 route README](../../../apps/web/src/app/hormuz-live/README.md), [시스템 기준](../../development/architecture.md#기술-기준선), [코드 배치 기준](../../development/code.md#코드-배치와-네이밍), [데이터 신뢰도 표현](../../development/design.md#데이터-신뢰도-표현)
- 허용 변경 범위: `packages/hormuz-live` 신규 source normalization package, DB schema/migration/repository, `packages/jobs` AIS 수집 job 또는 collector CLI, scheduler registry/status, Valkey hot snapshot cache, 30분 summary 저장, 1시간 rollup 저장, `/api/hormuz-live/snapshot` read path, `/hormuz-live` route-local README와 상태 UI, summary/rollup retention job, fixture/provider contract tests, integration tests, 운영 문서.
- 변경 금지 범위: 사용자 브라우저에서 AISStream 직접 호출, 사용자별 WebSocket 연결, MarineTraffic/VesselFinder scraping 또는 재표시, AIS 원천 payload 전체 재배포, 유료 source 전제, 봉쇄·전쟁·통행 안전 단정 문구, Brent/WTI/EIA 같은 공통 시장 지표 수집.
- 완료 조건: 환경변수로 실제 provider가 설정되면 수집 job이 최신 호르무즈 bounding box AIS 관측을 저장하고, `/hormuz-live`와 `/api/hormuz-live/snapshot`은 저장 snapshot을 반환한다. source 지연·실패·비어 있음은 UI에 명시하며, provider 미설정 환경은 fixture fallback이 아니라 `missing/config_required` 상태를 표시한다.
- 실행할 검증: `node scripts/harness/check-docs.mjs`, provider fixture contract test, AISStream normalizer unit test, DB migration/repository integration test, hot cache write/read test, 30분 summary aggregation test, 1시간 rollup aggregation test, ingestion job success/empty/failure/throttle-close reconnect test, retention purge job test, scheduler registration/status test, web route test, `/hormuz-live` component smoke test, `CI=true pnpm typecheck`, `CI=true pnpm lint`, `CI=true pnpm --filter web build`, `git diff --check`, provider key가 있는 로컬 환경에서 10분 source smoke.
- 결정 변경: 무료 AIS source의 장기 운영 조건, upstream WebSocket collector 방식, 새 `packages/hormuz-live` 경계가 확정되면 개발 결정 기록에 남긴다.

## 시작 기준

작업 시작 시점의 `/hormuz-live`는 fixture snapshot을 반환했다.

```text
web RSC
→ getHormuzLiveSnapshot()
→ fixture vessels
client
→ TanStack Query 90초 polling
→ /api/hormuz-live/snapshot
→ fixture snapshot
```

이번 작업은 UI를 다시 크게 바꾸지 않는다. 지도, 평균 속도, 원활 선박, 저속 선박, 정체 선박 카드의 정보 구조는 유지하고 데이터 source만 fixture에서 저장 snapshot으로 교체한다.

## 진행 기록

2026-07-11 구현 1차:

- `packages/hormuz-live` package를 추가해 `HormuzLiveSnapshot`, vessel observation, source run, summary, rollup, cache contract를 route-local 코드에서 분리했다.
- 90초 최신 선박 위치는 Valkey hot snapshot cache에 두고, PostgreSQL에는 30분 summary와 1시간 rollup만 저장하는 helper와 repository 경계를 추가했다.
- `hormuz_ais_summaries`, `hormuz_ais_hourly_rollups`, `hormuz_ais_source_runs` migration과 Drizzle repository를 추가했다.
- `packages/jobs`에 provider 독립 `warmHormuzLive` handler를 추가했다. 실제 AIS provider adapter가 들어오면 이 handler가 latest snapshot cache write와 30분 summary upsert를 수행한다.
- `/hormuz-live` web read path는 fixture fallback을 제거하고 Valkey latest snapshot cache만 읽도록 바꿨다. cache miss/read failure는 `missing` snapshot으로 낮춘다.

2026-07-11 구현 2차:

- AISStream raw message normalizer를 추가했다. `PositionReport`, `StandardClassBPositionReport`, `ExtendedClassBPositionReport`, `ShipStaticData`, `StaticDataReport`를 provider 독립 vessel observation/static data로 변환한다.
- `packages/jobs`에 AISStream WebSocket snapshot provider와 `hormuz-live:smoke-aisstream` source gate CLI를 추가했다.
- scheduler registry에 `HORMUZ_AIS_PROVIDER=aisstream`일 때만 `hormuz-live:warm` job을 등록하도록 연결했다.
- 실제 AISStream smoke 결과:
  - 전 세계 bbox 5초 smoke: `succeeded`, raw 640 messages, usable observations 527. API key와 subscription format은 정상.
  - 호르무즈 기본 bbox 90초 smoke: `empty`, raw 0 messages. 현재 무료 AISStream coverage만으로는 호르무즈 화면을 실데이터로 채우기 어렵다.

2026-07-11 coverage 진단:

- 호르무즈 기본 bbox `26.05,55.55,26.95,56.95` 120초 smoke: `empty`, raw 0 messages.
- 호르무즈 주변 광역 bbox `24,52,29,60` 180초 smoke: `empty`, raw 0 messages.
- 푸자이라/오만만 입구 후보 bbox `24.6,55.8,25.8,57.4` 120초 smoke: `empty`, raw 0 messages.
- 싱가포르 해협 대조군 bbox `1.0,103.4,1.6,104.2` 30초 smoke: `succeeded`, raw 8 messages, usable observations 7.
- 전 세계 bbox `-90,-180,90,180` 10초 smoke: `succeeded`, raw 1,260 messages, usable observations 1,026.
- 결론: bbox 지정이나 parser 자체의 전역 고장은 아니다. 현재 AISStream 무료 feed는 호르무즈/오만만 주변 coverage가 없거나, 해당 지역 메시지를 무료 stream으로 전달하지 않는 것으로 본다. 기본 bbox는 해협 핵심 통로를 포함하지만, 제품 bbox는 해협과 양쪽 접근로를 함께 보기 위해 후속에서 넓히는 편이 맞다. 다만 bbox를 넓혀도 AISStream에서는 raw message가 들어오지 않았다.

2026-07-11 rate-limit/bbox 추가 진단:

- rate limit 가능성을 분리하기 위해 `호르무즈 확장 bbox → 싱가포르 대조군 → 같은 싱가포르 대조군 반복` 순서로 실행했다.
- 호르무즈 확장 bbox `24.4,54.7,27.4,58.2` 90초 smoke: `empty`, raw 0 messages.
- 직후 싱가포르 대조군 bbox `1.0,103.4,1.6,104.2` 30초 smoke: `succeeded`, raw 11 messages, usable observations 8.
- 같은 싱가포르 bbox 반복 30초 smoke: `succeeded`, raw 4 messages, usable observations 4.
- UAE/Jebel Ali 인근 bbox `24.7,54.6,25.6,55.6` 60초 smoke: `empty`, raw 0 messages.
- 결론: 호르무즈 테스트 직후 같은 계정/프로세스에서 싱가포르가 연속 성공하므로, 호르무즈 0건을 rate limit로 설명하기는 어렵다. 또한 호르무즈 기본 bbox가 좁은 문제는 있었지만, 해협·접근로 확장 bbox와 UAE 항만권 bbox도 raw 0이므로 현재 문제는 특정 bbox 오선정보다 AISStream의 Gulf 권역 coverage 부재 가능성이 더 크다.

2026-07-12 대체 source 진행:

- AISHub 공식 API는 `latmin`, `latmax`, `lonmin`, `lonmax`, `interval` 기반 HTTP polling을 지원하고, 1분보다 자주 호출하면 빈 응답을 반환한다고 명시한다.
- AISHub는 일반 공개 무료 API가 아니라 contributor network다. 가입 조건은 operational AIS station과 raw NMEA feed 제공이며, aggregated data API access는 feed 품질 조건을 충족해야 한다.
- public station export 기준 Gulf 주변 후보는 UAE Abu Dhabi/Zayed Military City station이 최신 시각으로 보인다. 다만 호르무즈 바로 옆 station은 확인되지 않았으므로 실제 vessel API source gate가 필요하다.
- 로컬 `AISHUB_USERNAME`은 없고, username 없이 vessel API를 호출하면 HTTP 200/content-length 0으로 끝난다. 가입 조건도 현재 운영 조건과 맞지 않으므로 AISHub는 무료 대체 후보에서 제외한다.
- 제품 기본 bbox는 해협 핵심부만 보는 기존 `26.05,55.55,26.95,56.95`에서 해협과 양쪽 접근로를 포함하는 `24.4,54.7,27.4,58.2`로 넓힌다.

2026-07-12 전세계 구독 검증:

- AISStream 전세계 bbox `-90,-180,90,180`을 구독한 뒤 서버가 아니라 로컬에서 호르무즈/Gulf bbox를 필터링했다.
- 120초 스캔: raw 15,053, parsed 15,053, position 15,051, parse error 0. `hormuz_core`, `hormuz_wide`, `gulf_broad`는 모두 0건이고, 싱가포르 대조군은 19건/18 unique MMSI였다.
- 600초 스캔: raw 74,660, parsed 74,660, position 74,646, parse error 0. `hormuz_core`, `hormuz_wide`, `gulf_broad`, `uae_ports`는 모두 0건이고, 싱가포르 대조군은 122건/68 unique MMSI였다.
- 결론: API key, WebSocket, parser, 전세계 stream 수신은 정상이다. bbox 구독 문제보다 AISStream 무료 feed에 Gulf/Hormuz/UAE 항만권 좌표가 포함되지 않는다는 설명이 가장 강하다.

최종 처리:

- `/hormuz-live` route와 AISStream adapter, provider-independent contract, scheduler job 경계는 보존한다.
- `HORMUZ_AIS_PROVIDER`의 기본값은 계속 `disabled`다.
- 사용자가 실데이터로 오해하지 않도록 사이트 네비게이션의 `호르무즈 해협 실시간` 탭은 제거한다.
- 새 무료 또는 유료 source가 source gate를 통과하기 전까지 사용자-facing 실시간 지도 기능은 재개하지 않는다.

후속 후보:

- 무료 실시간 AIS source를 추가로 찾더라도 `계정 조건 → API 호출 성공 → 호르무즈 bbox 비어 있지 않음`을 먼저 통과해야 한다.
- Global Fishing Watch는 약 96시간 지연 AIS vessel presence라 실시간 지도 대체가 아니라 평시 대비 통행 밀도 baseline 후보로만 검토한다.
- UKMTO 사건/경보는 공식 사건 확인 layer 후보지만, 자동 수집은 terms와 안정적인 feed 여부를 확인한 뒤 별도 계획으로만 진행한다.

## Source 전략

무료 source는 안정성을 보장하지 않는다. 따라서 구현은 provider 하나를 맹신하지 않고 `provider contract + source health + fallback state`를 먼저 둔다.

### 1차 후보: AISStream

- 서버 측 WebSocket collector 후보.
- 호르무즈 bounding box와 `PositionReport`, `StandardClassBPositionReport`, `ExtendedClassBPositionReport`, 가능한 경우 static data 메시지를 구독한다.
- API key는 서버 환경변수에만 둔다.
- 브라우저 직접 연결은 금지한다. AISStream 문서는 CORS 미지원과 API key 노출·throttling 위험 때문에 backend consume 패턴을 권장한다.
- beta이고 SLA가 없으며 API model 안정성이 보장되지 않으므로, provider failure를 정상 상태로 취급한다.

### 제외 후보: AISHub

- HTTP polling fallback 후보.
- 1분보다 자주 호출하지 않는다. AISHub 문서는 더 잦은 호출 시 빈 응답을 반환한다고 명시한다.
- member/contributor 조건상 operational AIS station과 raw NMEA feed 제공이 필요하다.
- 현재 프로젝트 운영 조건에서는 가입 조건을 맞출 수 없으므로 provider 구현 후보에서 제외한다.

### 무료 대안 재정의

현재까지 확인한 무료 source로는 `분 단위 호르무즈 선박 좌표 지도`를 안정적으로 제공하기 어렵다. 따라서 대안은 다음 두 축으로 분리한다.

1. 실시간 선박 좌표
   - AISStream은 key와 parser는 정상이나 Gulf/Hormuz coverage가 0건으로 확인됐다.
   - AISHub는 contributor 조건 불충족으로 제외했다.
   - 추가 후보는 코드를 작성하기 전에 `계정 조건 → API 호출 성공 → 호르무즈 bbox 비어 있지 않음`을 먼저 확인한다.
   - source gate를 통과하지 못하면 지도는 `source_unavailable` 상태로 표시하고 샘플 선박을 실데이터처럼 보여주지 않는다.
2. 상황 판단 지표
   - Global Fishing Watch `public-global-presence:latest`는 AIS vessel presence를 제공하지만 데이터가 약 96시간 지연된다. 실시간 지도 대체가 아니라 평시 대비 통행 밀도 baseline 후보로만 검토한다.
   - UKMTO Recent Incidents, Warnings, Advisories는 공식 사건 확인 layer 후보지만, 자동 수집은 terms와 안정적인 feed 여부를 확인한 뒤 서버 side polling으로만 진행한다.
   - 이 축은 선박별 실시간 위치 대신 `공식 사건 발생 여부`, `최근 며칠 통행 밀도`, `시장/해운 proxy`를 조합해 “문제인지 아닌지”를 설명하는 방향이다.

### Source Gate

구현 착수 전 또는 첫 PR 안에서 다음을 확인한다.

- AISStream API key 발급 가능 여부
- 호르무즈 bounding box에서 10분 smoke 수집 시 비어 있지 않은 snapshot 확보 여부
- AISHub 계정 조건과 1분 polling 가능 여부: contributor 조건 불충족으로 제외
- Global Fishing Watch API token 조건과 `public-global-presence:latest`의 호르무즈 bbox report 가능 여부
- UKMTO incident/warning/advisory source의 자동 수집 가능 여부
- 실제 source가 비어 있을 때 화면을 `missing` 또는 `delayed`로 낮추는 동작

source smoke가 실패하면 실제 수집 구현을 강행하지 않고, provider contract와 `config_required/source_unavailable` 상태까지만 병합한다.

## 데이터 흐름

```text
long-running jobs collector container
→ packages/hormuz-live provider adapter
→ normalize vessel observations
→ latest-by-MMSI dedupe window
→ compute snapshot summary
→ Valkey hot snapshot cache 갱신
→ 30분 단위 PostgreSQL summary 저장
→ 1시간 단위 PostgreSQL rollup 저장
web RSC
→ hormuz latest snapshot read service
client
→ TanStack Query 90초 polling
→ /api/hormuz-live/snapshot
→ cached latest snapshot
```

사용자 수가 늘어도 외부 AIS source 호출 수는 사용자 수와 무관해야 한다. 브라우저는 내 서버의 cached snapshot만 읽는다. 최신 지도 표시를 위한 선박별 위치는 Valkey hot cache에 두고 짧은 TTL로 갱신한다. PostgreSQL은 장기 비교에 필요한 집계값만 저장한다.

AISStream처럼 upstream WebSocket을 유지해야 하는 provider는 Next.js runtime이나 Serverless function 안에서 실행하지 않는다. local/prod Docker Compose의 `scheduler` 또는 별도 `jobs` 컨테이너처럼 장시간 실행 가능한 프로세스에서만 collector를 띄운다. 배포 환경이 Serverless만 허용되는 경우 AISStream collector는 구현하지 않고, 별도 source gate를 통과한 HTTP polling provider가 없다면 이 계획을 보류한다.

## 데이터 모델 초안

최소 테이블 후보:

```text
hormuz_ais_summaries
hormuz_ais_hourly_rollups
hormuz_ais_source_runs
```

`hormuz_ais_summaries`:

- `id`
- `provider`
- `window_started_at`
- `window_ended_at`
- `freshness`
- `sample_count`
- `vessel_count`
- `tanker_count`
- `average_speed_knots`
- `median_speed_knots`
- `slow_or_stopped_count`
- `stopped_count`
- `empty_count`
- `source_message`
- `created_at`

`hormuz_ais_hourly_rollups`:

- `provider`
- `hour_started_at`
- `summary_count`
- `avg_vessel_count`
- `avg_tanker_count`
- `avg_speed_knots`
- `p50_speed_knots`
- `avg_slow_or_stopped_count`
- `avg_stopped_count`
- `empty_count`
- `created_at`

`hormuz_ais_source_runs`:

- `provider`
- `started_at`
- `finished_at`
- `status`
- `message_count`
- `summary_id`
- `error_summary`

상세 선박 위치는 기본적으로 PostgreSQL에 저장하지 않는다. API 응답은 Valkey hot snapshot을 읽어 현재 `HormuzLiveSnapshot` shape를 유지하되 `source.provider`가 `fixture`가 아닌 실제 provider가 될 수 있게 한다.

Valkey hot snapshot 후보:

```text
key: hormuz-live:latest-snapshot
ttl: 5~15분
value: current HormuzLiveSnapshot JSON
```

hot snapshot은 실시간 지도 표시를 위한 현재 상태다. 재시작이나 cache loss가 발생하면 화면은 `missing` 또는 마지막 DB summary 기반 `stale` 상태로 낮춘다. cache loss를 막기 위해 상세 vessel row를 DB에 계속 적재하지 않는다.

## Retention 정책

상세 선박 위치 행은 기본적으로 DB에 보존하지 않는다. 90초 단위로 수십~수백 개 선박 row를 180일 쌓으면 row 수와 index, backup 크기만 커지고, 현재 화면과 평소 대비 비교에는 과하다.

- Valkey `hormuz-live:latest-snapshot`: 5~15분 TTL
- `hormuz_ais_summaries`: 30분 단위 summary, 기본 180일 보존
- `hormuz_ais_hourly_rollups`: 1시간 단위 rollup, 기본 365일 보존 후보
- `hormuz_ais_source_runs`: 기본 30일 보존
- 상세 vessel row가 필요한 디버깅 모드는 별도 feature flag가 있을 때만 짧게 켠다. production 기본값은 disabled다.
- purge job은 `packages/jobs`에 두고, 삭제 전후 row count와 cutoff를 job run에 기록한다.
- retention 기간은 환경변수로 조정 가능하게 하되, production 기본값은 무제한 보존이 아니어야 한다.

## 수집 정책

### AISStream collector

- 하나의 서버 프로세스가 upstream WebSocket 하나를 유지한다.
- reconnect는 jitter가 있는 exponential backoff를 사용한다.
- close/error/throttle-like message를 source run 상태로 기록하고, 연속 실패 시 snapshot freshness를 `failed` 또는 `stale`로 낮춘다.
- message burst가 들어와도 in-memory buffer는 MMSI 최신값 중심으로 제한하고, window당 처리 상한을 둔다.
- 90초 단위로 in-memory buffer를 Valkey hot snapshot으로 flush한다.
- 30분 단위로 summary를 PostgreSQL에 저장하고, 1시간 단위 rollup을 갱신한다.
- 동일 MMSI는 window 안의 최신 관측만 snapshot에 포함한다.
- `time_utc` 또는 message timestamp가 없으면 receive time을 observed fallback으로 쓰고 freshness를 낮춘다.
- 호르무즈 bbox 밖 좌표, invalid MMSI, 좌표 0/0, 비정상 속도는 제외하거나 `unknown`으로 낮춘다.

## Freshness와 UI 상태

기존 상태 이름을 유지한다.

- `fresh`: 최신 snapshot의 대표 관측이 3분 이내
- `delayed`: 3분 초과 15분 이내
- `stale`: 15분 초과
- `missing`: provider 설정은 있으나 표시 가능한 snapshot 없음
- `failed`: 최근 source run 실패, 마지막 정상 snapshot 유지

UI 변경은 작게 유지한다.

- fixture 문구 제거
- source health를 사용자에게 과하게 노출하지 않고 마지막 업데이트 아래 약한 상태 문구로 표시
- provider 미설정이면 지도는 빈 상태 + 설정 필요 문구
- 실제 AIS가 비어 있으면 `현재 표시할 관측 선박 없음`으로 표시하고 위험 없음으로 해석하지 않는다.

## 비교 기준

이번 작업의 1차 목표는 최신 실제 hot snapshot과 30분/1시간 단위 baseline 자료다. 평소 대비 비교는 충분한 summary/rollup history가 쌓인 뒤 후속으로 켠다.

후속 활성화 조건:

- 최소 7일 이상 정상 30분 summary history
- 같은 시간대 30분 비교 window가 30개 이상
- source coverage가 갑자기 바뀌었을 때 비교를 비활성화하는 source health rule

## 구현 단계

1. Source Spike
   - AISStream key와 bbox smoke를 확인한다.
   - AISHub는 contributor 조건 불충족으로 제외한다.
   - 추가 무료 source는 구현 전에 endpoint 접근 조건과 호르무즈 coverage smoke부터 확인한다.
   - 결과를 route README 또는 plan 진행 기록에 남긴다.
2. Contract
   - `packages/hormuz-live`를 만들고 provider 독립 `HormuzVesselObservation`, `HormuzLiveSnapshot`, source run 상태 schema를 둔다.
   - 현재 web route-local fixture type과 중복을 제거한다.
3. Storage
   - Drizzle schema와 migration을 추가한다.
   - 30분 summary repository와 1시간 rollup repository를 만든다.
4. Ingestion
   - AISStream collector는 이미 source gate에서 호르무즈 coverage 실패로 판정했다. 추가 provider가 source gate를 통과할 때만 구현한다.
   - 최신 선박 위치는 90초 단위로 Valkey hot snapshot에만 쓴다.
   - `packages/jobs` CLI와 dev compose job command를 추가한다.
5. Summary/Rollup
   - 30분 summary와 1시간 rollup을 저장한다.
   - 평소 대비 비교에 필요한 최소 근거가 상세 vessel row 없이 보존되는지 확인한다.
6. Retention
   - summary, rollup, source run purge job을 추가한다.
   - 상세 vessel row debug 저장은 production 기본값에서 꺼져 있는지 확인한다.
7. Read Path
   - web RSC와 route handler가 DB/Valkey latest snapshot을 읽게 한다.
   - provider 미설정과 source unavailable 상태를 명확히 반환한다.
8. UI State
   - 기존 카드/지도 레이아웃은 유지한다.
   - missing/failed/empty/delayed copy와 skeleton만 보강한다.
9. Verification
   - fixture contract, normalizer, repository, job, retention, route/component test를 추가한다.
   - WebSocket close, throttle-like error, reconnect backoff, HTTP 429/5xx를 mock으로 검증한다.
   - provider key가 있는 환경에서 10분 smoke를 수행한다.

## 환경변수 초안

```text
HORMUZ_AIS_PROVIDER=fixture|aisstream|disabled
AISSTREAM_API_KEY=
HORMUZ_AIS_BBOX=24.4,54.7,27.4,58.2
HORMUZ_AIS_SNAPSHOT_INTERVAL_SECONDS=90
HORMUZ_AIS_HOT_CACHE_TTL_SECONDS=900
HORMUZ_AIS_SUMMARY_INTERVAL_MINUTES=30
HORMUZ_AIS_ROLLUP_INTERVAL_MINUTES=60
HORMUZ_AIS_STALE_AFTER_SECONDS=900
HORMUZ_AIS_DEBUG_VESSEL_ROWS=false
HORMUZ_AIS_SOURCE_RUN_RETENTION_DAYS=30
HORMUZ_AIS_SUMMARY_RETENTION_DAYS=180
HORMUZ_AIS_ROLLUP_RETENTION_DAYS=365
```

`fixture`는 local/test 전용이다. production 기본값은 `disabled`로 두고, 실제 provider 설정이 없으면 샘플 데이터를 실데이터처럼 보여주지 않는다.

## 남은 위험과 결론

- 무료 AIS coverage가 호르무즈 해협에서 충분하지 않다는 점을 source gate로 확인했다.
- AISStream은 beta이고 SLA가 없다.
- AISHub는 계정·contributor 조건 때문에 현재 무료 운영 후보에서 제외했다.
- 집 서버에서 long-running upstream WebSocket을 안정적으로 유지해야 한다.
- Serverless-only 배포 환경에서는 AISStream collector를 실행할 수 없다.
- 90초 hot snapshot cache가 유실되면 지도는 다음 flush까지 `missing` 또는 `stale` 상태가 될 수 있다.
- 30분 summary만 저장하면 사고 직후의 세부 선박 위치 재현은 어렵다. 이 제품은 실시간 표시와 평소 대비 비교를 우선하고, 상세 항적 보관은 범위에서 제외한다.
- upstream throttle이나 message burst가 발생하면 snapshot 지연이 생길 수 있다.
- OSM public tile 트래픽 증가는 이 작업 범위가 아니며, 기존 tile 전환 트리거를 따른다.

최종 결론: 현재 무료 조건에서는 `호르무즈 해협 실시간`을 분 단위 선박 지도 제품으로 사용자에게 노출하지 않는다. 내부 adapter와 저장 경계는 future source 연결을 위해 남기되, UI 네비게이션에서는 제거한다.
