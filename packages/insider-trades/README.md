# @peak-detective/insider-trades

`insider-trades`는 내부자·주요주주 거래 source를 provider 독립 board/read model과 저장 DTO로 정규화하는 도메인 패키지다.

## 책임

- SEC Form 4 ownership XML을 파싱하고 내부자 거래 row로 정규화한다.
- OpenDART `elestock.json` 임원·주요주주 소유보고를 보유 증감 row로 정규화한다.
- 화면 board service와 job 저장 입력이 같은 source 해석을 공유하게 한다.

## 경계

- 실제 DB upsert, scheduler 실행 기록, CLI env 조립은 `packages/jobs`와 `packages/db`가 맡는다.
- Next.js route는 이 패키지의 read model을 사용할 수 있지만 외부 source 호출은 scheduler-managed 저장 전환 후 제거한다.
- OpenDART 소유 증감은 내부자·주요주주의 매수·매도 흐름으로 표시하되, 실제 장내 체결 방식을 단정하지 않는다.
