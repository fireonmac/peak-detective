---
id: 2026-07-11-beneficial-owner-source-ingest
phase: 5
status: pending
created: 2026-07-11
---

# Phase 5 — 핵심 보유자 source ingest V0

## 작업 계약

- 작업 ID: `2026-07-11-beneficial-owner-source-ingest`
- 현재 Phase: Phase 5
- 통합 상태: pending. 사용자 검토 전에는 구현하지 않는다.
- 목표: 워치리스트 종목에 대해 구조화된 `핵심 보유자` 원천 API만 scheduler가 source별로 직접 수집하고, 저장된 원천 row를 통합 read model로 변환해 화면에서 `마지막 공시 기준` 보유량·보유율·최근 변동·기준 공시를 표시한다.
- 관련 컨텍스트: [D-017](../../product/decisions.md#d-017--첫-시그니처-단서는-반도체-내부자-매도-레이더다), [D-024](../../product/decisions.md#d-024-한국-반도체-전광판은-opendart-임원주요주주-소유보고로-시작한다), [OpenDART 대량보유 상황보고](https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS004&apiId=2019021), [OpenDART 임원ㆍ주요주주 소유보고](https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS004&apiId=2019022), [SEC EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces), [SEC Forms 3/4/5 investor bulletin](https://www.sec.gov/files/forms-3-4-5.pdf)
- 허용 변경 범위: OpenDART `majorstock` provider/job, 기존 SEC Form 3/4/5 및 OpenDART `elestock` ingest와의 통합 경계, source filing 저장 schema 또는 별도 normalized owner source schema, tracked holder read model, `/insider-trades` UI, 관련 문서와 테스트
- 변경 금지 범위: 기존 저장 DB만 재가공해서 핵심 보유자라고 표시하는 구현, source ingest 없이 refresh job만 추가하는 구현, OpenDART/SEC 실시간 요청을 사용자 화면 request path에 직접 넣는 구현, 투자 추천·매수·매도 신호화, 인물 고유 ID가 없는 국내 데이터를 고유 식별된 개인처럼 표시하는 표현, SEC 13D/G HTML/text 문서를 heuristic으로 파싱해 보유량·보유율로 표시하는 구현
- 완료 조건: scheduler가 `US Form 3/4/5`, `KR elestock`, `KR majorstock` source를 명시적으로 분기 수집하고, 이 원천들이 하나의 핵심 보유자 read model로 통합되어 UI에 표시된다. 미국 5% beneficial owner 자동 추출은 V0 완료 조건이 아니다.
- 실행할 검증: provider parser unit test, job success/partial/failure test, 실제 PostgreSQL repository integration test, scheduler registry/status test, web component/route test, `node scripts/harness/check-docs.mjs`, 관련 package typecheck/lint, dev DB smoke ingest
- 결정 변경: 개발 결정 기록 필요. 핵심 보유자 source ingest와 read model 경계를 새 개발 결정으로 기록한다.

## 전제 정정

이 작업은 기존 `source_filings` / `insider_transactions`를 스케줄마다 다시 쿼리해 후보를 계산하는 작업이 아니다.

핵심 요구는 다음이다.

```text
scheduler
→ source별 원천 API 직접 호출
→ 원천 응답 저장
→ 마지막 공시 기준 owner/holding/event read model 생성
→ UI는 저장된 read model만 조회
```

잘못된 범위는 명시적으로 배제한다.

- `refresh-tracked-insiders`만 추가하고 기존 DB row를 재가공하는 것은 완료가 아니다.
- OpenDART `elestock`만으로 국내 5% 이상 보유자 기능을 구현했다고 볼 수 없다.
- SEC Form 4만으로 미국 5% 이상 beneficial owner 기능을 구현했다고 표시하지 않는다.
- SEC 13D/G는 구조화된 보유량 API가 확인되기 전까지 자동 파싱하거나 UI 숫자로 표시하지 않는다.
- UI 패널과 read model만 있어도 source ingest가 없으면 이 작업은 완료가 아니다.
- 이 기능은 실시간 보유량이 아니라 `마지막 공시 기준` 보유량을 표시하는 기능이다.

## Source 분기

핵심 보유자 기능은 내부자 거래와 대량보유자를 같은 말로 뭉개지 않는다. source별 책임을 분리한다.

| 시장 | Source | 목적 | 식별 기준 | 주요 필드 |
|---|---|---|---|---|
| US | Form 3/4/5 | 임원, 이사, 10% owner의 보유와 거래 변동 | issuer CIK + reporting owner CIK | reporting owner, relationship, transaction code, shares, post transaction shares |
| KR | OpenDART `elestock.json` | 임원ㆍ주요주주 소유보고 | corp code + 보고자명 fallback | `repror`, `isu_exctv_*`, `isu_main_shrholdr`, `sp_stock_lmp_cnt`, `sp_stock_lmp_rate` |
| KR | OpenDART `majorstock.json` | 5% 이상 대량보유 상황보고 | corp code + 대표보고자명 | `repror`, `stkqy`, `stkqy_irds`, `stkrt`, `stkrt_irds`, `report_resn` |

OpenDART 공식 문서상 `majorstock.json`은 대량보유 상황보고 API이며 `repror`, `stkqy`, `stkrt`, `stkrt_irds`, `report_resn`을 제공한다. `elestock.json`은 임원ㆍ주요주주 소유보고 API이며 `repror`, `sp_stock_lmp_cnt`, `sp_stock_lmp_rate`를 제공한다.

SEC V0는 `data.sec.gov/submissions/CIK##########.json`로 회사별 제출 이력을 조회하고, 구조화 XML이 있는 `3`, `4`, `5`만 수집한다. SEC 13D/G는 5% 이상 beneficial ownership 공시이지만 문서 형식이 Form 4 XML처럼 균일하지 않으므로 V0 자동 수집·파싱 대상에서 제외한다.

## V0 / Later 경계

V0는 “정확히 뽑을 수 있는 것”만 구현한다.

| 범위 | 상태 | 이유 |
|---|---|---|
| KR 5%+ 대량보유자 | V0 포함 | OpenDART `majorstock.json`이 구조화 필드를 제공한다. |
| KR 임원ㆍ주요주주 | V0 포함 | OpenDART `elestock.json`이 구조화 필드를 제공한다. |
| US 경영진/내부자 | V0 포함 | Form 3/4/5 ownership XML은 비교적 구조화되어 있다. |
| US 5%+ beneficial owner | V0 제외 | 13D/G는 제출 이력 조회는 가능하지만 보유량·보유율을 안정적으로 주는 단일 구조화 API가 아니다. |

미국 5%+ beneficial owner는 별도 research 작업으로만 남긴다. V1 후보가 되려면 샘플 issuer별 13D/G 문서에서 보유량, 보유율, filer, 기준일을 deterministic parser로 안정 추출할 수 있다는 evidence가 먼저 필요하다.

## 데이터 흐름

V0 목표 흐름:

```text
watchlist issuers
→ source ingest jobs
  → insider-trades:ingest-sec-ownership-forms
  → insider-trades:ingest-opendart-elestock
  → insider-trades:ingest-opendart-majorstock
→ source storage
  → source_filings 또는 source-specific normalized tables
→ owner holding normalization
  → holder identity
  → last reported holding snapshot
  → holding/transaction events
→ UI read model
  → issuer별 핵심 보유자 목록
  → 마지막 공시 기준 보유량, 보유율, 최근 변동, source filing link
```

화면 요청은 외부 API를 호출하지 않는다. 화면은 scheduler가 저장한 마지막 정상 공시 데이터를 읽고, source별 freshness와 기준 공시를 표시한다.

## DB 설계 원칙

먼저 source 원문과 normalized read model을 분리한다.

- 원문 filing 저장: 현재 `source_filings`를 재사용할 수 있다.
- Form 3/4/5 transaction 저장: 현재 `insider_transactions`를 재사용할 수 있다.
- OpenDART majorstock은 거래 row가 아니라 보유 상태 보고이므로, `insider_transactions`에 억지로 넣지 않는다.
- 대량보유 source는 별도 normalized table 후보를 둔다.

테이블 후보:

```text
major_holder_filings
major_holder_positions
major_holder_events
tracked_holders
tracked_holder_snapshots
tracked_holder_events
```

명명은 구현 source가 아니라 제품 책임을 우선한다. `major_holder_*`는 구조화된 5%+ 대량보유 source, `tracked_holder_*`는 UI read model 후보로 검토한다.

기존 `insider_transactions`는 Form 3/4/5와 OpenDART elestock 같은 transaction/ownership-change 성격의 row에만 유지한다.

## Identity 원칙

V0 identity는 source별 안정성을 반영한다.

| Source | identity key | confidence |
|---|---|---|
| US Form 3/4/5 | issuer CIK + reporting owner CIK | high |
| KR majorstock | corp code + normalized `repror` | high for issuer-scoped major holder, person uniqueness는 보장하지 않음 |
| KR elestock | corp code + normalized `repror` | medium, 임원/주요주주 보조 source |

국내는 생년월일이나 개인 고유번호를 source가 제공하지 않으므로, 동일 회사 안의 보고자명 기준 추적이라고 표시한다. role, 직위, 관계는 identity key가 아니라 표시와 랭킹 보조 신호로만 사용한다.

## 후보 선정

V0 화면의 핵심 보유자 목록은 source별 후보를 합친 뒤 issuer별 상위 3~5개를 표시한다.

우선순위:

1. 5% 이상 대량보유 source
   - KR `majorstock.stkrt >= 5`
   - US는 V0에서 5% 이상 beneficial owner 자동 후보를 만들지 않는다.
2. 내부자/임원 source
   - US Form 3/4/5 reporting owner가 CEO/CFO/director/officer/10% owner인 경우
   - KR elestock에서 등기임원, 대표이사, 주요주주 표시가 있고 보유량이 있는 경우
3. 최근 변동 source
   - 최근 보고에서 보유량 또는 보유율 변화가 큰 경우

동일 holder가 여러 source에 나타나면 source evidence를 병합한다.

```text
KR majorstock 이재용 / elestock 이재용
→ 같은 issuer + normalized name이면 한 tracked holder로 병합 후보
→ majorstock을 primary holding basis로 우선
→ elestock은 recent change/evidence 보조
```

## Job 설계

각 source job은 실패 지점과 rate limit이 다르므로 분리한다.

```text
insider-trades:ingest-sec-ownership-forms
insider-trades:ingest-opendart-elestock
insider-trades:ingest-opendart-majorstock
insider-trades:refresh-tracked-holders
```

원칙:

- ingest job은 외부 source를 호출하고 원천/normalized source table에 idempotent upsert한다.
- refresh job은 외부 source를 호출하지 않는다.
- refresh job은 source tables를 읽어 read model만 갱신한다.
- scheduler status는 source별 job을 따로 보여준다.
- 하나의 source가 실패해도 다른 source와 기존 read model은 유지한다.

## UI 계약

`/insider-trades`에는 선택 issuer의 핵심 보유자 영역을 추가할 수 있다. 단, UI가 표시해야 하는 기준은 source별로 명확해야 한다.

표시 필드:

- holder name
- holder type: 개인, 법인/기관, 미상
- holder group: `지분 핵심 보유자`, `경영진/내부자`
- primary source badge: `Form 4`, `대량보유`, `임원소유`
- last reported holding shares
- last reported holding rate
- latest change shares/rate
- latest filing date
- source filing link
- confidence/source basis

UI 섹션:

- `지분 핵심 보유자`: KR V0에서는 OpenDART `majorstock` 기반으로 표시한다. US V0에서는 표시하지 않는다.
- `경영진/내부자`: US Form 3/4/5와 KR `elestock` 기반으로 표시한다.

표현 금지:

- `실시간 보유`
- `오너 확정`
- `현재 보유량`
- `매수/매도 신호`
- 국내 보고자명을 source 이상의 개인 고유 식별로 단정하는 표현
- 미국 13D/G에서 자동 추출한 것처럼 보이는 보유량·보유율

## 구현 순서

1. 공식 source contract를 문서화한다.
   - OpenDART `majorstock`, `elestock`
   - SEC company submissions, Form 3/4/5
2. source별 provider/parser를 추가한다.
   - OpenDART majorstock provider
   - SEC Form 3/4/5 ownership XML path 정리
3. DB schema를 정한다.
   - 대량보유 source를 `insider_transactions`에 넣지 않을지 확정
   - source-specific normalized table과 tracked read model migration 작성
4. source ingest job을 추가한다.
   - job kind, scheduler profile, CLI, status catalog
5. tracked holder builder를 작성한다.
   - source evidence 병합
   - identity confidence
   - last reported holding snapshot
6. web read path와 UI를 붙인다.
   - 저장된 read model만 조회
   - source badge와 기준 공시 표시
7. 문서와 결정 기록을 갱신한다.

## Acceptance

- [ ] OpenDART `majorstock.json` provider가 워치리스트 corp code별 대량보유 상황보고를 수집한다.
- [ ] OpenDART `majorstock` row의 `repror`, `stkqy`, `stkrt`, `stkrt_irds`, `report_resn`이 normalized source row에 저장된다.
- [ ] SEC Form 3/4/5 source는 insider/officer/director/10% owner 보조 source로 유지된다.
- [ ] KR `elestock` source는 임원ㆍ주요주주 보조 source로 유지되며 5% 대량보유 source를 대체하지 않는다.
- [ ] source ingest job은 `sec ownership`, `opendart elestock`, `opendart majorstock`으로 분리된다.
- [ ] refresh job은 외부 API를 호출하지 않고 저장된 source tables만 읽는다.
- [ ] UI는 `지분 핵심 보유자`와 `경영진/내부자`를 구분하고, `Form 4`, `대량보유`, `임원소유` source basis를 표시한다.
- [ ] UI는 보유량·보유율을 `마지막 공시 기준`으로 표시하고, `현재 보유량`처럼 표현하지 않는다.
- [ ] US 13D/G는 V0에서 자동 파싱하거나 보유량·보유율 read model에 넣지 않는다.
- [ ] 핵심 보유자 후보는 source별 evidence를 병합하되, 국내 개인 고유 ID가 있는 것처럼 표시하지 않는다.
- [ ] OpenDART/SEC source 실패 시 기존 read model을 무조건 빈 값으로 덮지 않는다.
- [ ] 실제 dev DB smoke에서 워치리스트 issuer의 source row count와 tracked holder count를 출력한다.

## 검증 계획

- `node scripts/harness/check-docs.mjs`
- OpenDART majorstock parser/provider unit test
- SEC Form 3/4/5 ownership XML parser/read path regression test
- source repository PostgreSQL integration test
- source ingest job success/partial/failure test
- refresh tracked holder builder unit test
- scheduler registry/status test
- web route/component test
- 변경 범위 package `typecheck`
- `pnpm lint`
- dev DB smoke ingest

## 남은 결정 질문

- 대량보유 source 저장을 기존 `source_filings` + 새 `major_holder_positions`로 할지, 완전히 별도 filing table로 분리할지 결정해야 한다.
- `tracked_holder_*` read model을 첫 migration에 포함할지, source ingest가 검증된 뒤 두 번째 migration으로 둘지 결정해야 한다.
- 미국 13D/G와 13F 기관 보유는 V0에서 제외한다. 13D/G는 구조화 파싱 evidence가 부족하고, 13F는 분기 기관 포트폴리오 source로 제품 의미가 다르다.

## 남은 위험

- 미국 5%+ beneficial owner는 V0에서 자동 제공하지 못한다.
- 국내 majorstock의 대표보고자는 특수관계인 집합을 대표할 수 있어 개인 보유와 다를 수 있다.
- 같은 이름의 국내 보고자 병합은 issuer scope 밖으로 확장하면 위험하다.
- source별 기준일과 보고 의무가 달라 단일 `현재 보유량`처럼 보이면 오해가 생길 수 있다.
- provider rate limit과 API 장애를 scheduler 상태로 충분히 노출하지 않으면 화면의 빈 상태가 데이터 부재처럼 보일 수 있다.
