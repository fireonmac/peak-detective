---
id: phase-0-scope-and-data
phase: 0
status: active
updated: 2026-06-23
---

# Phase 0 — 시장 기준선과 첫 과열 단서 확정

## 목표

사용자 활동 없이도 매일 확인할 가치가 있는 숏 관점 과열 레이더를 시작하기 위해, 작은 시장 기준선 보드의 데이터 계약과 고점탐정의 정체성을 대표하는 첫 과열 단서 하나를 함께 확정합니다.

기준선은 과열 단서와 사건을 해석하는 계기판이며 제품의 목적지가 아닙니다. 홈에서 먼저 보인다는 이유로 Phase 0의 제품 목표를 대체하지 않습니다. Phase 0은 **시장 맥락을 제공하는 기반 계약**과 **숏 관점의 방문 이유를 만드는 시그니처 단서 계약**이 모두 있어야 완료됩니다.

반도체는 첫 관찰 테마 후보이며 제품의 사용자 범위를 뜻하지 않습니다.

## 관련 컨텍스트

- [@product](../../product.md): 목표 사용자, 초기 시장, 데이터·규제 원칙
- [@design](../../design.md): 지표 카드와 데이터 상태 모델
- [@architecture](../../architecture.md): 데이터 모델, 수집 Job과 시간 기준
- [@decisions](../../decisions.md): PostgreSQL, Job 분리, 초기 API 결정

## 허용 변경 범위

- `docs/product.md`
- `docs/design.md`
- `docs/architecture.md`
- `docs/decisions.md`
- `docs/roadmap.md`
- 이 실행 계획

코드와 패키지는 Checkpoint를 통과하기 전 대량으로 생성하지 않습니다.

## 체크리스트

### 기준선 범위

- [x] 초기 기준선 6개와 각 역할 확정
- [x] KOSPI Composite, NASDAQ Composite, Bitcoin/USD, Gold/USD, USD/KRW, JPY/KRW로 상품 정의
- [x] 초기 기준선 보드에서 반도체 지수·VIX·채권금리·원유·상세 종목 시세 제외
- [x] 거래소 지수는 마지막 완료 거래일, 24시간 자산은 provider 일일 경계를 사용하고 `Asia/Seoul`로 표시

### 첫 기준선과 소스

- [x] 첫 기준선으로 KOSPI Composite 선택
- [x] 통합 provider 조건부 1순위로 Twelve Data 선택
- [ ] 상업 이용·재배포·출처 표시 조건을 provider 서면 답변으로 확정
- [x] API key 인증, plan별 credit, KRX EOD와 자산별 갱신 특성 확인
- [ ] 실제 샘플 응답 확보
- [x] 일간 과거 데이터와 backfill 제공 확인

선택 기준:

- 이용 조건이 명확함
- 하루 단위로도 제품 가치가 있음
- 다른 과열 단서의 비교 기준이 됨
- 과거 데이터를 확보할 수 있음
- 사용자에게 설명하기 쉬움
- 이후 과열 단서, 인간지표와 사건 복기에 연결하기 쉬움
- 장애와 지연을 재현할 수 있음

### 첫 시그니처 과열 단서

- [ ] 사용자가 매일 확인할 숏 관점의 질문 한 문장 정의
- [ ] 내부자 매도, 가격 과열 속도, 레버리지·신용, 투자자 수급 후보 비교
- [ ] 첫 단서와 관찰 테마 선택
- [ ] 공식 또는 신뢰 가능한 source와 이용 조건 확인
- [ ] 단서가 강해지는 조건과 불리한 반대 증거 정의
- [ ] 과거 사건·인간지표·향후 숏 thesis와 연결 방식 정의

선택 기준:

- 단순 시세가 아니라 과열·FOMO 또는 숏 관점의 근거 변화를 설명함
- 매일 또는 의미 있는 사건 발생 때 다시 볼 이유가 있음
- 과장된 예측 없이 사용자에게 설명할 수 있음
- 과거 데이터로 상대적 이례성을 계산하고 결과를 복기할 수 있음
- 밈과 인간지표를 붙여도 원천 근거를 잃지 않음

### 시장 기준선 데이터 계약

- [ ] 외부 입력 응답 예시
- [x] 저장할 DB row 예시
- [x] Application Service DTO 예시
- [x] UI 카드 예시
- [x] `fresh`, `delayed`, `stale`, `missing`, `failed` 판정 기준

### 시그니처 단서 데이터 계약

