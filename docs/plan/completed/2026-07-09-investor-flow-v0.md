---
id: 2026-07-09-investor-flow-v0
phase: 5
status: completed
updated: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — 수급 손바뀜 계약 확정과 pykrx 검증 V0

## 작업 계약

- 작업 ID: `2026-07-09-investor-flow-v0`
- 현재 Phase: Phase 5
- 목표: 개인·외국인·기관·연기금의 매수·매도 흐름을 `/investor-flows` 전용 페이지에서 보여주는 제품·저장·UI·코드 경계를 확정하고, pykrx를 1차 수집 후보로 검증한다.
- 관련 컨텍스트: [지표와 점수화 원칙](../../product/README.md#지표와-점수화-원칙), [시장 기준선](../../product/README.md#시장-기준선), [화면과 페이지 후보](../../product/surfaces.md#정보-구조), [데이터 모델](../../development/architecture.md#데이터-모델), [데이터 신뢰도 표현](../../development/design.md#데이터-신뢰도-표현), [디자인 시스템 기준](../../development/design.md#디자인-시스템-기준), [홈 README](../../../apps/web/src/app/README.md), [무료 공개 지표 전환 V0](../completed/phase-5-free-public-signals-v0.md)
- 허용 변경 범위: 이 실행 계획, `docs/plan/roadmap.md`, `docs/product/surfaces.md`, 제품·개발 결정 기록, 수급 전용 package, Postgres schema와 migration, 수집 job, `/investor-flows` route-local README와 page
- 변경 금지 범위: `packages/market-baselines`에 수급 계약 추가, 브라우저 직접 KRX 호출, 사용자 요청 중 KRX/pykrx 호출, Redis/Valkey 원천 cache 구현, 홈 chart surface 구현, 투자 추천·매수·매도 신호화
- 완료 조건: 수급 손바뀜 제품 계약과 pykrx source guardrail이 확정되고, 수급 전용 package, Postgres 저장, 수집 job, `/investor-flows` 첫 화면이 구현되어 검증된다.
- 실행한 검증: `node scripts/harness/check-docs.mjs`, `CI=true pnpm --filter @peak-detective/investor-flows test`, `CI=true pnpm --filter @peak-detective/investor-flows typecheck`, `CI=true pnpm --dir packages/jobs exec vitest run test/ingest-investor-flows.test.ts`, `CI=true pnpm --filter @peak-detective/db test`, `CI=true pnpm --filter @peak-detective/jobs test`, `CI=true pnpm typecheck`, `CI=true pnpm --filter web test`, `CI=true pnpm lint`, `docker compose config`, `docker compose build investor-flow-ingester`, `git diff --check`

## 제품 질문

이 작업의 목적은 계획을 위한 계획이 아니라, 사용자가 다음 질문을 `/investor-flows`에서 시각적으로 확인하게 만드는 것이다.

- 개인은 언제 순매수를 늘렸고 언제 줄였는가?
- 외국인과 기관은 같은 날짜에 반대로 움직였는가?
- 기관 안에서 연기금은 기관합계와 다른 방향으로 움직였는가?
- 가격, 빚투, 반대매매와 같은 날짜축에서 손바뀜이 어떻게 보이는가?

단정 문구는 쓰지 않는다. `외국인이 팔았다 = 하락`, `개인이 샀다 = 고점`처럼 매수·매도 신호로 표현하지 않는다.

## 확정 사항

- 페이지: `/investor-flows`
- 페이지 레벨: `/insider-trades`와 같은 최상위 전용 페이지
- 제품 성격: 개인·외국인·기관·연기금의 매수·매도·순매수 흐름을 정리하는 수급 손바뀜 보드
- 코드 경계: `market-baselines`가 아니라 수급 전용 domain/package
- 저장 정본: Postgres
- cache: Redis/Valkey는 정본이 아니라 필요 시 파생 read cache
- UI primitive: shadcn `Chart` 사용 가능
- UI 최우선 노출: 일간 KOSPI 수급을 최소 1주일 단위로 한눈에 보여준다.
- 제외: 투자 추천, 매수·매도 신호화, 홈 surface 편입, market strip 편입

## 책임 경계

`market-baselines`는 가격·환율·상품 기준선 책임을 가진다. 수급 손바뀜 계약을 넣지 않는다.

수급 손바뀜은 별도 domain 경계로 다룬다.

- 후보 package: `packages/investor-flows`
- 후보 API namespace: `/api/investor-flow-map`
- 후보 job namespace: `investor-flow`
- 후보 DB table prefix: `investor_flow_*`

수급 데이터는 시장 기준선의 보조 값이 아니라 별도 해석 단서다. provider 응답 정규화, 투자자 구분, 매수·매도·순매수 저장, source 리스크 guardrail은 수급 전용 경계가 소유한다.

## Source 후보 판단

### 1차 수집 후보 — pykrx

pykrx는 KRX 데이터를 Python에서 다루는 데 널리 쓰이는 후보라서 탐색 비용이 낮다. 다만 제품 source로 확정하기 전에 다음을 확인해야 한다.

- 개인·외국인·기관·연기금등 투자자별 매수·매도·순매수 데이터를 원하는 시장 단위로 가져올 수 있는가?
- 연기금은 기관합계와 별도 트랙으로 분리 가능한가?
- KOSPI/KOSDAQ 시장 단위와 개별 종목 단위를 구분할 수 있는가?
- 호출 안정성, rate limit, blocking, 장 종료 후 갱신 지연이 운영 가능한가?
- KRX 원천 데이터의 저장·재표시·상업 이용 리스크를 어떤 경계로 감수할 것인가?

확정 판단:

- pykrx는 1차 검증 후보로 적절하다. 제품 질문과 데이터 형태가 맞는지 빠르게 확인하기 좋다.
- pykrx는 `/investor-flows` V0의 accepted-risk source로 진행한다.
- pykrx는 source 권한을 대신 보장하지 않는다. 다만 수급 데이터의 공공적 성격과 초기 제품 검증 범위를 고려해, 서버 side 저빈도 수집과 트래픽 제한 guardrail 안에서 운영 리스크를 감수한다.

확인 결과:

- pykrx `1.0.51`의 `get_market_trading_value_by_date(from, to, "KOSPI", detail=True)`는 투자자별 거래대금 일별추이 함수다.
- 공식 README 예시는 `날짜` index와 `금융투자`, `보험`, `투신`, `사모`, `은행`, `기타금융`, `연기금`, `기타법인`, `개인`, `외국인`, `기타외국인`, `전체` 컬럼을 반환한다.
- `on` 파라미터로 `매수`, `매도`, `순매수`를 각각 조회할 수 있다.
- 로컬 임시 venv에서 `get_market_ohlcv("20210115", "20210122", "005930")`는 정상 응답했다.
- 같은 환경에서 `get_market_trading_value_by_date("20210115", "20210122", "KOSPI", detail=True)`와 기간합계 함수는 빈 DataFrame 또는 `거래대금` KeyError를 반환했다.
- 이 로컬 확인은 Python 3.9.6 환경에서 pip가 설치한 `pykrx==1.0.51` 기준이다. 현재 pykrx GitHub README는 Python `>=3.10`을 요구하고, KRX 로그인이 필요한 API를 위해 `KRX_ID`, `KRX_PW` 환경변수를 요구한다고 안내한다.
- pykrx issue #244는 KRX Data Marketplace 전환으로 로그인이 필수화된 상황을 다루며, 해당 이슈는 `KRX 로그인 방식 변경 대응` milestone에 묶여 있다.
- Python 3.12.13 임시 venv에 GitHub master 기준 `pykrx==1.2.8`을 설치했고, 로컬 `.env.local`의 `KRX_ID`, `KRX_PW` 환경변수로 최신 로그인 경로를 검증했다.
- 정정된 로컬 자격 증명으로 KRX 로그인 endpoint는 `CD001`, `정상`을 반환했다.
- 최신 pykrx 로그인 세션에서 `get_market_trading_value_by_date("20260701", "20260708", "KOSPI", detail=True)`는 6거래일의 KOSPI 일별 수급을 반환했다.
- `순매수`, `매수`, `매도` 모두 `개인`, `외국인`, `연기금` 컬럼을 포함한다.
- `detail=True` 응답에는 `기관합계` 원천 컬럼이 없고, `금융투자`, `보험`, `투신`, `사모`, `은행`, `기타금융`, `연기금` 합산으로 `기관합계`를 계산할 수 있다.
- raw KRX `MDCSTAT02202`, `MDCSTAT02203` 호출은 `LOGOUT` 400을 반환했다. pykrx의 빈 DataFrame은 이 실패가 `dataframe_empty_handler`에 의해 숨겨진 결과로 보인다.
- KRX `mdiLoader`로 `MDC0201020301` 화면을 열면 로그인 또는 회원가입 필요 alert가 반환된다.
- KRX 메인 화면의 `dbms/MDC/MAIN/MDCMAIN00103` endpoint는 공개 응답을 반환한다. 다만 직전영업일의 `기관`, `외국인`, `개인` 3개 트랙만 제공하고, 일주일 이력과 연기금 트랙을 제공하지 않는다.
- KRX Open API 공식 서비스 목록에는 `유가증권 일별매매정보`, `코스닥 일별매매정보` 등 주식 매매정보 API는 있지만, 현재 공개 목록에서 `투자자별 거래실적` 또는 `투자자별 매매동향` API 명은 확인하지 못했다.
- KRX Data Marketplace 메뉴에는 `마켓데이터 이용약관`, `데이터 구입`, `데이터 분배`, `데이터 라이센스` 경로가 있다.
- KRX 법적고지는 KRX가 제공하는 서비스의 저작권과 기타 지식재산권이 KRX에 있으며, 사전 동의 없는 복제, 전송, 출판, 배포, 방송, 제3자 배포를 금지한다고 안내한다.
- 따라서 pykrx의 함수 계약은 제품 질문에 맞고 최신 pykrx 로그인 Gate와 데이터 availability Gate도 통과했다. KRX 법적고지 리스크는 인지하되, `/investor-flows` V0는 브라우저 직접 요청 없이 서버 job이 저빈도로 수집하고 Postgres 저장값만 화면에 재표시하는 방식으로 진행한다.

### 보류 후보 — KRX 화면 직접 호출

KRX Data Marketplace 화면은 제품 의미 확인에는 가장 직접적이다. 하지만 브라우저나 웹 요청에서 직접 호출하지 않는다. 내부 endpoint 호출, session cookie, submission parameter 의존은 Python 기반 source adapter와 독립 job 경계 안에 둔다.

### 보류 후보 — 증권사·포털 scraping

증권사, 포털 화면은 사용자에게 익숙하지만 약관과 구조 변경 위험이 크다. 공식 또는 승인형 source가 막힐 때만 fallback 후보로 기록한다.

## 저장과 cache 방향

V0의 기준 저장소는 Postgres다.

- 일별 시장·투자자별 원천 관측값을 저장한다.
- 매수대금, 매도대금, 순매수대금을 모두 보존한다.
- source provider, source URL 또는 dataset 식별자, 관측일, 수신시각, 지연·실패 상태를 함께 저장한다.
- 재수집해도 같은 관측일·시장·투자자·provider row가 중복되지 않도록 idempotent upsert 계약을 둔다.
- 기본 unique key는 `(market, observed_on, investor_type, source)`다.
- 조회 인덱스는 `(market, observed_on)`과 `(market, investor_type, observed_on)`을 둔다.

시장 단위 V0는 raw daily row를 기준으로 조회해도 충분하다. 예를 들어 KOSPI/KOSDAQ 2개 시장, 4개 투자자 트랙, 연 250거래일이면 약 2,000 row/year 수준이다. 주간·월간·연간 집계는 `sum(net_buy_amount_krw)`로 계산하되, 종목별·업종별 drill-down처럼 row 수가 커지는 단계에서 `investor_flow_period_summaries` 같은 집계 테이블을 추가한다.

Redis/Valkey는 V0 필수 저장소가 아니다.

- 화면 응답이 느려지거나 동일 집계 요청이 반복될 때 read-through 또는 warm cache로 검토한다.
- source 원천값의 정본 저장소로 쓰지 않는다.
- Postgres에 저장된 값을 빠르게 읽기 위한 파생 cache로만 둔다.

## 최소 데이터 계약 초안

```ts
interface InvestorFlowObservation {
  market: "KOSPI" | "KOSDAQ";
  observedOn: string;
  investor: "individual" | "foreign" | "institutionTotal" | "pension";
  buyAmountBillionKrw: number | null;
  sellAmountBillionKrw: number | null;
  netBuyAmountBillionKrw: number | null;
  source: InvestorFlowSource;
}

interface InvestorFlowSource {
  provider: "pykrx" | "krx" | "vendor";
  providerLabel: string;
  sourceUrl: string | null;
  receivedAt: string;
  status: "fresh" | "delayed" | "stale" | "missing" | "failed";
  delayPolicy: "end-of-day" | "unknown";
}
```

연기금은 제품 범위에서 기관의 하위 주체다. 저장 데이터에는 별도 트랙으로 보존하지만, 첫 화면에서는 기관 합계 안에 포함해 개인·외국인·기관 3개 트랙만 노출한다.

## Page와 UI 계약

shadcn `Chart`는 이 계획에 넣을 수 있다. 다만 새 디자인 결정이 아니라 이미 승인된 UI primitive를 수급 surface에서 사용할지의 구현 선택으로 기록한다.

수급 손바뀜은 `/insider-trades`와 같은 레벨의 전용 페이지인 `/investor-flows`에서 보여준다. 이 페이지는 개인·외국인·기관의 매수·매도·순매수 흐름을 정리하는 수급 보드이며, `/indicators`의 넓은 후보 지표 목록 안에 묻지 않는다.

`/investor-flows`는 source·저장 Gate 통과 전에는 공개 구현하지 않는다. V0 구현 시 route-local README가 화면 계약을 소유한다.

첫 화면에서 가장 먼저 보여줄 것은 일간 KOSPI 수급이다. 사용자는 최소 최근 1주일의 거래일을 가로 흐름으로 한눈에 보고, 각 날짜에서 개인·외국인·기관이 순매수였는지 순매도였는지 즉시 비교할 수 있어야 한다.

초기 UI 우선순위:

1. KOSPI 일간 순매수 흐름: 최근 1주일 이상을 기본 표시한다.
2. 투자자 트랙: 개인, 외국인, 기관을 같은 날짜축에 둔다.
3. 상세 값: hover tooltip에서 매수대금, 매도대금, 순매수대금을 함께 확인한다.
4. 집계 전환: 일간이 기본이고, 주간·월간·연간은 일간 원천값을 묶은 view로 제공한다.
5. KOSDAQ과 종목별·업종별 drill-down은 V0 이후 확장으로 둔다.

적절한 이유:

- 수급 손바뀜은 날짜축, 투자자별 색상, 누적·일별 전환, tooltip, legend가 필요하다.
- 현재 앱에는 shadcn `Chart`와 `recharts`가 이미 들어와 있어 새 의존성 도입 없이 실험할 수 있다.
- design 기준상 Chart는 승인된 도입 범위에 포함되어 있다.

주의할 점:

- Chart 선택이 source·저장 계약보다 앞서면 안 된다.
- 색상만으로 개인·외국인·기관을 구분하지 않고 label과 tooltip을 함께 둔다.
- 모바일에서는 한 화면에 모든 값을 우겨 넣지 않고 누적/일별, 투자자 그룹을 분리할 수 있어야 한다.

## 작업 순서

1. pykrx가 투자자별 시장 수급에 필요한 필드를 제공하는지 확인한다.
2. Python 3.10+ 환경에서 최신 pykrx 로그인 경로를 검증한다. KRX 자격 증명은 대화에 남기지 않고 로컬 환경변수 `KRX_ID`, `KRX_PW`로만 주입한다.
3. KRX 원천 데이터의 저장·재표시·상업 이용 리스크와 accepted-risk 경계를 기록한다.
4. pykrx 기반 source adapter를 브라우저 직접 요청 없이 서버 job 전용으로 제한한다.
5. 다음 작업에서 수급 전용 package, Postgres schema, ingestion job, `/investor-flows` route-local README와 page 구현으로 이동한다.

## 구현 Gate

다음 조건이 충족되면 DB schema, ingestion job, 공개 `/investor-flows` page 구현으로 진행한다.

- KRX 계정 로그인이 성공한다.
- 최소 최근 1주일 KOSPI 일별 수급을 안정적으로 받을 수 있다.
- 개인, 외국인, 기관합계, 연기금 트랙을 구분할 수 있다.
- 매수대금, 매도대금, 순매수대금을 모두 받을 수 있다.
- KRX 법적고지 리스크를 인지하고 accepted-risk source 결정이 기록되어 있다.
- 브라우저 직접 요청과 사용자 요청 중 KRX 호출을 금지한다.
- 서버 job의 장마감 이후 저빈도 수집, backfill throttle, Postgres-only UI 조회 경계가 기록되어 있다.
- 실패·지연·결측 상태를 숨기지 않고 기록할 수 있다.

KRX 메인 공개 endpoint는 직전영업일 3개 트랙만 제공하므로 이 Gate를 통과하지 못한다. 이 endpoint는 수급 화면의 운영 source가 아니라, KRX 공개 화면에 투자자별 매매동향이 존재한다는 참고 증거로만 둔다.

pykrx는 폐기하지 않는다. 다만 Python 3.9에서 설치된 `pykrx==1.0.51`의 비로그인 호출 결과만으로는 구현 Gate를 통과하지 못했으므로, 다음 확인은 Python 3.10+ 최신 pykrx와 KRX 로그인 환경변수 기반으로 진행한다.

2026-07-09 추가 확인 결과, Python 3.12.13과 `pykrx==1.2.8` 환경에서 정정된 로컬 자격 증명은 KRX 로그인 endpoint의 `CD001` 정상 응답을 반환했다. 같은 로그인 세션으로 최소 1주일 KOSPI 일별 수급, 연기금, 매수·매도·순매수 availability도 확인했다. KRX 법적고지 리스크는 제품 결정 D-025와 개발 결정 D-027의 guardrail 안에서 감수한다. 따라서 다음 차단은 source 리스크가 아니라 실제 수급 전용 package, Postgres schema, ingestion job, `/investor-flows` page 구현이다.

## Acceptance

- [x] `/investor-flows`를 내부자 매수·매도 전광판과 같은 레벨의 전용 페이지로 확정함
- [x] `market-baselines`에 수급 계약을 넣지 않는 책임 경계가 기록됨
- [x] Postgres 저장 중심 계약과 Redis/Valkey의 비정본 cache 역할이 기록됨
- [x] 연기금이 기관 하위 주체이며 별도 비교 트랙으로 다뤄진다는 UI/계약 기준이 기록됨
- [x] shadcn `Chart` 사용 여부가 source·저장 계약과 분리된 UI 구현 선택으로 판단됨
- [x] pykrx가 개인·외국인·기관·연기금등 수급 확인에 적절한 1차 검증 후보인지 판단함
- [x] `/investor-flows` 첫 화면의 최우선 정보가 일간 KOSPI 수급 최소 1주일 표시로 기록됨
- [x] Postgres 일별 원천값 저장과 주간·월간·연간 집계 방식이 기록됨
- [x] pykrx를 accepted-risk source로 쓰기 위한 KRX 리스크 guardrail을 기록함
- [x] pykrx 샘플 호출 결과와 현재 실패 원인을 기록함
- [x] pykrx 최신 로그인 지원 경로를 별도 검증 대상으로 기록함
- [x] Python 3.12 + pykrx 1.2.8 로그인 경로 실행 결과를 기록함
- [x] 다음 구현 작업의 허용 변경 범위와 금지 범위가 분명함
- [x] KRX 계정 로그인이 성공함
- [x] 최소 1주일 KOSPI 일별 수급과 연기금 트랙 availability를 확인함
- [x] KRX 법적고지를 확인해 사전 동의 없는 재표시 금지 위험을 기록함
- [x] KRX 원천 데이터의 제한적 스크래핑 리스크를 accepted-risk source 결정으로 기록함
- [x] 브라우저 직접 요청 금지, 서버 job 저빈도 수집, Postgres-only UI 조회 guardrail을 기록함
- [x] 수급 전용 package, Postgres schema, ingestion job, `/investor-flows` page를 구현함

## 진행 로그

### 2026-07-09 — pykrx 1차 확인

- 상태: source Gate 미통과
- 임시 환경: `/private/tmp/pykrx-check`
- 설치: `pykrx==1.0.51`
- 확인:
  - pykrx 공식 README와 설치판 docstring은 `get_market_trading_value_by_date`가 KOSPI 시장 단위 투자자별 거래대금 일별추이를 제공한다고 설명한다.
  - `detail=True` 공식 예시는 연기금 컬럼을 포함한다.
  - `get_market_ohlcv` 샘플 호출은 정상 응답했다.
  - 투자자별 거래대금 일별추이 호출은 빈 DataFrame을 반환했고, 기간합계 호출은 `거래대금` KeyError를 반환했다.
  - 테스트 환경의 Python은 `3.9.6`이고 설치된 pykrx는 `1.0.51`이다.
  - pykrx GitHub README는 Python `>=3.10`과 로그인 필요 API용 `KRX_ID`, `KRX_PW` 환경변수를 안내한다.
  - pykrx issue #244는 KRX Data Marketplace 전환으로 로그인 필수화가 발생했다는 내용을 담고 있다.
  - raw KRX `MDCSTAT02202`, `MDCSTAT02203` 호출은 `LOGOUT`을 반환했다.
  - KRX `MDC0201020301` loader는 로그인 또는 회원가입 필요 alert를 반환했다.
  - KRX 메인 `MDCMAIN00103`은 직전영업일 `기관`, `외국인`, `개인` 수급만 반환했다.
- 판단:
  - pykrx는 API 표면상 1차 후보이며 폐기하지 않는다.
  - Python 3.9 + pykrx 1.0.51 비로그인 확인 결과만으로는 운영 source Gate를 통과하지 못한다.
  - `/investor-flows` 첫 화면 요구는 일간 KOSPI 수급 최소 1주일 흐름이므로, 직전영업일 3개 트랙만 제공하는 KRX 메인 endpoint로는 구현하지 않는다.
  - 다음 판단은 Python 3.10+ 최신 pykrx의 KRX 로그인 경로 검증, KRX 이용 조건 확인, 또는 vendor source 확인이다.

### 2026-07-09 — 최신 pykrx 로그인 경로 확인

- 상태: 로그인 Gate 통과
- 임시 환경: `/private/tmp/pykrx-latest`
- Python: `3.12.13`
- pykrx: GitHub master `fb0d9b3`, package version `1.2.8`
- 로컬 환경변수: repo root의 ignored `.env.local`에 `KRX_ID`, `KRX_PW`를 저장해 사용했다. 값은 커밋하지 않는다.
- 확인:
  - pykrx 최신 README와 소스는 KRX 로그인이 필요한 API를 위해 `KRX_ID`, `KRX_PW`를 사용한다.
  - 로컬 환경변수는 정상 로드됐고 비밀번호 길이도 보존됐다.
  - 정정된 로컬 자격 증명으로 KRX 로그인 endpoint는 `CD001`, `정상`을 반환했다.
  - 이 로그인 확인 단계에서는 추가 수급 데이터 호출을 수행하지 않았다.
- 판단:
  - pykrx는 폐기하지 않는다.
  - 현재 차단은 최신 pykrx 기능 부재나 KRX 계정 인증이 아니라, 로그인 세션에서 수급 데이터가 제품 Gate를 충족하는지 확인하는 것이다.
  - 다음 검증은 자동 재시도 없이 최소 1주일 KOSPI 일별 수급, 연기금 트랙, 매수·매도·순매수 availability만 확인한다.

### 2026-07-09 — 최신 pykrx 수급 availability 확인

- 상태: 데이터 availability Gate 통과
- 임시 환경: `/private/tmp/pykrx-latest`
- Python: `3.12.13`
- pykrx: GitHub master `fb0d9b3`, package version `1.2.8`
- 확인 범위: `20260701`부터 `20260708`까지 KOSPI 시장
- 확인:
  - `get_market_trading_value_by_date(..., on="순매수", detail=True)`는 6거래일, 12개 투자자 컬럼을 반환했다.
  - `get_market_trading_value_by_date(..., on="매수", detail=True)`는 같은 날짜축과 컬럼을 반환했다.
  - `get_market_trading_value_by_date(..., on="매도", detail=True)`는 같은 날짜축과 컬럼을 반환했다.
  - 상세 컬럼은 `금융투자`, `보험`, `투신`, `사모`, `은행`, `기타금융`, `연기금`, `기타법인`, `개인`, `외국인`, `기타외국인`, `전체`다.
  - `기관합계`는 상세 응답의 원천 컬럼이 아니며, 기관 하위 컬럼 합산으로 계산한다.
- 판단:
  - `/investor-flows` 첫 화면의 최소 데이터 shape는 pykrx 최신 로그인 세션으로 만들 수 있다.
  - source 리스크는 accepted-risk 결정과 guardrail로 관리하고, 다음 작업은 실제 구현이다.

### 2026-07-09 — KRX 권한 리스크 확인과 accepted-risk 결정

- 상태: accepted-risk source로 진행
- 확인 source:
  - KRX Data Marketplace 메인: `https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd`
  - KRX 법적고지: `https://info.krx.co.kr/contents/KRX/06/06070200/KRX06070200.jsp`
- 확인:
  - Data Marketplace에는 `마켓데이터 이용약관`, `데이터 구입`, `데이터 분배`, `데이터 라이센스` 경로가 있다.
  - KRX 법적고지는 KRX 제공 서비스의 저작권과 기타 지식재산권이 KRX에 있고, 사전 동의 없는 복제, 전송, 출판, 배포, 방송, 제3자 배포를 금지한다고 안내한다.
- 판단:
  - pykrx 사용만으로 KRX 데이터의 저장·재표시 권한이 risk-free로 확보되지는 않는다.
  - 사용자는 수급 데이터의 공공적 성격과 초기 제품 검증 범위를 고려해 제한적 스크래핑 리스크를 감수하기로 했다.
  - `/investor-flows` V0는 브라우저 직접 요청 없이, 서버 job의 저빈도 수집과 Postgres 저장값 재표시 방식으로 진행한다.
  - 사용자 요청 중 KRX 호출, 브라우저 직접 KRX 호출, 원천 응답 전체 재배포는 금지한다.

### 2026-07-09 — `/investor-flows` V0 구현

- 상태: 완료
- 구현:
  - `packages/investor-flows`를 추가해 pykrx 상세 수급 응답을 provider 독립 observation input으로 정규화한다.
  - `investor_flow_observations` migration과 Drizzle repository를 추가했다.
  - `@peak-detective/jobs`에 `ingest-investor-flows` service, fixture provider, pykrx Python adapter, CLI를 추가했다.
  - `/investor-flows` route-local README, DB 기반 data loader, shadcn Chart 기반 3트랙 순매수 bar chart, 날짜별 hover tooltip, 일간·주간·월간 선택과 선택 단위별 이전/다음 이동을 추가했다.
  - 사이트 navigation에 `/investor-flows`를 추가했다.
- Guardrail:
  - 웹 route는 KRX나 pykrx를 직접 호출하지 않는다.
  - 사용자 요청 중 외부 수집을 하지 않고 Postgres 저장값만 조회한다.
  - pykrx 호출은 job CLI 경계에만 둔다.
- 검증:
  - `node scripts/harness/check-docs.mjs` 통과
  - `CI=true pnpm --filter @peak-detective/investor-flows test` 통과
  - `CI=true pnpm --filter @peak-detective/investor-flows typecheck` 통과
  - `CI=true pnpm --dir packages/jobs exec vitest run test/ingest-investor-flows.test.ts` 통과
  - `CI=true pnpm --filter @peak-detective/db test` 통과
  - `CI=true pnpm --filter @peak-detective/jobs test` 통과
  - `CI=true pnpm typecheck` 통과
  - `CI=true pnpm --filter web test` 통과
  - `CI=true pnpm lint` 통과
  - `git diff --check` 통과

### 2026-07-09 — 수급 일일 수집 스케줄러 운영 연결

- 상태: 완료
- 구현:
  - `@peak-detective/jobs`에 pykrx 수급 스케줄러 CLI를 추가했다.
  - 기본 실행 시각은 `INVESTOR_FLOW_INGEST_RUN_AT_KST=18:30`으로 두고, 주말은 기본 skip한다.
  - 실패 시 기본 30분 간격 3회 재시도하고, 다음 실행 때 최근 10일을 idempotent upsert해 결측을 보정한다.
  - Local Production Compose에 `investor-flow-ingester` 서비스를 추가했다.
  - worker image에 Python 3, pip, `pykrx==1.2.8` 설치 경계를 추가했다.
  - 운영 runbook과 `/investor-flows` route-local README에 자동 수집 경계를 기록했다.
- 검증:
  - `CI=true pnpm --filter @peak-detective/jobs test` 통과
  - `CI=true pnpm --filter @peak-detective/jobs typecheck` 통과
  - `CI=true pnpm lint` 통과
  - `CI=true pnpm typecheck` 통과
  - `node scripts/harness/check-docs.mjs` 통과
  - `docker compose config` 통과
  - `docker compose build investor-flow-ingester` 통과
  - `git diff --check` 통과
