# `/investor-flows`

시장 수급 전용 페이지다. 내부자 매수·매도 전광판과 같은 top-level surface이며, `/indicators`의 넓은 지표 묶음에 넣지 않는다.

## 화면 계약

- 첫 화면은 KOSPI 일간 수급을 우선 표시한다.
- 시장 탭은 코스피와 코스닥을 제공하고, 코스피를 기본 선택으로 표시한다.
- 코스닥 탭은 KOSPI와 같은 일간·주간·월간 구조, 투자자 트랙, tooltip 계약을 사용한다.
- 기본 날짜축은 최근 거래일 최소 1주일 이상이다.
- 기본 투자자 트랙은 개인, 외국인, 기관이다.
- chart는 날짜별 투자자 트랙의 순매수 흐름을 막대 그래프로 빠르게 비교하는 용도다.
- hover tooltip은 같은 날짜축에서 매수대금, 매도대금, 순매수대금을 확인하는 용도다.
- 집계 단위는 일간, 주간, 월간을 제공한다.
- 기본 구간은 최신 7거래일이며, 주간은 8주, 월간은 6개월 단위로 표시한다.
- 이전/다음은 선택한 집계 단위의 표시 구간을 이동한다.
- 최신 구간에서는 미래 조회가 생기지 않도록 다음 이동을 비활성화한다.
- 연기금등은 기관에 포함되는 하위 주체이므로 첫 화면의 별도 막대로 노출하지 않는다.

## 데이터 경계

- 이 route는 KRX 또는 pykrx를 직접 호출하지 않는다.
- RSC와 route-local data facade는 수급 board를 요청하며 Drizzle 구현체를 직접 조립하지 않는다.
- `@peak-detective/investor-flows`의 board service가 `InvestorFlowObservationRepository` contract로 저장된 `investor_flow_observations`를 읽어 집계와 navigation model을 만든다.
- web app-level adapter가 Postgres pool과 Drizzle repository 구현체를 조립한다.
- 저장 데이터는 기관 하위 주체인 연기금등을 보존하지만, 기본 화면은 기관 합계만 표시한다.
- 데이터가 없거나 DB 조회가 실패하면 결측·실패 상태를 표시한다.
- 수집은 `@peak-detective/jobs`의 pykrx 기반 `ingest-investor-flows` job이 담당한다.
- Local Production Compose에서는 통합 `scheduler`의 `investor-flows:ingest-kospi`, `investor-flows:ingest-kosdaq` job이 KST 18:30 기본값으로 하루 한 번 실행한다.
- scheduler market 목록은 `INVESTOR_FLOW_INGEST_MARKETS=KOSPI,KOSDAQ`로 조정하고, 수동 CLI는 `--market KOSPI` 또는 `--market KOSDAQ`으로 별도 실행한다.
- 수집 실패나 휴장일 주변 결측은 다음 정상 실행 때 lookback window를 다시 upsert하는 방식으로 보정한다.
