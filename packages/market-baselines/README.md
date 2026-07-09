# @peak-detective/market-baselines

`market-baselines`는 홈의 주요 시장 기준선을 수집·정규화·조회하기 위한 경계 패키지다.

현재 포함된 구현 단위는 **provider contract**, **market strip snapshot/read service**, **cache serialization contract**다.

- 대상: 홈의 주요 시장 기준선 6개
- 입력: Twelve Data 같은 시장 데이터 provider 응답 또는 provider 호출 실패
- 출력: Job, cache writer, web read service가 사용할 수 있는 provider 독립 DTO와 실패 상태
- 경계: `core`, `db`, `web`은 provider 응답 shape나 provider symbol에 의존하지 않는다.
- web read path: `MarketStripCacheReader`를 통해 저장된 snapshot만 읽고, cache miss·실패를 item-level missing snapshot으로 변환한다.

새 provider를 추가할 때는 이 패키지 안에 provider별 mapping과 normalizer를 추가하되, 외부로 내보내는 DTO와 실패 reason은 provider 독립 계약을 유지한다. 이후 30일 sparkline이나 90일·1년 history가 필요해지면 같은 기준선 경계 안에서 조회 모델을 확장한다.
