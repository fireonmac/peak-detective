# `apps/web/src/app/insider-trades`

OpenDART + SEC 내부자·주요주주 보유 증감 전광판 route다.

## 현재 route 역할

`/`는 기본 진입점이며 `/insider-trades`로 redirect한다. `theme`, `ticker` query가 있으면 redirect 대상에도 유지한다.

`/insider-trades`는 현재 **OpenDART + SEC 내부자·주요주주 보유 증감 전광판 V0**다.

상세 주식 분석 도구로 확장하지 않기 위해 전광판에는 테마 탭과 다음 열만 둔다.

- 종목
- 관계자
- 규모
- 사유
- 거래일

검색, 종목 상세 페이지, 실시간 가격 차트, 재무제표, 뉴스, 목표가, 기술적 지표는 홈 V0 범위가 아니다.

`/insider-trades`는 설명형 랜딩이나 큰 페이지 제목을 두지 않는다. 첫 화면은 테마별 전광판 surface이며, OpenDART/SEC 조회 실패나 표시할 거래 없음은 원장 행이 아니라 표 영역의 빈 상태로 분리한다.

## 데이터 경계

V0는 [D-024]에 따라 한국 OpenDART 임원·주요주주 소유 증감과 미국 SEC Form 4 내부자 거래를 한 전광판에 표시한다.

운영 read path에서 미국 SEC EDGAR와 한국 OpenDART는 직접 호출하지 않는다. scheduler job이 PostgreSQL에 저장한 `source_filings`와 `insider_transactions`를 읽고, 저장 데이터가 없으면 외부 source fallback 없이 빈 상태를 표시한다.

화면의 테마·issuer 목록은 `@peak-detective/insider-trades`의 board 정의에서 파생한다. scheduler 수집 대상도 같은 정의를 사용해 화면에 표시되는 종목이 저장 수집에서 빠지지 않게 한다.

한국 OpenDART 저장 수집은 `insider-trades:ingest-opendart-elestock` scheduler job이 맡고, 화면은 `opendart-elestock` source로 저장된 row만 읽는다. web runtime에는 OpenDART API key가 필요하지 않다.

- 한국 source: scheduler가 저장한 OpenDART `elestock.json` DB read model
  - 대상 issuer: `한국 반도체` 탭의 삼성전자, SK하이닉스
  - 표시 값: 임원·주요주주 특정증권등 소유 증감 수
  - 사유 라벨: 화면에서는 SEC 행과 맞춰 `매수`, `매도`, `변동 없음`으로 통일한다.
  - 주의: OpenDART 소유 증감은 내부자·주요주주의 매수·매도 흐름으로 표시하되, 실제 장내 체결 방식까지 단정하지 않는다.
- 미국 source: scheduler가 저장한 SEC Form 4 DB read model
- 미국 대상 issuer: `미국 반도체`, `AI 플랫폼`, `정유/에너지` 탭의 감시 universe로 한정한다.
  - 미국 반도체: NVIDIA, AMD, Broadcom, Micron, Intel
  - AI 플랫폼: Microsoft, Alphabet, Meta, Amazon
  - 정유/에너지: Exxon Mobil, Chevron, ConocoPhillips, Occidental Petroleum, Valero Energy
- 표시 거래: 조회한 non-derivative transaction을 모두 전광판 행으로 표시한다.
- 표시 기간: 화면은 저장 DB에서 거래일 기준 최근 1년 window를 조회하고, 표 하단에 기준 기간을 작은 meta로 표시한다.
- 적격 거래: 보통주 거래 코드 `S`, 처분 코드 `D`, 수량·가격이 있는 매도와 거래 코드 `P` 매수
- 제외 거래: `F`, `A`, `G`, `M` 등 세금 원천징수, 보상, 증여, 행사 맥락. 행에는 짧은 제외 사유 라벨만 표시한다.
- 거래일은 `오늘`, `N일 전`, `N년 전`처럼 상대 시간으로 표시하고 hover/focus에서 정확한 날짜를 표시한다.
- 빈 상태는 짧은 상태명만 표시한다.
- scheduler 수집 중 개별 Ownership XML 조회가 실패한 filing은 저장 단계에서 제외되며, 화면은 저장된 행만 표시한다.
- source attribution과 조회 건수 meta는 전광판 V0 화면에 노출하지 않는다.

가격 source를 아직 붙이지 않았으므로 `고점 근접도`는 이번 화면에 표시하지 않는다.

## 내린 것

2026-07-05 기준으로 다음 국내 fixture/회색지대 화면은 사이트 첫 화면에서 내렸다.

- `KOSPI 빚투 매물 지도`
- `KOSPI 수급 손바뀜 지도`
- 무료 공개 후보 설명판

국내 빚투·수급 아이디어는 문서와 pending plan에 보존하되, 상업 재표시 조건이 확정되기 전까지 홈에 올리지 않는다.

## 구현 원칙

- 실제 데이터와 placeholder 데이터를 같은 행에서 섞지 않는다.
- 내부자 매수·매도는 매매 신호나 가격 예측으로 표현하지 않는다.
- 전광판은 “걸린 장면”을 보여주는 표면이며 종목 분석 페이지로 확장하지 않는다.
- 테마 탭은 전체 시장 탐색이 아니라 의도적으로 감시하는 universe 선택이다.
- 각 테마 아래에는 현재 감시 대상 issuer를 짧은 회사명으로 표시한다. 상장 시장 라벨은 표의 종목 보조 정보에서만 표시한다.
- 회사 로고와 외부 favicon은 표시하지 않는다. 로고가 필요한 경우 별도 provider의 표시·재배포·캐싱 조건을 확인한 뒤 다시 결정한다.
- 테마 탭과 감시 대상 issuer 칩은 모두 단일 issuer 조회로 동작한다.
- 새 데이터 연결은 OpenDART/SEC adapter와 화면 DTO를 분리해 붙인다.
- visible page shell, hero, 설명 카드 없이 전광판 자체가 `/insider-trades`의 첫 화면이 된다.

## 주요 파일

- `page.tsx`: 전광판 route 본문 조립과 search param 선택
- `_components/insider-trades-board.tsx`: 전광판 section 조립과 Suspense 경계
- `_components/insider-trades-board-controls.tsx`: 테마 탭과 issuer 선택 UI
- `_components/insider-trades-board-table.tsx`: 전광판 table, empty state, skeleton
- `_components/insider-trades-board-row.tsx`: 전광판 row와 거래일 tooltip
- `_lib/config.ts`: 테마, issuer, URL 선택 계약
- `_lib/data.ts`: OpenDART/SEC 저장 DB read model 조립
- `_lib/view-model.ts`: 행 표시 라벨, 상장 시장, 날짜·금액 포맷
- `_lib/test-fixtures.ts`: route 테스트용 외부 source fixture
- `*.test.tsx`: route/component 옆에 둔 colocated test

[D-024]: ../../../../../docs/product/decisions.md#d-024-한국-반도체-전광판은-opendart-임원주요주주-소유보고로-시작한다
