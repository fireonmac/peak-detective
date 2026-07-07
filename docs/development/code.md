# @code — 코드 배치와 리팩터링 기준

이 문서는 feature, route, component 경계의 이름과 배치, 리팩터링 판단 기준의 정본입니다. branch, commit, PR, merge 규칙은 [@git](git.md), 테스트 기준은 [@testing](testing.md), 리뷰 기준은 [@review](review.md)를 따릅니다.

## 코드 배치와 네이밍

- Feature, route, component 경계의 이름은 제품·도메인 의도를 우선한다. 원천 데이터 형식이나 구현 태그가 아니라 사용자가 이해할 책임을 말해야 한다.
- Source-specific 용어는 adapter, parser, provider contract처럼 원천을 직접 다루는 경계에서만 사용한다. Feature, route, component, package의 공개 이름은 원천 파일명·엔드포인트·스키마명이 아니라 제품이나 도메인이 보존하려는 책임을 말해야 한다.
- 리팩터링은 줄 수, 반복, 추출 가능성 자체가 아니라 다음 변경을 더 정확하고 덜 헷갈리게 만드는지로 판단한다.
- 파일을 나눌 때는 독자가 하나의 책임을 통째로 건너뛸 수 있는지 확인한다. 단순 style constant나 한 화면 안의 우연한 중복은 별도 파일로 빼지 않는다.
- 반복되는 layout 값은 우연한 반복인지 공유 계약인지 먼저 판단한다. 공유 계약이면 naked className 상수보다 작은 layout component가 더 읽기 쉬운지 우선 검토한다.
- 사용하지 않는 후보 UI는 활성 계획이 없으면 보존하지 않는다. `_candidate`처럼 표시만 하고 남기는 방식은 짧은 실험 단계에만 허용한다.