- [ ] 외부 입력과 계산 입력 예시
- [ ] 저장할 관측·계산 결과 예시
- [ ] Application Service DTO와 해석 문장 예시
- [ ] UI 단서 카드와 반대 증거 예시
- [ ] 지연·결측·실패·계산 제외 판정 기준

## Acceptance

시장 기준선에 대해 다음 질문에 답할 수 있어야 합니다.

- 무엇을 수집하는가?
- 그 값이 다른 과열 단서를 해석하는 데 어떤 기준을 제공하는가?
- 언제 갱신되는가?
- 어떤 조건으로 사용할 수 있는가?
- 실패하거나 늦으면 사용자에게 무엇을 보여주는가?
- DB에 어떤 형태와 시각 기준으로 저장하는가?

첫 시그니처 단서에 대해서도 다음 질문에 답할 수 있어야 합니다.

- 사용자가 왜 오늘 이 단서를 확인하는가?
- 어떤 원천값과 계산으로 강도를 판단하는가?
- 단서가 강해져도 하락 신호로 단정하지 않는 표현은 무엇인가?
- 단서에 불리한 반대 증거와 예외를 어떻게 함께 보여주는가?
- 과거 사건과 이후 결과를 어떻게 복기할 수 있는가?

## 검증

- [x] 출처의 공식 이용 조건 URL 기록
- [ ] 실제 샘플 응답 확인
- [x] 제품·디자인·아키텍처 문서 간 용어 일치
- [x] `node scripts/harness/check-docs.mjs` 통과

## 진행 로그

### 2026-06-23

- 상태: 계획 생성
- 완료: 문서와 하네스 구조 정리
- 조정: 초기 데이터 제품과 장기 숏 커뮤니티의 관계, 사용자와 반도체 테마의 역할 재정의
- 조정: 주요 시장 기준선을 홈의 첫 계층으로 추가
- 교정: 화면 표시 순서를 제품 우선순위로 오해해 Phase 0을 기준선 작업으로 대체하지 않도록 목표 복원
- 완료: 초기 기준선 6개와 첫 구현 대상으로 KOSPI Composite 확정
- 조사: Twelve Data, EODHD, Marketstack, KRX Open API의 커버리지와 상업 이용 조건 비교
- 다음: Twelve Data 조건·실제 응답 확인과 첫 시그니처 과열 단서 후보 비교를 병행

## 결정 로그

- D-015: 주요 시장 기준선은 홈의 작은 계기판으로 먼저 제공하고 범용 금융 포털 기능으로 확장하지 않음.
- D-016: 초기 기준선은 KOSPI Composite, NASDAQ Composite, Bitcoin/USD, Gold/USD, USD/KRW, JPY/KRW 여섯 개로 제한.

## 시장 기준선 데이터 소스 비교

| 후보 | 여섯 기준선 통합 | 공개 상업 표시 | 판단 |
|---|---|---|---|
| Twelve Data | KOSPI `KS11`, 글로벌 지수, 한국 거래소 EOD, FX·원자재·암호화폐 지원 | Business plan은 외부 표시를 지원하지만 비미국 시장과 재배포는 추가 승인 가능 | 조건부 1순위 |
| EODHD | 글로벌 EOD, 한국 거래소, FX·암호화폐 지원 | 일반 요금제는 개인용이며 상업 이용은 별도 상담 | 대안 |
| Marketstack | 글로벌 주식·지수·원자재 지원 | 유료 plan에 commercial use가 있으나 FX·암호화폐는 별도 제품 필요 | 통합 복잡도로 제외 |
| KRX Open API | KOSPI와 한국 시장에 강함 | 비상업 용도, 제3자 데이터 제공 제한 | 공개 서비스 정본에서 제외 |

공식 확인 자료:

