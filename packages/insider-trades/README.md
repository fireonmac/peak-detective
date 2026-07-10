# @peak-detective/insider-trades

`insider-trades`는 내부자·주요주주 거래 source를 provider 독립 board/read model과 저장 DTO로 정규화하는 도메인 패키지다.

## 책임

- SEC Form 4 ownership XML을 파싱하고 내부자 거래 row로 정규화한다.
- OpenDART `elestock.json` 임원·주요주주 소유보고를 보유 증감 row로 정규화한다.
- 화면 read model과 job 저장 입력이 같은 source 해석을 공유하게 한다.
- 내부자 거래 전광판의 테마·issuer 목록을 제공해 화면 표시 대상과 scheduler 수집 대상이 같은 정의에서 파생되게 한다.
- SEC와 OpenDART 같은 source 호출은 queue를 직접 만들지 않고 provider 내부의 순차 실행 helper로 delay, timeout, 부분 실패 집계를 적용한다.

## 경계

- 실제 DB upsert, scheduler 실행 기록, CLI env 조립은 `packages/jobs`와 `packages/db`가 맡는다.
- Next.js route는 이 패키지의 저장 read model을 사용할 수 있지만 운영 요청 중 외부 source를 직접 호출하지 않는다.
- OpenDART 소유 증감은 내부자·주요주주의 매수·매도 흐름으로 표시하되, 실제 장내 체결 방식을 단정하지 않는다.
