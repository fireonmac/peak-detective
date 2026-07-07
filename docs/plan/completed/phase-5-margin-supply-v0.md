---
id: phase-5-multi-signal-scoring
phase: 5
status: completed
updated: 2026-07-04
completed: 2026-07-04
---

# Phase 5 — 경제 이해도 기반 최소 지표

## 작업 계약

- 작업 ID: `phase-5-multi-signal-scoring`
- 현재 Phase: Phase 5
- 통합 상태: PR #14 `Phase 5 빚투 지표 V0 적용` squash merge 완료
- 목표: 운영자가 이해하고 설명할 수 있는 상시 최소 지표를 먼저 고르고, 무료 공공·준공공 source 후보를 확인한 뒤, 이벤트와 연결해 납득 가능한 흐름과 하락 서사 후보를 만들 수 있는 지표만 화면 구현으로 넘긴다.
- 관련 컨텍스트: [@product](../../product/README.md#지표와-점수화-원칙), [@architecture](../../development/architecture.md#데이터-모델), [@architecture 데이터 수집과 계산](../../development/architecture.md#데이터-수집과-계산), [@design](../../development/design.md#데이터-신뢰도-표현), [홈 README](../../../apps/web/src/app/README.md)
- 허용 변경 범위: 이 실행 계획, `docs/plan/roadmap.md`, 지표 설명에 필요한 문서, 사용자가 승인한 뒤의 최소 `packages/core/**`, `packages/db/**`, `packages/jobs/**`, `apps/web/src/app/**`
- 변경 금지 범위: 사용자가 납득하지 않은 지표의 점수 포함, 해외·상업 provider 우선 도입, Queue, Hono, PWA, 차트·사건일지, 커뮤니티, 알림, 투자 추천·매수·매도 신호화
- 완료 조건: v0 지표 후보 설명, source 후보, 보류 이유, 이벤트와 연결된 하락 서사 가능성, 사용자 승인 결과, 이후 구현 범위와 검증 계획이 이 문서에 기록된다.
- 실행할 검증: 문서 단계는 `node scripts/harness/check-docs.mjs`; 구현 단계로 넘어간 뒤에만 해당 패키지 test/typecheck/build와 `pnpm harness:verify`
- 결정 변경: 지표 확정과 가중치 확정은 사용자 승인 뒤에만 기록한다. 제품·기술 방향이 바뀌면 `@decisions`를 먼저 갱신한다.

## 원칙

Phase 5는 많은 지표를 모으는 작업이 아니다. 운영자가 경제적으로 이해하고 설명할 수 있는 상시 단서를 고른 뒤, 현재 발생했거나 발생할 이벤트와 연결해 일반 사용자도 납득할 수 있는 최소 화면, 흐름 설명, 하락 서사 후보로 줄이는 작업이다.

초기 지표는 다음 기준을 통과해야 한다.

1. 운영자가 왜 중요한지 설명할 수 있다.
2. 일반 사용자도 한 문장으로 읽을 수 있다.
3. 무료 공공·준공공 source를 우선 검토한다.
4. 원천값, 기준 시각, 지연·결측·실패를 숨기지 않는다.
5. 더 쉬운 대체 지표가 있으면 어려운 지표를 쓰지 않는다.
6. 이벤트가 없어도 상시 관찰할 가치가 있어야 한다.
7. 기존 금융 서비스에서 더 잘 볼 수 있는 숫자 조회를 반복하지 않고, 흐름과 이벤트와 함께 읽을 때 제품 고유의 설명력이 생긴다.
8. 점수는 지표 설명을 보조할 뿐, 고점 확률·매매 신호처럼 보이지 않는다.

## 사용자 이해 가능 후보

아래 목록은 구현 확정이 아니다. 먼저 상시 관찰 가치, 설명, source 후보, 이벤트와 연결될 때의 서사 가능성을 준비하고, 사용자가 납득한 지표만 v0로 승격한다.

### 우선 설명 후보

| 후보 | 사용자가 읽는 질문 | 우선 검토할 source 방향 |
|---|---|---|
| USD/KRW 환율 | 원화 약세가 시장 부담으로 커지고 있는가? | 한국은행 ECOS, 공공데이터포털, 기존 기준선 provider 대체 가능성 |
| 유가 | 에너지 충격이 시장 리스크로 번지고 있는가? | 한국석유공사·공공데이터포털·국제유가 공개 source |
| KOSPI·KOSDAQ·NASDAQ | 시장 전체가 오르는가, 특정 테마만 오르는가? | KRX·공공데이터포털·기존 기준선 provider 대체 가능성 |
| 외인·기관·개인 수급 | 상승을 누가 만들고 있고 누가 빠지는가? | KRX 투자자별 매매 동향 |
| 반도체 상대 강도 | 반도체가 시장보다 과하게 강한가? | KRX 업종·종목 가격, 미국 반도체 비교 source는 보류 가능 |
| KOSPI·KOSDAQ 신용·레버리지 | 빚내서 따라붙는 힘이 커지고 있는가? | 금융투자협회·KRX·공공데이터포털 |

### 우선 설명 후보 브리프

이 브리프는 구현 확정이 아니라 사용자 승인 전 비교 자료다. source는 공식·준공식 후보로만 기록하며, 실제 구현 전 API 제공 방식, 상업 이용, 재배포, 저장, 출처 표시 조건을 다시 확인한다.

| 후보 | 상시 관찰 가치 | 쉬운 해석 | source 후보 | 이벤트와 하락 서사 가능성 | 보류 위험 | v0 판단 |
|---|---|---|---|---|---|---|
| USD/KRW 환율 | 한국 사용자에게 해외 위험, 외국인 수급, 원화 체감이 한 번에 연결되는 기준선이다. | 달러가 비싸질수록 원화 약세이고, 외국인 자금 이탈과 수입 비용 부담을 의심한다. | [한국은행 ECOS Open API](https://ecos.bok.or.kr/api/), [공공데이터포털](https://www.data.go.kr/), [지표누리 환율](https://www.index.go.kr/) | 원화 약세 + 외국인 순매도 + 반도체 약세가 같이 나오면 `환율 부담과 외국인 이탈` 서사 후보가 된다. | 환율만으로 하락을 단정하면 과잉 해석이다. 기준 시각과 고시/시장 환율 차이를 표시해야 한다. | v0 강력 후보 |
| KOSPI·KOSDAQ·NASDAQ | 시장 전체와 국내 성장주, 미국 기술주 방향을 매일 비교하는 기본 축이다. | 지수가 다 같이 약하면 시장 리스크, 한쪽만 약하면 지역·테마 분화를 의심한다. | [KRX 정보데이터시스템](https://data.krx.co.kr/), [공공데이터포털](https://www.data.go.kr/), NASDAQ은 공식·상업 source 조건 별도 확인 | 국내 지수 약세 + NASDAQ 약세는 `글로벌 위험 회피`, 국내만 약하면 `국내 수급·환율 부담` 서사 후보가 된다. | NASDAQ source는 무료 공공 source가 제한적일 수 있다. 국내 지수와 해외 지수의 거래 시간 차이를 숨기면 안 된다. | v0 강력 후보 |
| 외인·기관·개인 수급 | 누가 상승을 만들고 누가 빠지는지 보여주는 국내 시장 해석의 핵심 단서다. | 외국인이 팔고 개인이 받으면 `버티는 상승인지`, 기관이 받는지에 따라 해석이 달라진다. | [KRX 정보데이터시스템](https://data.krx.co.kr/), [공공데이터포털](https://www.data.go.kr/) | 원화 약세 + 외국인 순매도 + 지수 하락은 `외국인 이탈 압력` 서사 후보가 된다. 개인 순매수 급증은 FOMO나 저가매수 방어로 나눠 읽는다. | 투자자별 매매는 시장·업종·종목 단위가 섞이면 의미가 흐려진다. 데이터 지연과 장중/마감 기준을 분리해야 한다. | v0 강력 후보 |
| 반도체 상대 강도 | 초기 관찰 테마와 연결되고, 한국 시장의 주도주 쏠림을 설명하기 쉽다. | 반도체가 지수보다 강하면 주도주 쏠림, 약하면 주도주 약화 또는 사이클 둔화를 의심한다. | [KRX 정보데이터시스템](https://data.krx.co.kr/)의 업종·종목 가격, 삼성전자·SK하이닉스 가격, 미국 비교 source는 별도 확인 | 지수는 버티는데 반도체가 먼저 약해지면 `주도주 약화`, 환율·수급 악화와 겹치면 `주도주 이탈` 서사 후보가 된다. | 상대 강도 계산 기준을 임의로 잡으면 설명이 어려워진다. 업종 지수, 대표 종목 basket, NASDAQ 비교 중 하나를 먼저 고정해야 한다. | v0 후보 |
| KOSPI·KOSDAQ 신용·레버리지 | 빚내서 따라붙는 힘이 커지는지 보여줘 과열 체감과 연결된다. | 신용이 빠르게 늘면 상승을 쫓는 돈이 많아졌다고 보고, 하락 때 반대매매 압력이 커질 수 있다. | [금융투자협회 종합통계](https://freesis.kofia.or.kr/), [KRX 정보데이터시스템](https://data.krx.co.kr/), [공공데이터포털](https://www.data.go.kr/) | 신용 증가 + 개인 순매수 + 지수 과열은 `빚낸 추격 매수`, 하락 전환 시 `반대매매 압력` 서사 후보가 된다. | 갱신 주기와 항목 정의가 느리거나 어려울 수 있다. 코스피/코스닥별로 바로 구분 가능한 source를 확인해야 한다. | 2차 후보 |
| 유가 | 호르무즈 같은 지정학 이벤트가 발생했을 때 시장 리스크로 번지는지 설명하기 좋다. | 유가가 오르면 에너지 비용과 인플레이션 부담, 정유·화학·항공 등 업종별 영향을 함께 본다. | [오피넷 유가정보 API](https://www.opinet.co.kr/user/custapi/custApiInfo.do), [EIA Open Data](https://www.eia.gov/opendata/), 공공데이터포털 | 지정학 이벤트 + 유가 급등 + 환율 상승은 `비용 충격과 위험 회피` 서사 후보가 된다. 정유주는 이벤트 전이 확인용 보조 단서가 된다. | 상시 v0 점수로 넣으면 이벤트 없는 날 노이즈가 될 수 있다. 국내 판매가격, 국제유가, 원유 재고를 섞지 않아야 한다. | 이벤트 카드 후보 |

#### 브리프 기준 v0 추천

1. `USD/KRW 환율`
2. `KOSPI·KOSDAQ·NASDAQ`
3. `외인·기관·개인 수급`
4. `반도체 상대 강도`

`신용·레버리지`는 source와 갱신 주기를 확인한 뒤 2차로 승격한다. `유가`는 상시 기준선보다는 호르무즈, 공급 차질, 인플레이션 재점화 같은 이벤트가 있을 때 강한 카드로 먼저 검증한다.

### 확보된 지표 케이스

아래 케이스는 구현 확정이 아니라 제품 의미가 선명해진 후보 기록이다. 공통 원칙은 생성형 브리핑을 만들지 않고, 공식·준공식 source에서 가져온 숫자와 미리 정의한 판정 문구를 조합해 신뢰 가능한 근거 카드로 표시하는 것이다.

#### 원유 재고 완충력

- Signal ID: `CRUDE_INVENTORY_BUFFER`
- 사용자가 읽는 질문: 미국 원유 재고가 계절적 안정권 하단에 얼마나 가까워졌는가?
- 핵심 source 후보: [EIA Weekly Petroleum Status Report](https://www.eia.gov/petroleum/supply/weekly/), [EIA Open Data](https://www.eia.gov/opendata/)
- 기본 데이터 후보: 미국 상업용 원유 재고, SPR 제외. 보조 데이터로 Cushing 재고, 휘발유·정제유 재고, WTI 가격을 붙일 수 있다.
- 갱신 성격: 주간 발표 이벤트형 지표다. 실시간 코어라기보다 발표일에 강하게 켜지는 근거 카드에 가깝다.
- 기준선: 절대 재고량보다 같은 주차 기준 최근 5년 안정권 band가 중요하다. 안정권은 구현 전 `20~80 percentile` 또는 `5년 min~max band` 중 하나로 고정한다.
- 시각화: 최근 5년 같은 주차 안정권 band 위에 올해 재고 선과 현재 점을 올린다. 하단 band까지 남은 배럴 수와 percentile 위치를 함께 보여준다.
- 제품 의미: 재고가 안정권 하단에 가까워질수록 에너지 공급 충격을 흡수할 완충력이 줄어든다. 유가 상승, 인플레이션 재점화, 위험 회피 서사와 연결될 수 있다.
- 고정 문구 후보: `원유 재고가 안정권 하단에 가까워지고 있습니다. 에너지 가격 충격에 취약한 구간입니다.`
- 경계: 재고 감소는 공급 부족형 위험, 재고 증가는 수요 둔화형 위험으로 해석이 갈린다. 모든 방향을 숏 근거로 포장하지 않는다. EIA series ID, API 이용 조건, 저장·재표시 조건은 구현 전 다시 확인한다.

#### BTC 크립토 공포탐욕 레짐

- Signal ID: `BTC_CRYPTO_FEAR_GREED_REGIME`
- 분류: 심리·레짐 지표
- 사용자가 읽는 질문: 비트코인과 크립토 시장의 위험선호가 공포 쪽인지 탐욕 쪽인지, 그리고 방향이 바뀌고 있는가?
- 핵심 source 후보: [Alternative.me Crypto Fear & Greed Index](https://alternative.me/crypto/fear-and-greed-index/)와 `/fng/` API
- 기본 데이터 후보: BTC 중심 Crypto Fear & Greed Index 현재값, 전일 대비 변화, 최근 30일·90일 시계열, `Extreme Fear`, `Fear`, `Neutral`, `Greed`, `Extreme Greed` 분류
- 갱신 성격: 일별 심리 지표다. 실시간 청산 압력보다 느리지만, BTC와 글로벌 위험자산의 시장 레짐을 압축해서 보여준다.
- 기준선: 절대값보다 `최근 30일 고점/저점`, `전일 대비 급락/급등`, `극단 구간 진입·이탈`을 본다.
- 시각화: 0~100 게이지와 30일 시계열을 함께 보여준다. 같은 화면에서 미국 주식 공포탐욕, 한국형 KOSPI 공포탐욕 후보와 나란히 비교할 수 있게 둔다.
- 제품 의미: BTC 공포탐욕은 크립토 위험선호 레짐이다. 극도의 탐욕은 과열과 안일함, 급락 전환은 위험 회피 전환, 극도의 공포는 이미 공포가 반영된 구간으로 해석한다.
- 고정 문구 후보: `BTC 공포탐욕이 급락하고 있습니다. 크립토 위험선호가 빠르게 식는 구간입니다.`
- 경계: 공포탐욕 지수는 단독 매매 신호가 아니다. 극도의 공포는 추가 하락 압력이 아니라 반등 가능성도 함께 뜻할 수 있다. Alternative.me API 이용 조건과 재표시 문구는 구현 전 확인한다.

#### BTC 레버리지·청산 압력 3단계

- Signal ID: `BTC_LEVERAGE_LIQUIDATION_PRESSURE_3_STAGE`
- 분류: 파생·포지션 압력 지표
- 사용자가 읽는 질문: BTC 선물 포지션이 한쪽으로 쌓였고, 가격 움직임을 만나 실제 청산 압력으로 터지고 있는가?
- 핵심 source 후보: Binance USDⓈ-M Futures API의 [Open Interest](https://developers.binance.com/docs/derivatives/usds-margined-futures/market-data/rest-api/Open-Interest), [Funding Rate History](https://developers.binance.com/docs/derivatives/usds-margined-futures/market-data/rest-api/Get-Funding-Rate-History), [Long/Short Ratio](https://developers.binance.com/docs/derivatives/usds-margined-futures/market-data/rest-api/Long-Short-Ratio), [Liquidation Order Streams](https://developers.binance.com/docs/derivatives/usds-margined-futures/websocket-market-streams/Liquidation-Order-Streams)
- 1단계 `연료`: BTCUSDT open interest 시계열을 본다. 미결제약정이 증가하면 레버리지 포지션이 쌓이고 있다는 뜻이다.
- 2단계 `쏠림`: funding rate, global long/short ratio, taker buy/sell volume을 본다. 롱 과열인지 숏 과열인지, 가격 방향과 포지션이 같은 방향으로 쏠리는지 확인한다.
- 3단계 `실제 압력`: long/short liquidation, OI 급감, 가격 급변을 함께 본다. 쌓인 포지션이 실제 청산으로 터졌는지 확인한다.
- 기본 데이터 후보: BTCUSDT 가격, open interest, funding rate, long/short ratio, taker buy/sell volume, liquidation stream. 구현 전 spot과 futures symbol, 거래소 범위, 시간 bucket을 고정한다.
- 갱신 성격: 5분~15분 단위로 반복 방문 이유를 만들 수 있는 고빈도 지표다. 국내 주식 지표보다 빠르게 포지션 압력이 쌓이고 해소되는 모습을 보여준다.
- 기준선: `OI 24시간 변화율`, `funding rate 극단값`, `long/short ratio 편향`, `청산 금액 spike`, `OI 급감과 가격 방향`을 함께 본다.
- 시각화: 상단은 BTC 가격, 중단은 OI와 funding rate, 하단은 long/short liquidation 막대다. 롱 청산과 숏 청산은 색을 분리하고, OI 급감 구간을 marker로 표시한다.
- 제품 의미: OI 증가는 레버리지 연료, funding과 long/short ratio는 포지션 쏠림, 청산과 OI 급감은 실제 압력 해소다. 숏 관점에서는 `롱 과열 + 가격 하락 + 롱 청산 증가`가 강한 근거가 된다.
- 고정 문구 후보: `BTC 롱 포지션이 쌓인 상태에서 가격이 꺾이고 있습니다. 롱 청산 압력이 커지는 구간입니다.`
- 경계: 한 거래소 지표를 전체 시장으로 단정하지 않는다. funding이 높다고 즉시 하락을 뜻하지 않고, 청산 이후에는 오히려 압력이 해소될 수 있다. Binance API rate limit, 이용 약관, 재표시 조건은 구현 전 확인한다.

#### 인버스·레버리지 ETF 하락 베팅 수요

- Signal ID: `INVERSE_LEVERAGED_ETF_BEARISH_DEMAND`
- 분류: 군중심리·하락 베팅 수요 지표
- 사용자가 읽는 질문: 국내와 미국 시장에서 하락 베팅 상품으로 돈과 거래가 몰리고 있는가?
- 국내 source 후보: [KRX 정보데이터시스템](https://data.krx.co.kr/)의 `증권상품 > ETF > 전종목 시세`, `개별종목 시세 추이`, `투자자별 거래실적`, `PDF(Portfolio Deposit File)`, `괴리율 추이`
- 미국 source 후보: [ProShares SQQQ](https://www.proshares.com/our-etfs/leveraged-and-inverse/sqqq), [ProShares TQQQ](https://www.proshares.com/our-etfs/leveraged-and-inverse/tqqq), 가격·거래량 시계열 source는 구현 전 별도 확정
- 국내 basket 후보: KOSPI200 인버스, KOSPI200 선물인버스2X, 코스닥150 인버스, 코스닥150 선물인버스2X 계열 ETF. 구현 전 실제 상장 상품 목록, 추적지수, 레버리지 배율, 유동성을 고정한다.
- 미국 basket 후보: `SQQQ`는 Nasdaq-100 일일 `-3x`, `TQQQ`는 Nasdaq-100 일일 `+3x` 노출을 목표로 하는 ProShares 상품이다. 보조로 `PSQ`, `QID`, `QLD`, `QQQ`를 확장 후보에 둔다.
- 기본 데이터 후보: ETF 가격, 거래량, 거래대금, 순자산총액, 프리미엄·디스카운트 또는 괴리율, 투자자별 거래실적. V0는 가격보다 거래대금과 거래대금 비율을 우선한다.
- 갱신 성격: 장중 또는 일별 군중심리 지표다. 핵심 매도 압력보다는 하락 베팅 수요와 시장 참여자의 방향 쏠림을 보여주는 보조 패널에 가깝다.
- 기준선: `인버스·곱버스 거래대금 / 정방향 레버리지 거래대금`, `SQQQ 거래대금 / TQQQ 거래대금`, `최근 20영업일 percentile`, `거래대금 spike`를 본다.
- 시각화: 국내는 인버스·곱버스 basket 거래대금과 정방향 레버리지 basket 거래대금을 나란히 보여준다. 미국은 `SQQQ/TQQQ 거래대금 비율`과 Nasdaq-100 가격을 같이 보여준다.
- 제품 의미: 인버스·곱버스 거래가 늘면 시장 참여자의 하락 베팅 수요가 커지고 있다는 뜻이다. 숏 유저에게는 “나만 보는 하락 관점이 시장에서도 커지는가”를 확인하는 반복 방문 지표가 된다.
- 고정 문구 후보: `하락 베팅 ETF 거래대금이 정방향 레버리지보다 빠르게 늘고 있습니다. 시장의 방어적·하락 베팅 수요가 커지는 구간입니다.`
- 경계: 이 지표는 후행적 군중심리 성격이 강하다. 하락 베팅 수요가 너무 커지면 오히려 숏 포지션 과밀과 숏커버 위험도 함께 커질 수 있다. 레버리지·인버스 ETF는 일일 목표 수익률 상품이라 장기 성과를 단순 지수 배율로 설명하지 않는다.

#### 국민연금 국내주식 리밸런싱 압력

- Signal ID: `NPS_DOMESTIC_EQUITY_REBALANCING_PRESSURE`
- 사용자가 읽는 질문: 국민연금의 국내주식 실제 비중이 연간 목표 비중보다 얼마나 높은가?
- 목표선 source: [국민연금기금운용본부 > 운용정책 > 자산배분](https://fund.nps.or.kr/oprtplcy/astaprtplcy/getOHEC0005M0.do)
- 실제 비중 source: [국민연금기금운용본부 > 운용현황 > 포트폴리오 현황](https://fund.nps.or.kr/oprtprcn/ivsmprcn/getOHED0016M0.do)
- 확인한 기준: 2026년 6월 26일 공식 페이지 확인 기준, `14.9%`는 오늘 매일 변하는 목표선이 아니라 `2026년도 목표 포트폴리오`의 국내주식 `2026년 말(B)` 목표 비중이다. 같은 페이지에는 `2025년 말(A)`도 `14.9%`로 표시된다.
- 실제 비중: 포트폴리오 현황 페이지는 `2026년 3월 말 기준` 국내주식 `320.9조 원`, `21.0%`를 표시한다. 페이지 주석상 포트폴리오 현황은 매월 말 기준 공개되며 수치는 잠정치다.
- 갱신 성격: 월간·연간 저빈도 지표다. 실시간 숏 근거가 아니라 한국 시장 내부의 구조적 매도·리밸런싱 압력 후보로 쓴다.
- 시각화: 목표선 `14.9%`를 가로선으로 두고, 실제 비중 `21.0%`를 점으로 표시한다. 초과 폭 `+6.1%p`를 크게 보여준다.
- 제품 의미: 실제 국내주식 비중이 연간 목표보다 높으면 향후 리밸런싱 과정에서 국내주식 비중을 낮출 압력이 남아 있을 수 있다. 한국 대형주와 시장 수급을 보는 숏 관점 보조 근거가 된다.
- 고정 문구 후보: `국내주식 비중이 2026년 목표보다 높습니다. 리밸런싱 압력이 남아 있을 수 있습니다.`
- 경계: 목표 대비 초과가 곧바로 특정 날짜의 매도 예정액을 뜻하지 않는다. 실제 비중은 주가 변동, 전체 기금 규모, 해외자산 평가, 환율, 신규 자금 흐름으로도 변한다. `국민연금 매도 예정` 같은 단정 문구는 쓰지 않는다.

#### 투자주체별 수급 방향

- Signal ID: `KOREA_INVESTOR_NET_FLOW_DIRECTION`
- 사용자가 읽는 질문: 개인·기관·외국인 중 누가 한국 시장을 사고 있고, 누가 팔고 있는가?
- 핵심 source 후보: [KRX 정보데이터시스템](https://data.krx.co.kr/)의 투자자별 거래실적, 공공데이터포털의 KRX 투자자별 매매동향 관련 dataset 후보
- 기본 데이터 후보: KOSPI, KOSDAQ, KOSPI200 선물의 개인·기관·외국인 매수대금, 매도대금, 순매수대금. V0 기본값은 `순매수대금 = 매수대금 - 매도대금`이다.
- 갱신 성격: 일별 또는 장 마감 이후 수급 방향 지표다. 장중 실시간 주체별 체결 추적과 분리한다.
- 기준선: 하루 수치보다 `5영업일`, `20영업일`, `60영업일` 누적 순매수를 우선 본다. 하루 순매수는 막대, 누적 순매수는 선으로 표시한다.
- 시각화: 0선을 기준으로 개인·기관·외국인의 순매수/순매도 막대를 위아래로 보여준다. 누적 보기에서는 각 주체의 누적 순매수 선을 KOSPI·KOSDAQ 지수와 나란히 보여준다.
- 제품 의미: 외국인·기관이 팔고 개인이 받는 구간, 또는 개인만 사고 지수가 버티는 구간은 시장 상승의 질을 의심하게 만드는 숏 관점 보조 근거가 된다.
- 고정 문구 후보: `외국인·기관 순매도와 개인 순매수가 겹치고 있습니다. 지수 방어의 주체를 확인해야 하는 구간입니다.`
- 경계: 거래대금과 거래량은 참여 강도만 보여주며 매수·매도 우위를 직접 말하지 않는다. 수급 방향을 판단할 때는 순매수대금을 기본으로 한다. 순매도 자체가 곧 하락을 뜻하지 않으므로 가격 흐름과 함께 본다.

#### KOSPI·KOSDAQ 빚투 압력 점검

- Signal ID: `KOREA_MARGIN_CALL_PRESSURE_3_STAGE`
- 사용자가 읽는 질문: KOSPI·KOSDAQ에 빚내서 산 돈이 쌓였고, 지수 하락을 만나 실제 강제 매도 흔적으로 넘어가고 있는가?
- 핵심 source 후보: [금융투자협회 종합통계 FreeSIS](https://freesis.kofia.or.kr/)의 `신용공여현황 > 신용공여 잔고 추이`, `증시자금 > 증시자금추이`
- 확인한 항목 경로: FreeSIS 사이트맵 기준 `parentDivId=MSIS10000000000000`, `serviceId=STATSCU0100000070`, 항목명 `신용공여 잔고 추이`
- 추가 확인 후보: FreeSIS 사이트맵 기준 `parentDivId=MSIS10000000000000`, `serviceId=STATSCU0100000060`, 항목명 `증시자금추이`. 위탁매매 미수금과 반대매매 금액이 이 화면에서 자동 추출 가능한지 구현 spike로 확인한다.
- 1단계 `빚내서 산 돈`: KOSPI·KOSDAQ 신용융자 잔고 시계열을 본다. 빚을 낸 매수세가 시간이 지날수록 증가하는지, 최근 기울기가 가팔라졌는지가 핵심이다.
- 2단계 `지수가 밀림`: KOSPI·KOSDAQ 지수 하락률 또는 최근 고점 대비 낙폭을 같은 시간축에 겹쳐 본다. 빚내서 산 돈이 많은 상태에서 가격이 꺾이면 버티기 어려운 구간으로 본다.
- 3단계 `강제로 팔린 돈`: 위탁매매 미수금, 실제 반대매매 금액, 신용잔고 감소 속도 중 확보 가능한 항목을 붙인다. 강제 청산이 이미 나오기 시작했는지를 확인하는 단계다.
- 기본 데이터 후보: 시장별 신용융자 잔고, 예탁증권담보융자 잔고, 총 신용공여 잔고, KOSPI·KOSDAQ 지수, 위탁매매 미수금, 실제 반대매매 금액. 구현 전 KOSPI·KOSDAQ 구분 컬럼, 미수·반대매매 항목명, 단위를 확정한다.
- 갱신 성격: 일별 또는 영업일 단위의 수급 압력 지표다. 10초 단위 실시간 지표가 아니라 장 마감 이후 누적 레버리지와 청산 압력을 확인하는 카드에 가깝다.
- 기준선: 절대 잔고보다 `최근 20영업일 증가율`, `최근 60영업일 percentile`, `최근 고점 대비 지수 낙폭`, `신용잔고 감소 속도`를 함께 본다. 시장 규모가 다른 KOSPI와 KOSDAQ을 같은 금액 기준으로 비교하지 않는다.
- 시각화: 핵심은 별도 카드 여러 개가 아니라 `KOSPI 가격 차트` 위에 빚투 관련 흔적을 올리는 것이다. 상단은 KOSPI 종가 선 또는 캔들, 하단은 `빚내서 산 돈`, `결제 못 맞춘 돈`, `강제로 팔린 돈`을 같은 날짜축의 선·막대로 배치한다. 반대매매 급증일과 미수 급증일은 KOSPI 차트 위에 marker로 찍는다.
- 제품 의미: 신용잔고 단독은 `빚내서 산 사람이 많다`는 뜻이다. 여기에 지수 하락, 미수금 증가, 반대매매 금액 증가가 같은 날짜축에서 겹치면 `빚투가 실제 매물로 바뀌는 장면`을 사용자 스스로 상상할 수 있다.
- 고정 문구 후보: `지수가 밀린 날, 빚투·미수·반대매매가 같이 움직였는지 봅니다.`
- 경계: 신용잔고 증가는 상승장의 힘일 수도 있어 즉시 하락 신호가 아니다. `반대매매 급증일`은 일별 spike이며 장중 특정 시각을 뜻하지 않는다. FreeSIS의 실제 데이터 호출 endpoint, 항목 정의, 재표시 조건은 구현 전 다시 확인한다.

##### KOSPI 빚투 매물 지도 구현 가능성

- 화면 후보 이름: `KOSPI 빚투 매물 지도`
- V0 판단: 가격 차트는 Yahoo Finance 계열 provider를 우선 사용하고, 빚투·미수·반대매매 데이터만 무료 공공·준공공 source를 붙인다. 공공데이터포털 지수 API는 공식 일별 검산·백필 fallback이지, 사용자가 보는 KOSPI·KOSDAQ 차트의 1차 source로 두지 않는다.
- KOSPI·KOSDAQ 차트 source: prototype과 V0 화면은 Yahoo Finance chart endpoint를 우선 사용한다. 이유는 사용자가 보는 차트에는 일중 흐름과 빠른 갱신 감각이 필요하고, 공공데이터포털의 일 1회 지수 데이터는 이 목적에 맞지 않기 때문이다. Yahoo 이용 조건과 공개 서비스 재표시 조건은 구현 전 별도 확인한다.
- KOSPI·KOSDAQ 공식 fallback: [공공데이터포털 금융위원회_지수시세정보](https://www.data.go.kr/data/15094807/openapi.do). 공식 설명 기준 한국거래소 주요 지수의 시가, 고가, 저가, 종가, 등락률, 거래량을 제공하며, `GetMarketIndexInfoService/getStockMarketIndex`에서 `idxNm`, `basDt`, `beginBasDt`, `endBasDt`로 조회한다.
- 공식 fallback 제약: 2020년 1월 1일 이후 데이터, 일 1회 갱신, 기준일자 다음 영업일 오후 1시 이후 업데이트다. 따라서 실시간 UX source가 아니라 데이터 검산, 장기 백필, provider 장애 fallback에만 둔다.
- 신용잔고 source: [금융투자협회 종합통계 FreeSIS](https://freesis.kofia.or.kr/)의 `신용공여 잔고 추이`, `serviceId=STATSCU0100000070`. 공식 메뉴에서 확인한 준공식 source다.
- FreeSIS API 판단: 문서화된 공개 Open API는 확인하지 못했지만, FreeSIS 신형 화면의 eXbuilder 내부 submission인 `/meta/getSrvData.do`와 `/meta/getMetaDataList.do`를 확인했다. V0는 이 내부 submission을 `kofia-freesis-http` provider로 캡슐화하고, 이후 수익화 또는 안정화 단계에서 더 공식적인 API·상업 provider로 교체할 수 있게 결합도를 낮춘다.
- FreeSIS 과거 데이터 백필: 2026년 6월 28일 확인 기준, `STATSCU0100000060BO`와 `STATSCU0100000070BO`는 `tmpV1=D`, `tmpV40=01`, `tmpV45=<시작일>`, `tmpV46=<종료일>` 조합으로 5년치 일별 데이터를 받을 수 있다. `tmpV40=01`은 요약 API 최신값과 스케일이 맞는 단위 코드로 확인했다.
- FreeSIS import 계약: jobs package의 margin supply ingest는 `FREESIS_MARGIN_SUPPLY_HTTP=1`로 FreeSIS 5년치 HTTP provider를 사용한다. 기존 `FREESIS_MARGIN_SUPPLY_ROWS_PATH` JSON 행 배열과 `FREESIS_STOCK_FUNDS_TEXT_PATH`/`FREESIS_CREDIT_BALANCE_TEXT_PATH` 텍스트 import는 자동 수집 장애 시 수동 백필 fallback으로 유지한다.
- 미수·반대매매 source 후보: FreeSIS `증시자금추이`, `serviceId=STATSCU0100000060`. 메뉴와 공지 경로는 확인했지만, 위탁매매 미수금·반대매매 금액 컬럼을 자동 수집할 수 있는지와 재표시 조건은 구현 spike에서 확정한다. 자동 수집이 불안정하거나 약관상 애매하면 V0는 운영자 수동 CSV import 또는 해당 layer 보류로 낮춘다.
- Provider 계약 후보: 날짜 기준으로 `date`, `market`, `indexClose`, `creditBalance`, `receivableBalance`, `forcedSaleAmount`, `sourcePublishedAt`, `sourceStatus`를 정규화한다. 미수 또는 반대매매가 확보되지 않은 날짜는 값을 추정하지 않고 결측으로 표시한다.
- V0 구현 순서: 먼저 KOSPI만 그린다. 이후 KOSDAQ toggle 또는 비교 모드를 붙인다. KOSPI와 KOSDAQ을 한 화면에 동시에 넣어 설명이 흐려지면 기본값은 KOSPI로 유지한다.
- 구현 전 확인 항목: Yahoo chart 이용 조건과 지연 시간, FreeSIS 내부 submission의 재표시 조건, 자동 접근 허용 범위, 장애 시 fallback 정책, 공공데이터포털 API key 발급과 호출량.

### 차후 개발 목록

#### 대차잔고·공매도 실행 압력

- Signal ID 후보: `SHORT_SELLING_BORROW_BALANCE_PRESSURE`
- 상태: 옵션 보류
- 제품 질문: 주식을 빌려 둔 물량과 실제 공매도 거래가 늘면서 하방 포지션이 쌓이고 있는가?
- source 후보: [KRX 정보데이터시스템](https://data.krx.co.kr/)의 공매도 거래·잔고 관련 항목, [금융투자협회 종합통계 FreeSIS](https://freesis.kofia.or.kr/)의 대차거래 관련 항목
- 기본 데이터 후보: 대차잔고, 대차거래 체결·상환, 공매도 거래대금, 공매도 잔고, 공매도 비중, 가격 변화
- 원하는 그림: `대차잔고 증가`를 숏 재료 장전, `공매도 거래대금 증가`를 실제 매도 실행, `공매도 잔고 증가`를 아직 남아 있는 숏 포지션으로 분리해서 보여준다.
- 제품 의미: 대차잔고와 공매도 거래가 가격 하락과 함께 늘면 실제 하방 압력이 강해지는 그림이 된다. 반대로 대차잔고와 공매도 잔고가 높은 상태에서 가격이 오르면 숏커버·숏스퀴즈 위험도 커진다.
- 보류 이유: 해석이 양방향이다. 숏 근거로도, 숏 포지션 과밀 위험으로도 읽힌다. 종목별·시장별 기준, 공매도 제한·재개 같은 제도 이벤트, 데이터 재표시 조건을 먼저 확인해야 한다.
- 진입 조건: 대차잔고와 공매도 거래대금의 안정적인 source, 시장·종목 단위 구분, 숏스퀴즈 경계 문구, 가격 overlay 기준을 확정한 뒤 보조 지표로 승격한다.

#### 장중 투자주체 수급 추적

- Signal ID 후보: `INTRADAY_INVESTOR_FLOW_TRACE`
- 제품 질문: 어느 시간대에 개인·기관·외국인이 사고팔았고, 그때 KOSPI·KOSDAQ 가격은 어떻게 움직였는가?
- 원하는 그림: 장중 KOSPI·KOSDAQ 가격 라인 아래에 5분 또는 10분 단위 개인·기관·외국인 순매수 막대를 시간축으로 정렬한다.
- 제품 의미: `오전 상승 구간에서 개인이 순매수하고 외국인·기관이 순매도했다`처럼 누가 어느 가격 흐름을 받았는지 보여줄 수 있다. 잘 구현하면 대표 기능 후보가 된다.
- 보류 이유: 공개·무료 source는 일별 투자자별 거래실적에 머물 가능성이 높다. 시간대별 투자주체 순매수는 KRX, Koscom, 증권사 데이터 상품 또는 유료 API 확인이 필요하다.
- 진입 조건: 데이터 공급처, 비용, 재표시 권한, 지연 시간, KOSPI·KOSDAQ·선물 지원 범위를 확인한 뒤 V2 후보로 승격한다.

### 표현 방식 보류

#### 환율-외국인 수급 괴리

- 상태: 표현 방식 후보로 보류
- 성격: 새 독립 지표가 아니라 `USD/KRW 환율`과 `투자주체별 수급 방향`을 조합해 보여주는 방식이다.
- 제품 질문: 원화 약세와 외국인 순매도가 같은 방향으로 겹치면서 한국 시장 하락 압력을 만들고 있는가?
- 보류 이유: 개념은 유용하지만 현재 확정된 환율·수급 지표의 표현 문제에 가깝다. 별도 Signal로 늘리면 지표 수만 많아지고 제품 밀도가 떨어질 수 있다.
- 재검토 조건: 환율과 외국인 수급을 같은 시간축에 겹쳤을 때 사용자가 즉시 이해하는 화면 패턴이 나오면 조합 카드로 승격한다.

### 설명 후 선택 후보

| 후보 | 쓸 수 있는 이유 | 보류 이유 |
|---|---|---|
| 달러인덱스 | 글로벌 달러 강세를 한 숫자로 보여준다. | 국내 사용자에게는 USD/KRW가 더 직관적일 수 있다. |
| 원유·쿠싱 재고 | 유가 움직임의 원인을 설명할 수 있다. | 재고 개념 설명이 필요하고 상시 점수 지표로는 무거울 수 있다. |
| 국내·해외 정유주 | 호르무즈·유가 이슈가 주식으로 전이되는지 보여준다. | 이벤트성 지표에 가까워 상시 v0 점수에는 과할 수 있다. |
| 삼성전자·SK하이닉스 레버리지 | 반도체 과열 체감에 좋다. | 레버리지 정의와 source를 먼저 고정해야 한다. |
| 샌디스크·마이크론 | 메모리 사이클 비교에 유용하다. | 국내 MVP의 초점을 흐릴 수 있어 필요가 확인된 뒤 검토한다. |
| 국내·해외 경기 침체주 | 위험 회피 자금 이동을 볼 수 있다. | basket 정의가 임의적이면 노이즈가 된다. |

### v0 보류 후보

| 후보 | 보류 이유 |
|---|---|
| VIX 역방향 | 유명한 지표지만 국내 사용자에게 설명 비용이 있고, 첫 지표로는 환율·유가·수급보다 직관성이 낮다. |
| 미국 margin debt | 갱신 주기가 느리고 국내 MVP에서 해석 비용이 높다. |
| 내부자 매도 압력의 점수 편입 | 첫 시그니처 단서로는 유지하되, 국내 시장 최소 점수에 섞으면 의미가 흐려진다. |
| Twelve Data 의존 지표 | 무료 공공·준공공 우선 원칙과 충돌할 수 있으므로 fallback 후보로만 둔다. |

## 작업 순서

### 2026-06-26 진행 기록

- 사용자가 V0 첫 목표로 `USD/KRW`, `KOSPI`, `KOSDAQ`, `NASDAQ` 그래프 렌더링과 10초 갱신을 승인했다.
- 빠른 검증용 source는 Yahoo Finance chart endpoint로 시작한다. 정식 source 확정이나 재배포 조건 확정으로 보지 않는다.
- 그래프 구현은 사용자 승인에 따라 shadcn `Chart` registry를 사용한다. 해당 registry가 요구하는 `recharts@3.8.0`을 앱 의존성으로 둔다.

### 2026-06-27 진행 기록

- 사용자가 첫 구현 지표로 `KOREA_MARGIN_CALL_PRESSURE_3_STAGE`를 선택했다.
- FreeSIS 공식 화면 경로는 `parentDivId=MSIS10000000000000`, `serviceId=STATSCU0100000070`로 확인했다.
- FreeSIS 신형 화면은 문서화된 단순 REST API가 아니라 eXbuilder 기반 메타 submission을 사용하므로, V0 구현은 공식 source 후보를 기록하고 fixture로 계산 계약과 표시 방식을 먼저 고정한다.
- 홈 첫 화면은 `KOSPI·KOSDAQ 빚투 압력 점검` board로 전환한다. Yahoo Finance 네 지표 화면 prototype은 제거하고, KOSPI 가격 정규화에 필요한 provider 유틸만 유지한다.
- 사용자는 별도 단계 카드보다 `KOSPI 가격 차트 위에 신용잔고, 미수, 반대매매 발생 흔적을 올리는 그림`이 직관적이라고 판단했다.
- KOSPI·KOSDAQ 가격 차트는 Yahoo Finance chart endpoint를 우선 source로 유지한다. 공공데이터포털 `금융위원회_지수시세정보`는 일 1회 갱신이라 공식 검산·백필 fallback으로만 둔다.
- FreeSIS 실제 화면과 내부 submission에서 `증시자금추이`의 `위탁매매 미수금`, `위탁매매 미수금 대비 실제 반대매매금액`과 `신용공여 잔고 추이`의 `신용거래융자 유가증권/코스닥` 컬럼을 확인했다.
- 홈 화면을 `KOSPI 빚투 매물 지도` 단일 chart surface로 정리했다. 가격 provider는 Yahoo Finance chart endpoint, 빚투 layer는 FreeSIS HTTP provider와 DB 저장값으로 분리해 이후 유료·안정 provider로 교체 가능한 DTO 경계를 둔다.
- V0 구현은 FreeSIS 내부 submission 응답의 원 단위 값을 백만원 단위 행으로 변환한 뒤 기존 `백만원 → 십억원` 정규화 경로로 `indicator_observations`에 저장한다. 홈 API는 저장값을 우선 사용하되 값이 없으면 fixture fallback을 유지한다.

1. 우선 설명 후보 조사
   - 각 후보마다 왜 상시 볼 가치가 있는지, 어떻게 읽는지, 무료 공공·준공공 source 후보, 어떤 이벤트와 연결할 때 하락 서사가 되는지, 보류 위험을 정리한다.
   - 이 단계에서는 구현 코드를 작성하지 않는다.

2. 사용자 승인
   - v0에 넣을 최소 2~4개 지표를 사용자가 승인한다.
   - 승인되지 않은 후보는 보류로 남긴다.

3. 최소 지표 계약
   - 승인된 지표만 관측 주기, 방향, 결측 정책, 보존 조건, 연결 가능한 이벤트 유형을 정의한다.
   - source 이용 조건과 공개 표시 조건을 확인한다.

4. 최소 구현
   - 승인된 지표만 수집·저장·조회·표시한다.
   - 점수 계산은 필요 최소로 두고, 결측 weight를 몰래 재분배하지 않는다.

5. 기록과 PR
   - 지표 선정 이유, source 조건, 이벤트-서사 연결, 검증 결과, 남은 위험을 이 계획과 PR 본문에 남긴다.
   - merge-ready에서 멈춘다.

## Acceptance

- [x] 우선 설명 후보마다 쉬운 설명, 읽는 법, 상시 관찰 가치, source 후보, 이벤트와 연결된 하락 서사 가능성, 보류 위험이 정리됨
- [x] 사용자가 v0 최소 지표로 `KOSPI 빚투 매물 지도`를 승인함
- [x] 승인되지 않은 지표가 fixture, score component, UI 문구에 섞이지 않음
- [x] 승인된 지표의 source 이용 조건과 공개 표시 조건이 기록됨
- [x] 지표 나열만으로 끝나는 후보는 보류하거나 관찰 재료로 낮춤
- [x] 이벤트 콘텐츠만으로 운영되는 블로그형 구조가 되지 않도록 상시 지표 surface의 역할이 유지됨
- [x] 구현 단계에서는 deterministic domain test, job test, web test/build가 범위에 맞게 통과함
- [x] 투자 추천·시장 전체 롱/숏 비율로 오인될 문구를 사용하지 않음
- [x] roadmap과 PR 본문이 실제 결과와 일치함

## 검증

문서·지표 선정 단계:

```text
node scripts/harness/check-docs.mjs
```

구현 단계로 승격한 뒤:

```text
pnpm --filter @peak-detective/core test
pnpm --filter @peak-detective/core typecheck
pnpm --filter @peak-detective/db test
pnpm --filter @peak-detective/db typecheck
pnpm --filter @peak-detective/jobs test
pnpm --filter @peak-detective/jobs typecheck
pnpm --filter web test
pnpm --filter web lint
pnpm --filter web typecheck
pnpm --filter web build
pnpm harness:verify
```

## 진행 로그

### 2026-06-26 — 계획 재작성

- 상태: 정리됨
- 원인: 이전 계획은 사용자가 이해 가능한 최소 지표와 무료 공공·준공공 source 우선 원칙보다, 기술적으로 가능한 해외·상업·전문 지표 후보를 먼저 나열했다.
- 결정: 기존 active plan을 삭제하고 같은 경로에 새 계획을 작성했다. Phase 5의 첫 Gate는 구현이 아니라 지표 설명, source 후보, 사용자 승인이다.
- 정리: 이전 scoring domain 코드 슬라이스는 premature로 판단해 working tree에서 제거했다.
- 다음: 우선 설명 후보의 source 후보와 쉬운 해석을 정리한다.

### 2026-06-26 — 이벤트 기반 하락 서사 가설 기록

- 상태: 기록 완료
- 맥락: 사용자는 단순 지표 1·2·3은 네이버증권 같은 기존 금융 서비스에서도 충분히 볼 수 있으므로, 이 제품이 지표를 디자인적으로 잘 풀어내려면 현재 발생했거나 발생할 이벤트와 지표를 엮어 하락 서사와 연결해야 한다고 판단했다.
- 결정: Phase 5의 지표 평가는 숫자 자체의 유용성만 보지 않고, 이벤트와 연결했을 때 사용자가 납득 가능한 하락 서사 후보를 만들 수 있는지를 함께 본다.
- 보강: 상시 지표를 배제하지 않는다. 핵심 지표는 반복 방문 가능한 데이터 surface로 유지하고, 이벤트는 그 지표를 서사, 이해, 직관, 흐름으로 연결하는 맥락으로 다룬다.
- 예시: USD/KRW 상승, 외국인 순매도, 반도체 상대 약세가 동시에 나타나면 `원화 약세 + 외국인 이탈 + 주도주 약화`라는 하락 서사 후보로 읽을 수 있다.
- 경계: 이 가설은 아직 확정된 제품 포맷이 아니다. 지표나 이벤트를 매매 신호로 단정하지 않고, 설명 가능한 후보와 반대 증거를 함께 검증한다.
- 정리: 우선 설명 후보 브리프에 `상시 관찰 가치`, `이벤트 연결`, `하락 서사 가능성` 항목을 추가했다.
- 다음: 사용자가 v0 최소 지표 후보를 승인하거나 조정한다.

### 2026-06-26 — Yahoo Finance V0 그래프 구현 착수

- 상태: 구현 완료
- 승인: 사용자가 `USD/KRW`, `KOSPI`, `KOSDAQ`, `NASDAQ` 그래프를 첫 구현 목표로 승인했다.
- 범위: 레이아웃 시안, 점수화, 대결판, 이벤트 카드, 내부자 매도 레이더는 제외하고 네 지표의 1일 intraday 그래프 렌더링과 10초 갱신만 구현한다.
- provider: 최저비용·빠른 검증을 위해 Yahoo Finance chart endpoint를 prototype provider로 사용한다. 이는 정식 source 확정이나 공개 서비스 재배포 조건 확정이 아니다.
- 경계: Yahoo provider symbol은 UI 계약에 직접 노출하지 않고 provider 독립 시계열 DTO로 정규화한다. 개별 지표 실패가 전체 화면 실패로 번지지 않게 한다.
- 검증: `@peak-detective/market-baselines` 정규화 테스트, web lint/typecheck/build, 브라우저 수동 확인을 실행한다.

### 2026-07-04 — PR #14 merge 후 완료 처리

- 상태: 완료
- merge: [PR #14 Phase 5 빚투 지표 V0 적용](https://github.com/fireonmac/peak-detective/pull/14)이 `main`에 squash merge됐다.
- 결과: 홈 화면은 `KOSPI 빚투 매물 지도` 단일 surface로 정리됐고, Yahoo KOSPI 가격, FreeSIS 신용잔고·미수금·반대매매 적재와 API DTO 경계가 추가됐다.
- 검증: PR CI `verify` 통과. 로컬에서는 targeted Vitest, jobs/web typecheck, docs harness, Next build를 통과했다.
- 남은 위험: FreeSIS HTTP provider는 비공식 endpoint 성격이므로 안정 source로 교체 가능한 provider 경계를 유지한다. DB 저장값이 없거나 조회 실패 시 API fixture fallback을 쓰는 정책은 운영 전 재검토한다.
- 다음: `KOSPI 빚투 매물 지도` UX polish와 `개인·기관·외국인·연기금 수급 손바뀜 지도` source 조사를 별도 작업으로 다룬다.
