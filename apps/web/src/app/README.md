# `apps/web/src/app`

Next.js App Router의 route, root layout, app-level shell 조립부만 둔다.

## 구조 기준

- `layout.tsx`, `page.tsx`, route segment의 `page.tsx`는 App Router entry다.
- `_components/`는 root layout이나 app 전체 chrome에 붙는 app-local component를 둔다.
- route 전용 UI와 데이터 조립은 해당 route segment 내부에 colocate한다.
- 여러 route에서 재사용할 순수 유틸은 `src/lib`로 올린다.
- component, route, view-model 테스트는 대상 파일 옆에 colocate한다.
- `apps/web/test`에는 package foundation처럼 여러 영역을 감시하는 guard test만 둔다.

## 주요 파일

- `layout.tsx`: root layout과 site shell 적용
- `page.tsx`: 홈 route redirect
- `_components/site-shell.tsx`: 사이트 header, footer, 광고 영역 등 app-level shell
- `_components/site-navigation.tsx`: 사이트 navigation
- `insider-trades/page.tsx`: 내부자·주요주주 전광판 route entry
- `insider-trades/README.md`: `/insider-trades` route 계약과 구현 범위

## Market Strip

상단 shell의 시장 스트립은 상세 분석이 아니라 첫 화면의 짧은 시장 체온계다. V0 표시 항목은 `USD/KRW`, `JPY/KRW`, `WTI`, `NASDAQ`, `Gold`, `BTC/USD`이며, 항목별 값과 변화율만 보여준다.

- shell 렌더링은 `getCachedMarketStripSnapshot`을 사용해 TTL cache를 먼저 조회한다.
- shell 렌더링 경로는 cache read-only다. cache miss에서 Yahoo나 Coinbase를 직접 호출하지 않는다.
- 기본 source는 Yahoo Finance chart 계열의 yfinance-compatible symbol이다: `KRW=X`, `JPYKRW=X`, `CL=F`, `^IXIC`, `GC=F`. `BTC/USD` warm job은 Coinbase public ticker를 우선 사용한다.
- 기본 TTL은 5분이고 stale TTL은 30분이다. fresh cache가 만료되고 stale cache가 남아 있으면 마지막 정상 값을 `delayed` 상태로 표시한다.
- 운영 cache는 `MarketStripCacheStore` Redis/Valkey adapter를 사용한다. 로컬 fallback은 새 infra 없이 동작하는 프로세스 TTL cache다.
- 개발 환경에서 `MARKET_STRIP_CACHE_URL`이 없으면 Docker Compose의 기본 Valkey 주소 `redis://localhost:56379`를 먼저 사용한다.
- source 갱신은 Local Production Compose의 통합 `scheduler`가 등록한 `market-strip:warm` job이 수행하며, 필요하면 `pnpm --filter @peak-detective/jobs market-strip:warm` command로 수동 실행한다.
- PostgreSQL은 latest hot cache보다 관측 이력·감사·backfill 저장소로 사용한다.
- `실시간`이라고 표현하지 않고 source 기준 시각, cache 정책, 실패 상태를 item별로 유지한다.
- 테스트 환경에서는 외부 네트워크를 호출하지 않고 fallback strip을 렌더한다.
- source 접근은 `MarketStripProvider` 경계 뒤에 둔다. Yahoo provider는 무료 비공식 current-ish source이며, 유료 vendor는 같은 item contract로 교체한다.
- item 정의는 provider id, source key, formatter, optional derive function으로 구성한다. UI는 provider 이름이나 원본 응답 형식을 알지 않는다.

## Advertising

app-level 광고 영역은 `_components/site-ad-placement.tsx`가 소유한다. `GOOGLE_ADSENSE_CLIENT`와 `GOOGLE_ADSENSE_SHELL_SLOT`이 모두 설정된 서버 런타임에서만 Google AdSense loader와 shell top placement의 `<ins class="adsbygoogle">` 슬롯을 렌더한다.

- `GOOGLE_ADSENSE_CLIENT`: AdSense가 제공하는 publisher client id. 예: `ca-pub-0000000000000000`
- `GOOGLE_ADSENSE_SHELL_SLOT`: shell 상단 광고 단위의 slot id
- 두 값 중 하나라도 없으면 외부 광고 script를 렌더하지 않고 개발 placeholder를 유지한다.
- `apps/web/public/ads.txt`는 AdSense publisher id `pub-6548236332173042`를 Google direct seller로 선언한다.
- 현재 shell 상단 광고 단위는 AdSense의 `Shell Top Banner`이며 slot id는 `1786926204`다.
