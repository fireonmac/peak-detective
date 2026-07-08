---
id: 2026-07-09-investor-flow-v0
phase: 5
status: pending
updated: 2026-07-09
---

# Phase 5 — 수급 손바뀜 계약 확정과 pykrx 검증 V0

## 작업 계약

- 작업 ID: `2026-07-09-investor-flow-v0`
- 현재 Phase: Phase 5
- 목표: 개인·외국인·기관·연기금의 매수·매도 흐름을 `/investor-flows` 전용 페이지에서 보여주는 제품·저장·UI·코드 경계를 확정하고, pykrx를 1차 수집 후보로 검증한다.
- 관련 컨텍스트: [지표와 점수화 원칙](../../product/README.md#지표와-점수화-원칙), [시장 기준선](../../product/README.md#시장-기준선), [화면과 페이지 후보](../../product/surfaces.md#정보-구조), [데이터 모델](../../development/architecture.md#데이터-모델), [데이터 신뢰도 표현](../../development/design.md#데이터-신뢰도-표현), [디자인 시스템 기준](../../development/design.md#디자인-시스템-기준), [홈 README](../../../apps/web/src/app/README.md), [무료 공개 지표 전환 V0](../completed/phase-5-free-public-signals-v0.md)
- 허용 변경 범위: 이 실행 계획, `docs/plan/roadmap.md`, `docs/product/surfaces.md`, source 후보 조사 기록, 수급 전용 domain/package 경계 초안
- 변경 금지 범위: `packages/market-baselines`에 수급 계약 추가, KRX live HTTP 수집 구현, DB migration, ingestion job, Redis/Valkey cache 구현, 홈 chart surface 구현, 투자 추천·매수·매도 신호화
- 완료 조건: 확정된 수급 손바뀜 제품 계약과 남은 pykrx 검증 항목이 분리되고, pykrx의 데이터 shape·운영 안정성·source 권한 Gate 통과 여부에 따라 다음 구현 범위가 결정된다.
- 실행할 검증: `node scripts/harness/check-docs.mjs`, 문서 diff self-review. 하네스가 바뀌면 `pnpm test:harness`를 추가한다.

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

수급 데이터는 시장 기준선의 보조 값이 아니라 별도 해석 단서다. provider 응답 정규화, 투자자 구분, 매수·매도·순매수 저장, source 권한 Gate는 수급 전용 경계가 소유한다.

## Source 후보 판단

### 1차 수집 후보 — pykrx

pykrx는 KRX 데이터를 Python에서 다루는 데 널리 쓰이는 후보라서 탐색 비용이 낮다. 다만 제품 source로 확정하기 전에 다음을 확인해야 한다.

- 개인·외국인·기관·연기금등 투자자별 매수·매도·순매수 데이터를 원하는 시장 단위로 가져올 수 있는가?
- 연기금은 기관합계와 별도 트랙으로 분리 가능한가?
- KOSPI/KOSDAQ 시장 단위와 개별 종목 단위를 구분할 수 있는가?
- 호출 안정성, rate limit, blocking, 장 종료 후 갱신 지연이 운영 가능한가?
- KRX 원천 데이터의 저장·재표시·상업 이용 조건을 충족하는가?

확정 판단:

- pykrx는 1차 검증 후보로 적절하다. 제품 질문과 데이터 형태가 맞는지 빠르게 확인하기 좋다.
- 운영 source로는 확정하지 않는다. pykrx는 source 권한을 대신 보장하지 않으며, KRX 원천 데이터의 자동 접근·저장·재표시 조건은 별도 Gate다.
- 현재 확인 결과만으로는 pykrx를 `/investor-flows` V0의 단독 source로 채택하거나 폐기하지 않는다. 최소 1주일 일간 KOSPI 수급과 연기금 트랙을 안정적으로 받을 수 있어야 구현 Gate를 통과한다.

확인 결과:

- pykrx `1.0.51`의 `get_market_trading_value_by_date(from, to, "KOSPI", detail=True)`는 투자자별 거래대금 일별추이 함수다.
- 공식 README 예시는 `날짜` index와 `금융투자`, `보험`, `투신`, `사모`, `은행`, `기타금융`, `연기금`, `기타법인`, `개인`, `외국인`, `기타외국인`, `전체` 컬럼을 반환한다.
- `on` 파라미터로 `매수`, `매도`, `순매수`를 각각 조회할 수 있다.
- 로컬 임시 venv에서 `get_market_ohlcv("20210115", "20210122", "005930")`는 정상 응답했다.
- 같은 환경에서 `get_market_trading_value_by_date("20210115", "20210122", "KOSPI", detail=True)`와 기간합계 함수는 빈 DataFrame 또는 `거래대금` KeyError를 반환했다.
- 이 로컬 확인은 Python 3.9.6 환경에서 pip가 설치한 `pykrx==1.0.51` 기준이다. 현재 pykrx GitHub README는 Python `>=3.10`을 요구하고, KRX 로그인이 필요한 API를 위해 `KRX_ID`, `KRX_PW` 환경변수를 요구한다고 안내한다.
- pykrx issue #244는 KRX Data Marketplace 전환으로 로그인이 필수화된 상황을 다루며, 해당 이슈는 `KRX 로그인 방식 변경 대응` milestone에 묶여 있다.
- Python 3.12.13 임시 venv에 GitHub master 기준 `pykrx==1.2.8`을 설치했고, 로컬 `.env.local`의 `KRX_ID`, `KRX_PW` 환경변수로 최신 로그인 경로를 검증했다.
- 최신 pykrx는 로그인 시도까지 수행했지만 `KRX 로그인 실패: 자격 증명을 확인하세요.`를 반환했다. 환경변수 로딩과 비밀번호 길이는 정상 확인했으므로 shell quoting 문제로 보지 않는다.
- KRX 로그인 endpoint는 `CD007`과 `패스워드 오류수에 의한 잠금`을 반환했다. 추가 자동 재시도는 하지 않는다.
- raw KRX `MDCSTAT02202`, `MDCSTAT02203` 호출은 `LOGOUT` 400을 반환했다. pykrx의 빈 DataFrame은 이 실패가 `dataframe_empty_handler`에 의해 숨겨진 결과로 보인다.
- KRX `mdiLoader`로 `MDC0201020301` 화면을 열면 로그인 또는 회원가입 필요 alert가 반환된다.
- KRX 메인 화면의 `dbms/MDC/MAIN/MDCMAIN00103` endpoint는 공개 응답을 반환한다. 다만 직전영업일의 `기관`, `외국인`, `개인` 3개 트랙만 제공하고, 일주일 이력과 연기금 트랙을 제공하지 않는다.
- KRX Open API 공식 서비스 목록에는 `유가증권 일별매매정보`, `코스닥 일별매매정보` 등 주식 매매정보 API는 있지만, 현재 공개 목록에서 `투자자별 거래실적` 또는 `투자자별 매매동향` API 명은 확인하지 못했다.
- 따라서 pykrx의 함수 계약은 제품 질문에 맞지만, 현재 제공된 KRX 계정으로는 최신 pykrx 로그인 Gate를 통과하지 못했다. 구현 전 KRX Data Marketplace에서 해당 계정 로그인이 실제로 가능한지 확인하고, 가능하면 같은 `KRX_ID`, `KRX_PW` 환경변수로 수급 endpoint를 재검증한다. 동시에 KRX 이용 조건상 자동 수집·저장·재표시가 가능한지 확인한다.

### 보류 후보 — KRX 화면 직접 호출

KRX Data Marketplace 화면은 제품 의미 확인에는 가장 직접적이다. 하지만 내부 endpoint 호출, session cookie, submission parameter에 의존하는 방식은 운영 계약으로 확정하지 않는다.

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

연기금은 제품 범위에서 기관의 하위 주체다. 화면에서는 기관합계와 별도 트랙으로 비교하되, 기관이 아닌 독립 대분류처럼 설명하지 않는다.

## Page와 UI 계약

shadcn `Chart`는 이 계획에 넣을 수 있다. 다만 새 디자인 결정이 아니라 이미 승인된 UI primitive를 수급 surface에서 사용할지의 구현 선택으로 기록한다.

수급 손바뀜은 `/insider-trades`와 같은 레벨의 전용 페이지인 `/investor-flows`에서 보여준다. 이 페이지는 개인·외국인·기관·연기금의 매수·매도·순매수 흐름을 정리하는 수급 보드이며, `/indicators`의 넓은 후보 지표 목록 안에 묻지 않는다.

`/investor-flows`는 source·저장 Gate 통과 전에는 공개 구현하지 않는다. V0 구현 시 route-local README가 화면 계약을 소유한다.

첫 화면에서 가장 먼저 보여줄 것은 일간 KOSPI 수급이다. 사용자는 최소 최근 1주일의 거래일을 가로 흐름으로 한눈에 보고, 각 날짜에서 개인·외국인·기관합계·연기금이 순매수였는지 순매도였는지 즉시 비교할 수 있어야 한다.

초기 UI 우선순위:

1. KOSPI 일간 순매수 흐름: 최근 1주일 이상을 기본 표시한다.
2. 투자자 트랙: 개인, 외국인, 기관합계, 연기금을 같은 날짜축에 둔다.
3. 상세 값: tooltip 또는 보조 표에서 매수대금, 매도대금, 순매수대금을 함께 확인한다.
4. 집계 전환: 일간이 기본이고, 주간·월간·연간은 일간 원천값을 묶은 view로 제공한다.
5. KOSDAQ과 종목별·업종별 drill-down은 V0 이후 확장으로 둔다.

적절한 이유:

- 수급 손바뀜은 날짜축, 투자자별 색상, 누적·일별 전환, tooltip, legend가 필요하다.
- 현재 앱에는 shadcn `Chart`와 `recharts`가 이미 들어와 있어 새 의존성 도입 없이 실험할 수 있다.
- design 기준상 Chart는 승인된 도입 범위에 포함되어 있다.

주의할 점:

- Chart 선택이 source·저장 계약보다 앞서면 안 된다.
- 색상만으로 개인·외국인·기관·연기금을 구분하지 않고 label과 tooltip을 함께 둔다.
- 모바일에서는 한 화면에 모든 값을 우겨 넣지 않고 누적/일별, 투자자 그룹을 분리할 수 있어야 한다.

## 작업 순서

1. pykrx가 투자자별 시장 수급에 필요한 필드를 제공하는지 확인한다.
2. Python 3.10+ 환경에서 최신 pykrx 로그인 경로를 검증한다. KRX 자격 증명은 대화에 남기지 않고 로컬 환경변수 `KRX_ID`, `KRX_PW`로만 주입한다.
3. KRX 원천 데이터의 저장·재표시·상업 이용 Gate를 분리해 기록한다.
4. 최신 pykrx 로그인 경로가 부적합하거나 이용 조건을 충족하지 못하면 KRX 승인형 API 또는 vendor source로 넘어갈 기준을 기록한다.
5. 권한 Gate가 통과되면 다음 작업에서 Postgres schema, ingestion job, `/investor-flows` route-local README와 page 구현으로 이동한다.

## 구현 Gate

다음 조건이 충족되기 전에는 DB schema, ingestion job, 공개 `/investor-flows` page를 구현하지 않는다.

- KRX 계정 로그인이 성공한다.
- 최소 최근 1주일 KOSPI 일별 수급을 안정적으로 받을 수 있다.
- 개인, 외국인, 기관합계, 연기금 트랙을 구분할 수 있다.
- 매수대금, 매도대금, 순매수대금을 모두 받을 수 있다.
- source의 자동 접근, 저장, 재표시, 상업 이용 조건을 설명할 수 있다.
- 실패·지연·결측 상태를 숨기지 않고 기록할 수 있다.

KRX 메인 공개 endpoint는 직전영업일 3개 트랙만 제공하므로 이 Gate를 통과하지 못한다. 이 endpoint는 수급 화면의 운영 source가 아니라, KRX 공개 화면에 투자자별 매매동향이 존재한다는 참고 증거로만 둔다.

pykrx는 폐기하지 않는다. 다만 Python 3.9에서 설치된 `pykrx==1.0.51`의 비로그인 호출 결과만으로는 구현 Gate를 통과하지 못했으므로, 다음 확인은 Python 3.10+ 최신 pykrx와 KRX 로그인 환경변수 기반으로 진행한다.

2026-07-09 추가 확인 결과, Python 3.12.13과 `pykrx==1.2.8`의 로그인 경로는 실행됐지만 제공된 KRX 계정은 `CD007` 계정 잠금 상태다. 따라서 현재 차단은 pykrx 폐기가 아니라 KRX 계정 잠금 해제와 로그인 성공 여부다.

## Acceptance

- [x] `/investor-flows`를 내부자 매수·매도 전광판과 같은 레벨의 전용 페이지로 확정함
- [x] `market-baselines`에 수급 계약을 넣지 않는 책임 경계가 기록됨
- [x] Postgres 저장 중심 계약과 Redis/Valkey의 비정본 cache 역할이 기록됨
- [x] 연기금이 기관 하위 주체이며 별도 비교 트랙으로 다뤄진다는 UI/계약 기준이 기록됨
- [x] shadcn `Chart` 사용 여부가 source·저장 계약과 분리된 UI 구현 선택으로 판단됨
- [x] pykrx가 개인·외국인·기관·연기금등 수급 확인에 적절한 1차 검증 후보인지 판단함
- [x] `/investor-flows` 첫 화면의 최우선 정보가 일간 KOSPI 수급 최소 1주일 표시로 기록됨
- [x] Postgres 일별 원천값 저장과 주간·월간·연간 집계 방식이 기록됨
- [x] pykrx를 운영 source로 확정하기 전 필요한 KRX 권한 Gate를 기록함
- [x] pykrx 샘플 호출 결과와 현재 실패 원인을 기록함
- [x] pykrx 최신 로그인 지원 경로를 별도 검증 대상으로 기록함
- [x] Python 3.12 + pykrx 1.2.8 로그인 경로 실행 결과를 기록함
- [x] 다음 구현 작업의 허용 변경 범위와 금지 범위가 분명함
- [ ] KRX 계정 잠금이 해제되고 로그인이 성공함
- [ ] 최소 1주일 KOSPI 일별 수급과 연기금 트랙을 제공하는 source를 확보함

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

- 상태: KRX 계정 잠금
- 임시 환경: `/private/tmp/pykrx-latest`
- Python: `3.12.13`
- pykrx: GitHub master `fb0d9b3`, package version `1.2.8`
- 로컬 환경변수: repo root의 ignored `.env.local`에 `KRX_ID`, `KRX_PW`를 저장해 사용했다. 값은 커밋하지 않는다.
- 확인:
  - pykrx 최신 README와 소스는 KRX 로그인이 필요한 API를 위해 `KRX_ID`, `KRX_PW`를 사용한다.
  - 로컬 환경변수는 정상 로드됐고 비밀번호 길이도 보존됐다.
  - 최신 pykrx는 로그인 시도 후 `KRX 로그인 실패: 자격 증명을 확인하세요.`를 반환했다.
  - KRX 로그인 endpoint는 `CD007`, `패스워드 오류수에 의한 잠금`을 반환했다.
  - `get_market_ohlcv`는 계속 정상 응답하지만, 투자자별 수급 상세 호출은 로그인 실패 뒤 빈 DataFrame을 반환했다.
- 판단:
  - pykrx는 폐기하지 않는다.
  - 현재 차단은 최신 pykrx 기능 부재가 아니라 KRX 계정 잠금 해제와 로그인 성공 여부다.
  - 사용자가 브라우저에서 같은 계정의 잠금을 해제하고 KRX Data Marketplace 로그인이 되는지 먼저 확인해야 한다.
