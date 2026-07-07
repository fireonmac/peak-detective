---
id: phase-5-investor-flow-v0
phase: 5
status: pending
updated: 2026-07-05
---

# Phase 5 — 수급 손바뀜 V0

> 2026-07-05 보류 기록: 이 계획은 `개인·외국인·기관·연기금 수급 손바뀜 지도`의 제품 의미를 확인하는 데는 유효했지만, KRX·FnGuide·Koscom 등 국내 source의 상업 재표시 조건이 확정되지 않았다. 홈 반영과 fixture-first 구현은 중단하고, vendor 계약 또는 명확한 재표시 권한이 확보될 때 재개한다.

## 작업 계약

- 작업 ID: `phase-5-investor-flow-v0`
- 현재 Phase: Phase 5
- 통합 상태: PR #14 `KOSPI 빚투 지표 V0 적용`, PR #15 `Phase 5 빚투 V0 완료 상태 반영` merge 이후 `phase-5-investor-flow-v0` 브랜치에서 착수
- 목표: source 조사에서 확정한 fixture-first 계약으로 개인·외국인·기관·연기금의 KOSPI 수급 손바뀜 V0를 실제 화면에 띄운다.
- 관련 컨텍스트: [@product](../../product/README.md#지표와-점수화-원칙), [@architecture](../../development/architecture.md#데이터-모델), [@design](../../development/design.md#데이터-신뢰도-표현), [홈 README](../../../apps/web/src/app/README.md), [Phase 5 빚투 지표 V0](../completed/phase-5-margin-supply-v0.md)
- 허용 변경 범위: 이 실행 계획, `docs/plan/roadmap.md`, `apps/web/src/app`, `apps/web/test`, `packages/market-baselines/src`, `packages/market-baselines/test`
- 변경 금지 범위: KRX live HTTP 수집, DB schema 변경, ingestion job, 개별종목·업종·순매수상위종목 drill-down, 빚투 지도와 최종 통합 UI, 점수화, 투자 추천·매수·매도 신호화
- 완료 조건: fixture-first provider DTO, `/api/investor-flow-map`, 홈의 독립 수급 손바뀜 chart surface, source status 표시, 관련 테스트와 문서 상태가 실제 결과와 일치한다.
- 실행할 검증: `node scripts/harness/check-docs.mjs`, market-baselines test/typecheck, web test/typecheck/lint, 수동 브라우저 확인. `pnpm --filter ...`가 로컬 wrapper 네트워크 문제로 실패하면 package-local binary를 직접 실행한다.
- 결정 변경: 안정 source 또는 provider 경계를 확정하면 `@development-decisions`를 갱신한다.

## 제품 질문

현재 `KOSPI 빚투 매물 지도`는 개인이 빚을 얼마나 들고 있고, 미수·반대매매가 언제 매물로 터졌는지 보여준다.
다음 질문은 `그 물량을 누가 받고, 누가 빠져나갔는가?`다.

수급 손바뀜 지도는 사용자가 다음 그림을 스스로 상상하게 만드는 것이 목적이다.

- 개인 순매수 증가 + 신용잔고 증가 + 외국인·기관 순매도: 개인이 빚까지 써서 물량을 받는 구간인지 본다.
- KOSPI 하락 + 반대매매 증가 + 외국인·기관 순매수 전환: 강제 매물이 나온 뒤 누가 아래에서 받는지 본다.
- 연기금 순매도 지속 + 개인 순매수 지속: 리밸런싱 또는 장기 기관 매도와 개인 수급 방어가 겹치는지 본다.

단정 문구는 쓰지 않는다. `외국인이 팔았다 = 하락`이 아니라, 가격·빚투·수급이 같은 날짜축에서 어떤 관계를 보였는지 보여준다.

## Source 후보

### 1차 후보 — KRX Data Marketplace

- Source: [KRX Data Marketplace](https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd)
- 확인한 공식 화면:
  - `통계 > 기본 통계 > 주식 > 거래실적 > 투자자별 거래실적` (`menuId=MDC0201020301`, `screen-no=12008`)
  - `통계 > 기본 통계 > 주식 > 거래실적 > 투자자별 거래실적(개별종목)` (`menuId=MDC0201020302`, `screen-no=12009`)
  - `통계 > 기본 통계 > 주식 > 거래실적 > 투자자별 순매수상위종목` (`menuId=MDC0201020303`, `screen-no=12010`)
- 확인한 공식 메인 화면 요약:
  - `투자자별 매매동향` 표가 있고 KOSPI, KOSDAQ, KONEX, KOSPI200선물, KOSPI200옵션 탭을 제공한다.
  - 표 summary는 `투자자별 매수, 매도, 순매수에 대한 매매동향을 제공한다`로 되어 있다.
  - binding key는 `INVST_TP`, `ACC_ASK_TRDVAL`, `ACC_BID_TRDVAL`, `NETBID_TRDVAL`로 확인된다.
- 확인 데이터:
  - 시장 단위 KOSPI/KOSDAQ 투자자별 매도·매수·순매수는 공식 화면에서 제공된다.
  - 개별 종목 단위 투자자별 매도·매수·순매수와 순매수 상위 종목 화면도 공식 메뉴에 존재한다.
- V0 투자자 구분:
  - 필수: 개인, 외국인, 기관합계, 연기금등
  - 선택: 금융투자, 투신, 보험
  - 보류: 사모, 은행, 기타금융, 기타법인 등은 UI 밀도가 높아지면 후속 토글로 둔다.
- 현재 판단:
  - 제품 의미와 항목은 가장 잘 맞는다.
  - 공식 화면은 확인됐지만, 구현에서 사용할 안정 API 계약은 아직 확정하지 않는다. `mdiLoader` 직접 접근은 CLI에서 로그인 필요 화면으로 redirect됐고, 추정 `getJsonData.cmd` 호출은 세션 cookie를 붙여도 `LOGOUT`을 반환했다.
  - 내부 JSON submission은 FreeSIS와 같은 `provider` 경계 뒤에 캡슐화할 수 있지만, 운영 source로 확정하지 않는다. 공개 전 약관, 저장, 재표시, 자동 접근 허용 범위를 다시 확인해야 한다.
  - 투자자별 수급은 사용자에게 직접 보여주는 것이 제품 가치이므로, 재표시가 제한되는 source는 저장·API·화면 구현 후보에서 제외한다. 재표시 가능 여부는 런타임 DTO 필드가 아니라 source 선정 Gate에서 판단한다.
  - KRX 공식 화면을 V0 의미 검증 source로 두고, 구현은 `krx-investor-flow-*` adapter 뒤에 숨긴다. 이후 KRX Open API 승인형 상품이나 상업 provider로 교체 가능해야 한다.

### KRX Open API 확인 결과

- Source: [KRX OPEN API 서비스 목록](https://openapi.krx.co.kr/contents/OPP/INFO/service/OPPINFO004.cmd)
- 확인한 사실:
  - KRX OPEN API는 인증키 신청, 활용 신청, 관리자 승인 절차를 요구한다.
  - 서비스 목록은 2010년 이후 데이터를 제공한다고 안내한다.
  - 공개 목록의 `주식` 구분에는 `유가증권 일별매매정보`, `코스닥 일별매매정보`, `코넥스 일별매매정보`, 종목기본정보 등이 있다.
  - 현재 공개 목록에서 `투자자별 거래실적` 또는 `투자자별 매매동향` API 명은 확인하지 못했다.
- 현재 판단:
  - KRX Open API는 장기적으로 가장 안정적인 방향이지만, 지금 확인 가능한 공개 서비스 목록만으로는 V0의 투자자별 수급 데이터 source로 확정할 수 없다.
  - `유가증권 일별매매정보`와 `코스닥 일별매매정보`는 가격·거래량 검산에는 유용할 수 있지만, 투자자별 매수·매도·순매수 대체재는 아니다.
  - KRX 승인형 API에 별도 미공개/신청형 투자자별 상품이 있는지는 계정 로그인과 활용 신청 단계에서 추가 확인한다.

### 2차 후보 — 공공데이터포털

- Source: [공공데이터포털](https://www.data.go.kr/)
- 현재 판단:
  - `투자자별 매매동향` 검색 결과에서 V0에 바로 맞는 KRX 투자자별 수급 Open API는 확인하지 못했다.
  - 검색 결과에는 `금융위원회_금융투자협회종합통계정보`가 나타나지만, 이는 신용공여 잔고, 증시자금추이 등 빚투 layer에 가까운 source다. 개인·외국인·기관·연기금 매수·매도·순매수 source로 보지 않는다.
  - `한국거래소 일별매매정보` 검색 결과는 관련도 낮은 결과가 섞였고, 투자자별 항목 후보를 확인하지 못했다.
  - 결론: 공공데이터포털은 현 시점에서 V0 수급 source의 1차 후보가 아니다. 이후 정확한 dataset ID가 확인되면 fallback 또는 검산 source로 재검토한다.

### 보류 후보 — 증권사/포털 화면 scraping

- 네이버증권, 증권사 HTS/MTS, 포털 화면은 사용자가 익숙하지만 서비스 약관과 구조 변경 위험이 크다.
- V0 source 조사에서는 공식·준공식 후보가 막힐 때만 fallback 후보로 기록한다.

### 구현 후보 — fixture-first KRX adapter

- 목적: source 계약과 UX 의미를 먼저 검증한다.
- 방식:
  - KRX 공식 화면에서 확인한 항목명과 단위를 기준으로 fixture CSV/JSON을 만든다.
  - adapter 출력은 provider 독립 DTO로 고정한다.
  - 실제 HTTP 수집은 별도 브랜치에서 `live` provider로 추가하며, 이때 KRX 계정·승인·약관 확인을 Gate로 둔다.
- 장점:
  - 지금 당장 `누가 받고 누가 빠졌는가` 화면의 해석 가능성을 검증할 수 있다.
  - 내부 endpoint, 승인형 API, 상업 provider로 바뀌어도 UI와 저장 계약을 덜 흔든다.
- 한계:
  - fixture만으로 제품 데이터 신뢰를 주장하면 안 된다.
  - 화면에는 source status를 표시하고, live 전환 전까지 운영 공개 범위를 제한한다.

## 최소 데이터 계약 초안

### Market-level DTO

```ts
interface InvestorFlowDto {
  market: "KOSPI" | "KOSDAQ";
  observedAt: string;
  receivedAt: string;
  source: InvestorFlowSource;
  points: InvestorFlowPoint[];
}

interface InvestorFlowPoint {
  observedAt: string;
  investor: "individual" | "foreign" | "institution" | "pension" | "financialInvestment" | "investmentTrust" | "insurance";
  buyAmountBillionKrw: number | null;
  sellAmountBillionKrw: number | null;
  netBuyAmountBillionKrw: number | null;
}
```

`market`은 DTO 최상위에 한 번만 둔다. `points`는 같은 시장에 속한 날짜·투자자별 값이므로 row마다 `market`을 반복하지 않는다. DB row나 repository query input에서는 `market`이 필요할 수 있지만, 화면/API DTO는 저장 구조를 그대로 노출하지 않는다.

### Source metadata

```ts
interface InvestorFlowSource {
  provider: string;
  providerLabel: string;
  sourceUrl: string;
  observedAt: string | null;
  status: "live" | "fixture" | "fallback" | "failed";
  delayPolicy: "end-of-day" | "unknown";
}
```

`InvestorFlowSource`는 숫자의 출처와 갱신 성격만 설명한다. 재표시 가능 여부는 이 객체에 `redistributionStatus`로 보관하지 않는다. 재표시가 확인되지 않은 source는 fixture/prototype 조사까지만 허용하고, 공개 API·화면 DTO·영속 저장 대상으로 승격하지 않는다. 재표시가 제한되면 해당 source는 탈락이며 원본 수치도 저장하지 않는다.

### 확정된 V0 계약

- 단위: 내부 DTO는 `십억원`으로 정규화한다. source 원본이 원, 천원, 백만원, 억원 중 무엇이든 adapter에서 변환한다.
- 주기: 일별 장마감 또는 직전영업일 기준으로 다룬다. 장중 실시간 수급처럼 보이게 만들지 않는다.
- 값:
  - 매수대금, 매도대금, 순매수대금을 모두 보존한다.
  - 화면의 기본 강조는 순매수대금이지만, 사용자가 원하면 매수·매도 원천 값을 열어볼 수 있어야 한다.
- 시장:
  - V0 필수: KOSPI
  - V0 옵션: KOSDAQ. 동일 source가 안정적으로 확보되면 함께 표시한다.
- 투자자:
  - V0 필수: 개인, 외국인, 기관합계, 연기금등
  - V0 옵션: 금융투자, 투신, 보험
- 제외:
  - 개별종목, 업종, 순매수상위종목은 V0에서 제외한다. 사용자가 특정 날짜의 손바뀜을 더 파고들고 싶어 할 때 V1 drill-down 후보로 둔다.
  - 재표시 가능 여부가 확인되지 않았거나 제한된 source는 저장·API·화면 구현 범위에서 제외한다. 라이선스 심사 상태를 DTO에 싣는 대신 source 선정 Gate에서 걸러낸다.

## 화면 결합 방향

V0 빚투 지도와 바로 합치지 않는다. 먼저 source와 계약을 확정한 뒤 별도 V0로 붙인다.

후속 화면 후보:

1. 상단: KOSPI 가격
2. 중단: 개인·외국인·기관·연기금 순매수 누적 또는 일별 막대
3. 하단: 신용잔고, 미수금, 반대매매
4. marker: 개인 순매수 급증일, 외국인 순매도 급증일, 연기금 순매도 지속 구간, 반대매매 급증일

V0에서는 `빚투 지도`와 한 화면에 무조건 합치지 않는다. 먼저 `수급 손바뀜 지도`를 독립 surface로 만들고, 같은 날짜축에서 이해가 되는지 본다. 합치는 경우에도 세로축은 분리하고, 같은 축에 가격·신용·미수·수급을 모두 올리지 않는다.

핵심 문구 후보:

- `가격은 올랐는데, 누가 사고 누가 팔았나?`
- `개인이 받은 날, 외국인·기관·연기금은 어디에 있었나?`
- `빚투가 쌓인 날, 수급은 누구에게 넘어갔나?`

## 작업 순서

1. KRX 공식 화면의 제공 항목과 투자자 구분을 확인한다. 완료.
2. KRX 화면 데이터 submission 또는 다운로드 경로가 재현 가능한지 확인한다. CLI 직접 호출은 로그인/세션 문제로 불안정하므로 live source 확정은 보류한다.
3. 공공데이터포털에 같은 항목의 공식 Open API가 있는지 확인한다. 현재는 직접 대체 source 미확인.
4. V0에 쓸 시장 단위 계약을 확정한다. 완료.
5. 개별 종목·업종 단위는 V0에서 제외하고 V1 drill-down 후보로 둔다.
6. fixture-first `investor-flow` domain DTO와 fixture provider를 추가한다. 완료.
7. `/api/investor-flow-map` endpoint를 추가하고 홈에 독립 수급 손바뀜 chart surface를 붙인다. 완료.
8. source status를 `fixture`, 갱신 성격을 `장마감 기준`으로 표시한다. 완료.
9. 문서, domain, web 테스트와 수동 브라우저 확인으로 V0 구현 범위를 검증한다. 완료.

## Acceptance

- [x] KRX `투자자별 거래실적` 화면의 제공 항목과 투자자 구분이 기록됨
- [x] KRX source를 구현 source로 쓸 수 있는지, 혹은 fixture/prototype source로만 둘지 판단함
- [x] 공공데이터포털 공식 Open API 후보가 있는지 확인함
- [x] 시장 단위 V0 DTO 계약이 확정됨
- [x] 개별종목·업종·순매수상위종목의 V0 포함 여부가 결정됨
- [x] 빚투 지도와 수급 손바뀜 지도를 합칠 때의 화면 원칙이 기록됨
- [x] source 이용 조건, 저장·재표시 위험, 갱신 지연 정책이 기록됨
- [x] 재표시 제한 source는 저장·API·화면 DTO로 승격하지 않는 Gate가 기록됨
- [x] fixture-first `investor-flow` provider DTO와 fixture point builder가 구현됨
- [x] `/api/investor-flow-map` endpoint가 추가됨
- [x] 홈에 독립 `KOSPI 수급 손바뀜 지도` chart surface가 추가됨
- [x] 개인·외국인·기관합계·연기금등의 누적 순매수와 일별 순매수가 분리 트랙으로 표시됨
- [x] source status와 장마감 기준 표시가 화면에 노출됨
- [x] `docs/plan/roadmap.md`가 실제 결과와 일치함
- [x] 문서, domain, web 검증이 통과함
- [x] desktop/mobile 브라우저 수동 확인이 완료됨
- [x] pre-commit review가 완료됨
- [ ] PR 본문이 실제 결과와 일치함

## 구현 결과

- 브랜치명: `phase-5-investor-flow-v0`
- 목표: fixture-first로 `KOSPI 수급 손바뀜 지도`를 붙인다. 완료.
- 포함 결과:
  - `packages/market-baselines/src/investor-flow.ts`: provider 독립 DTO, source metadata, fixture point builder, cumulative net-buy track builder
  - `apps/web/src/app/api/investor-flow-map/route.ts`: KOSPI fixture 화면 DTO endpoint
  - `apps/web/src/app/investor-flow-board.tsx`: 개인·외국인·기관합계·연기금등 누적/일별 순매수 chart surface
  - `apps/web/src/app/page.tsx`: 홈에 빚투 지도와 수급 손바뀜 지도를 독립 surface로 배치
  - source metadata: `fixture`, `end-of-day`
- 제외:
  - KRX live HTTP 수집
  - DB schema 변경과 ingestion job
  - 개별종목·업종·순매수상위종목 drill-down
  - 빚투 지도와의 최종 통합 UI

## 검증

실행 결과:

```text
node scripts/harness/check-docs.mjs
Documentation harness passed: 27 Markdown files, 8 role aliases, 14 rule groups.

../../node_modules/.bin/vitest run test/investor-flow.test.ts test/margin-call-pressure.test.ts
Test Files  2 passed (2)
Tests  7 passed (7)

packages/market-baselines/node_modules/.bin/tsc --noEmit -p packages/market-baselines/tsconfig.json
passed

../../node_modules/.bin/vitest run test/foundation.test.mjs test/home-content.test.tsx --config vitest.config.ts
Test Files  2 passed (2)
Tests  4 passed (4)

apps/web/node_modules/.bin/tsc --noEmit -p apps/web/tsconfig.json
passed

node_modules/.bin/eslint src/app/investor-flow-board.tsx src/app/page.tsx src/app/api/investor-flow-map/route.ts
passed
```

`pnpm --filter ...` 검증은 로컬 pnpm wrapper가 registry metadata fetch에 실패해 로컬 workspace binary로 대체했다. 대체 명령은 같은 package test/typecheck/lint target을 직접 실행한다.

수동 브라우저 확인:

```text
http://localhost:3001/
desktop: title, margin board, investor flow board, fixture label, chart SVG render 확인
mobile 390x844: horizontal overflow 없음, investor flow board render 확인
```

Pre-commit review:

- 목표 달성: fixture-first 수급 손바뀜 V0가 domain DTO, API, 홈 chart surface까지 연결됨.
- 경계/유연성: live KRX HTTP, DB, drill-down, 최종 통합 UI는 제외했고 provider/source metadata 경계를 유지함.
- 선언성/가독성: actor label과 cumulative 계산은 domain package에 있고 UI는 chart rendering에 집중함.
- 테스트/검증: domain DTO/fixture test, web content/foundation test, typecheck, eslint, docs check, browser check 통과.
- 운영 위험/문서 정합성: fixture 화면이므로 실제 수급이라고 주장하지 않으며, source status와 장마감 기준을 표시함. live 승격 전 재표시 Gate가 남아 있음.

## 진행 로그

### 2026-07-04 — 착수

- 상태: 진행 중
- 브랜치: `phase-5-investor-flow-v0`
- 결정: 다음 작업은 UI polish가 아니라 `개인·외국인·기관·연기금 수급 손바뀜 지도`의 source 조사와 데이터 계약 확정으로 잡는다.
- 근거: 빚투 지도만 polish하면 곧 수급 축을 붙이면서 화면을 다시 갈아엎을 가능성이 크다. 먼저 `누가 받고 누가 빠졌는가`를 데이터로 표현 가능한지 확인한다.
- 확인: KRX Data Marketplace에 주식 거래실적 하위 메뉴로 `투자자별 거래실적`, `투자자별 거래실적(개별종목)`, `투자자별 순매수상위종목`이 존재한다.

### 2026-07-04 — source 조사 결과

- 상태: source 조사 문서화 완료
- KRX Data Marketplace:
  - 공식 메인 화면과 메뉴에서 시장 단위 투자자별 매도·매수·순매수 표를 확인했다.
  - `투자자별 거래실적`, `투자자별 거래실적(개별종목)`, `투자자별 순매수상위종목` 공식 메뉴를 확인했다.
  - CLI에서 `mdiLoader` 직접 접근은 로그인 필요 redirect가 발생했고, 추정 JSON endpoint는 `LOGOUT`을 반환했다.
- KRX Open API:
  - 인증키 신청, 활용 신청, 관리자 승인 절차가 필요하다.
  - 공개 서비스 목록에서 지수 일별시세와 주식 일별매매정보는 확인했지만, 투자자별 거래실적 API 명은 확인하지 못했다.
- 공공데이터포털:
  - `투자자별 매매동향` 검색 결과에서 V0 수급 source에 바로 맞는 Open API는 확인하지 못했다.
  - `금융위원회_금융투자협회종합통계정보`는 빚투 layer source이며 수급 대체 source가 아니다.
- 결론:
  - V0는 fixture-first `KRX 공식 화면 기준 계약`으로 구현한다.
  - live 수집은 KRX 계정/승인/약관 확인 또는 대체 상업 provider 확인 뒤 별도 작업으로 분리한다.

### 2026-07-04 — fixture-first 구현

- 상태: 구현 및 검증 완료, PR 정리 대기
- 브랜치: `phase-5-investor-flow-v0`
- 구현:
  - `investor-flow` domain DTO와 fixture provider를 `@peak-detective/market-baselines`에 추가했다.
  - `/api/investor-flow-map` endpoint를 추가했다.
  - 홈에 `KOSPI 수급 손바뀜 지도`를 독립 chart surface로 추가했다.
  - 개인·외국인·기관합계·연기금등의 누적 순매수와 일별 순매수를 분리 트랙으로 표시했다.
- 검증:
  - 문서 harness, market-baselines test/typecheck, web test/typecheck/eslint 통과.
  - desktop/mobile 브라우저에서 chart render와 overflow 없음 확인.
- 남은 일:
  - PR 본문을 실제 구현과 검증 결과에 맞춰 정리한다.
  - live source 승격은 KRX 계정/승인/약관 또는 상업 provider 확인 후 별도 작업으로 진행한다.