- [Twelve Data 글로벌 지수와 KOSPI](https://twelvedata.com/indices)
- [Twelve Data 거래소별 접근 등급](https://twelvedata.com/exchanges?level=enterprise)
- [Twelve Data 상업·개인 이용 구분](https://support.twelvedata.com/en/articles/5332349-commercial-and-personal-usage)
- [Twelve Data 외부 표시 요금제](https://twelvedata.com/pricing-business)
- [EODHD 요금과 상업 이용 안내](https://eodhd.com/pricing)
- [Marketstack 요금과 commercial use](https://marketstack.com/pricing/)
- [KRX Open API 이용약관](https://openapi.krx.co.kr/contents/OPP/INFO/OPPINFO005.jsp)

### Twelve Data 확정 전 질문

1. Venture plan에서 `KS11`, NASDAQ Composite, `BTC/USD`, `XAU/USD`, `USD/KRW`, `JPY/KRW`의 EOD 값을 공개 웹에 표시할 수 있는가?
2. 30일 sparkline과 변화율처럼 원천값을 가공한 결과를 저장·표시할 때 별도 redistribution add-on이 필요한가?
3. 한국·미국 지수에 별도 거래소 승인, 사용자 수 기반 비용 또는 출처 표시가 필요한가?
4. 계약 종료 후 과거 원천값과 파생 결과를 보관할 수 있는가?
5. 각 symbol의 공식 timezone, 일간 bar 마감 경계, 지연 시간과 수정 정책은 무엇인가?

서면 확인 전에는 공개 배포용 source로 최종 채택하지 않는다. 개발은 provider adapter와 fixture로 진행할 수 있지만 실제 응답 확보와 이용 조건 확인 전에는 Phase 0 Acceptance를 완료 처리하지 않는다.

## 시장 기준선 데이터 계약

아래 예시는 provider 응답을 받은 뒤 내부에서 보존할 기반 계약이다. 숫자는 구조 설명용이며 실제 샘플 증거가 아니다. 이 계약만으로 제품 세로 슬라이스가 완료되지는 않는다.

### 외부 입력 경계

Twelve Data `time_series`에서 사용할 필드는 다음과 같다.

```text
meta.symbol
meta.interval
meta.currency
meta.exchange_timezone
meta.exchange
meta.type
values[].datetime
values[].open
values[].high
values[].low
values[].close
values[].volume?      # 지수·환율·원자재는 없을 수 있음
```

응답 전체를 Domain에 전달하지 않고 runtime schema로 검증한 뒤 provider adapter에서 공통 `DailyMarketBarInput`으로 변환한다. 실제 `KS11` JSON은 API key 확보 후 이 절에 추가한다.

### DB row 예시

```yaml
instrument_id: kospi-composite
source: twelve-data
source_symbol: KS11
interval: 1d
period_start: 2026-06-22T00:00:00Z
period_end: 2026-06-22T06:30:00Z
open: "3110.42"
high: "3142.18"
low: "3098.77"
close: "3136.55"
volume: null
source_timezone: Asia/Seoul
observed_at: 2026-06-22T06:30:00Z
stored_at: 2026-06-22T07:05:12Z
status: fresh
```

`instrument_id + source + interval + period_start`를 중복 방지 기준으로 사용한다. 금융 숫자는 부동소수점이 아니라 decimal로 저장하며 provider 원문 시각과 저장 시각을 분리한다.

### Application Service DTO 예시

```yaml
id: kospi-composite
label: KOSPI
value: "3136.55"
unit: points
change: "26.13"
changePercent: "0.84"
directionHint: 상승
sparkline:
  - at: 2026-05-12
    value: "2988.21"
marketState: closed
freshness: fresh
observedAt: 2026-06-22T15:30:00+09:00
sourceLabel: Twelve Data
```

UI는 decimal 문자열을 locale에 맞게 표시하고 계산은 Application 계층에서 완료한다. provider symbol과 원본 응답은 UI 계약에 노출하지 않는다.

### UI 카드 예시

```text
KOSPI                 +0.84%
3,136.55              ╭─╮╭──
30일 +5.0%            ╯ ╰╯
6월 22일 장 마감 · 정상
```

기본 카드는 상세 해설 없이 빠르게 읽히게 하고, 선택했을 때 90일·1년 흐름과 출처·기준 시각을 보여준다.

### 상태 판정

`marketState`와 `freshness`를 분리한다. 휴장·장 마감은 데이터 오류나 오래됨을 뜻하지 않는다.

| 상태 | 판정과 표시 |
|---|---|
| `fresh` | 최신 완료 거래일 또는 최신 24시간 일간 bar가 source 예상 제공 시각 안에 존재 |
| `delayed` | 새 bar의 예상 제공 시각이 지났지만 1개 예상 기간 이내이며 마지막 정상 값과 예상 갱신 시각 표시 |
| `stale` | 2개 이상 예상 기간이 누락되어 마지막 정상 값을 오래된 값으로 강조 |
| `missing` | 선택 기간에 표시 가능한 정상 bar가 없으며 값 대신 누락 이유 표시 |
| `failed` | 최근 수집이 HTTP·인증·rate limit·schema 검증 오류로 실패했으며 마지막 정상 값 보존 여부를 함께 표시 |

source별 제공 지연과 grace period는 설정값으로 두고 거래일 수로 계산한다. 주말·공휴일을 누락 기간으로 세지 않으며 24시간 자산은 provider가 정의한 일일 경계를 따른다.

## 결과

진행 중.
