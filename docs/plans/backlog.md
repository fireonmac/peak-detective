# 실행 계획 Backlog

아직 시작하지 않은 Phase별 작업 후보입니다. 현재 상태나 확정 일정이 아니며, 시작 조건이 충족되면 `plans/active/`의 독립 계획으로 구체화합니다. 계획은 만들었지만 선행 조건 때문에 아직 실행하면 안 되는 작업은 `plans/pending/`에 둡니다.

## Phase 1 — 저장소와 개발 환경

- PNPM 버전과 workspace 구성
- `apps/web`, `packages/core`, `db`, `jobs`, `market-baselines`, `design-tokens`
- TypeScript strict, lint, `.gitignore`, `.env.example`
- Next.js App Router, metadata, viewport
- 루트 dev, build, lint, typecheck, test 명령
- DB migration과 ingestion 명령

Checkpoint: 새 환경에서 문서만 보고 설치·typecheck·build를 실행하고 비밀 값이 Git에 포함되지 않아야 합니다.

## Phase 2 — PostgreSQL과 Drizzle

- 개발 DB와 격리된 테스트 DB
- schema export와 migration 구조
- 앱 시작과 migration 실행 분리
- 최소 instrument, definition, observation, job run 테이블
- PK, FK, unique, index, timezone, source metadata
- Repository interface, 최신·기간 조회, idempotent upsert
- 실제 PostgreSQL integration test

Checkpoint: 빈 DB migration, 중복 방지와 기간 조회가 실제 PostgreSQL에서 통과해야 합니다.

## Phase 3 — 첫 데이터 세로 슬라이스

- 시장 기준선 provider 후보를 adapter 뒤에서 비교하고 접근성·비용·이용 조건에 따라 교체
- 외부 응답 validation, timeout, HTTP 오류, rate limit
- source 관측 시각 추출
- Job 실행·부분 성공·실패 기록과 재실행
- Application Service와 UI 독립 DTO
- RSC 기준선 카드와 첫 과열 단서 카드, 변화율, 30일 sparkline, 출처와 기준 시각
- 모든 freshness 상태와 반응형 확인

Checkpoint: 외부 데이터 → DB → Application Service → RSC를 시연하고 API 중단과 중복 실행을 견뎌야 합니다.

## Phase 4 — 디자인 기반

- 화면 정보 구조와 의미 기반 디자인 토큰
- Page Shell, Navigation, Indicator Card, Freshness Badge
- Empty, Error, Skeleton과 접근성 보조 UI
- server data, UI state, URL state 분리
- focus, landmark, heading, label, contrast, reduced motion

## Phase 5 — 다중 지표와 점수

- 지표 5~6개의 adapter, 갱신 주기, 이용 조건
- methodology, snapshot, component 데이터 모델
- 정규화, 방향, 가중치, 결측과 완전성
- 경계값, stale, 누락, 버전 변경과 결정성 테스트
- 포함·제외 단서와 변화 원인 설명
- 상승·하락 근거를 비교하는 포지션 대결판과 구성 근거 drill-down
- 실제 시장 전체 롱·숏 비율로 오인되지 않는 명칭·면책·불완전 상태 검증

## Phase 6 — 차트와 사건일지

- 30일·90일·1년과 개별 지표 overlay
- 날짜·지표·사건 선택 동기화와 URL 저장
- 모바일 touch, 데스크톱 hover
- 요약 문장, 데이터 표, 키보드 탐색
- 지연 로딩, 범위 요청, profile과 필요 시 downsampling

## Phase 7 — PWA

- manifest, 설치 안내와 설치 상태
- 정적 자산, fallback, 마지막 스냅샷 캐시
- 캐시 수명과 안전한 업데이트
- offline, slow network, 새 Service Worker 테스트

## Phase 8 — 관심 종목과 Push

- 익명 설치 또는 계정 모델 결정
- 관심 종목과 권한 검사
- 권한 요청, subscription 수명주기
- 중복 방지, 발송 기록, 재시도와 deep link
- 설치·권한·클릭 측정

## Phase 9 — 품질·운영·보안

- domain, repository, component, E2E, job, migration test
- 환경변수, server-only, 입력 검증, 인증·인가와 보안 헤더
- 오류, Job, 소스, 완전성과 Push 관측
- 실패 Job 재실행과 지표 제외 관리자 기능
- 페이지, bundle, query, 이미지와 cache 성능 예산

## Phase 10 — 배포와 공개

- 공개 표시할 모든 외부 데이터의 상업 이용·재배포·출처 표시·보관 조건 최종 확인
- 웹·DB·Scheduler·관측·백업 인프라 결정
- install → verify → migration → deploy → smoke
- rollback, migration 실패, 소스 장애와 backfill 절차
- 소개, 면책, 방법론, 출처, 개인정보와 삭제 요청

## Phase 11 — 제품 검증

- 재방문, 방문 일수, 기능 사용률
- 설치, 알림, 공유와 데이터 오류
- 사용자 5명 이상 인터뷰
- 점수 이해, 모바일 불편, 앱·알림·제보 수요
- 개선·수정·확장·축소·중단 판정

Checkpoint: 사용자 게시물 없이도 반복 방문 가치가 확인되고, 커뮤니티 진입 Gate 충족 여부를 판단할 수 있어야 합니다.

## Gate 통과 후 — 커뮤니티

- 링크 중심 인간지표 제보와 운영자 검수
- 공감·과장 평가와 신고·삭제·제재
- 숏 thesis와 선택적 포지션 인증
- 롱·숏 양쪽의 결과 복기와 기여자 평판
- 제한적 토론

이 항목은 Phase 11 결과와 [@roadmap의 커뮤니티 Gate](../roadmap.md#장기-확장-gate)를 통과하기 전에는 활성 계획으로 승격하지 않습니다.
