---
id: adsense-placement
phase: 5
status: completed
created: 2026-07-09
updated: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — AdSense Placement

## 작업 계약

- 작업 ID: `adsense-placement`
- 현재 Phase: Phase 5
- 통합 상태: `adsense-placement` 브랜치에서 착수
- 목표: 기존 app-level 광고 placeholder가 Google AdSense 설정이 있을 때 실제 광고 슬롯으로 동작하고, 설정이 없을 때는 개발 placeholder로 안전하게 남도록 한다.
- 관련 컨텍스트: [앱 route 기준](../../../apps/web/src/app/README.md), [디자인 기준](../../development/design.md), [작업 수행 규약](../../agent/playbook.md)
- 허용 변경 범위: `apps/web/src/app` shell/layout 광고 경계, 광고 설정 helper, `.env.example`, `docker-compose.yml` env pass-through, 실행 계획, 필요한 foundation guard
- 변경 금지 범위: 광고 계정 secret 커밋, 사용자 추적·동의 관리 도입, 광고 위치 추가, 페이지 정보구조 변경, 외부 데이터 수집 범위 변경
- 완료 조건: AdSense client/slot env가 있으면 shell 광고 영역에 `<ins class="adsbygoogle">` 슬롯과 AdSense loader가 렌더되고, env가 없으면 기존 placeholder 성격을 유지한다.
- 실행할 검증: `node scripts/harness/check-docs.mjs`, `docker compose config`, `pnpm --filter web lint`, `pnpm --filter web typecheck`, `pnpm --filter web test`, `pnpm --filter web build`
- 결정 변경: 없음. app-level shell 광고 영역의 기존 책임 안에서 구현한다.

## 배경

`apps/web/src/app/_components/site-shell.tsx`에는 728 x 90 광고 placeholder가 이미 있다. 아직 Google AdSense loader, publisher client id, ad slot id와 연결되지 않아 운영 설정을 넣어도 실제 광고 슬롯이 렌더되지 않았다.

## 목표

- 운영자는 환경변수로 AdSense publisher client id와 shell 광고 slot id를 주입한다.
- 앱은 설정이 완전할 때만 AdSense script와 slot markup을 렌더한다.
- 로컬 개발과 테스트에서도 실제 AdSense 렌더링 경로를 확인할 수 있게 slot markup을 유지한다. Google이 광고를 채우지 않는 `unfilled` 상태에서는 바닥 안내 문구가 보이고, 광고 creative가 채워지면 해당 영역을 덮는다.

## 범위

- app shell에 AdSense loader를 조건부 삽입한다.
- shell 광고 placeholder를 조건부 AdSense placement로 교체한다.
- 환경변수 예시와 필요한 운영 입력값을 문서화한다.

## 변경 금지 범위

- 광고 계정 secret 하드코딩
- 여러 광고 위치 추가
- consent management, CMP, analytics 도입
- `ads.txt` 확정 생성. publisher id를 받은 뒤 별도 값으로 추가한다.

## Acceptance

- [x] `GOOGLE_ADSENSE_CLIENT`와 `GOOGLE_ADSENSE_SHELL_SLOT`이 모두 있을 때 AdSense script URL과 slot markup이 렌더됨
- [x] env가 없거나 불완전하면 외부 AdSense script를 렌더하지 않고 placeholder를 유지함
- [x] AdSense slot이 `unfilled`일 때 바닥 안내 문구를 보여주고, 광고 creative가 채워지면 같은 영역을 덮도록 구성함
- [x] `.env.example`이 필요한 값을 설명함
- [x] 코드 변경 검증과 문서 검증이 통과함
- [x] 필요한 사용자 제공 정보가 작업 보고에 명확히 남음

## 진행 로그

### 2026-07-09 — active 계획 생성

- 상태: 완료
- 기록: 기존 shell placeholder를 AdSense env 기반 placement로 연결하는 Medium 작업으로 분류했다.

### 2026-07-09 — 구현과 검증

- 상태: 완료
- 변경:
  - `apps/web/src/app/_lib/advertising.ts`에서 서버 env 기반 AdSense shell placement 설정과 loader URL을 만든다.
  - `apps/web/src/app/_components/site-ad-placement.tsx`에서 env가 없으면 기존 placeholder를 유지하고, env가 있으면 `<ins class="adsbygoogle">` 슬롯을 렌더한 뒤 client effect로 광고 요청을 한 번 초기화한다.
  - 실제 광고가 채워지지 않는 로컬 `unfilled` 상태에서도 영역을 확인할 수 있도록 AdSense slot 아래에 안내 텍스트 레이어를 깔고, 활성 광고 상태의 컨테이너 padding과 중첩 border를 제거했다.
  - `apps/web/src/app/_components/site-shell.tsx`가 설정이 있을 때만 `next/script`의 `afterInteractive` AdSense loader를 렌더한다.
  - `.env.example`과 `docker-compose.yml`에 `GOOGLE_ADSENSE_CLIENT`, `GOOGLE_ADSENSE_SHELL_SLOT`을 추가했다.
  - `apps/web/src/app/README.md`에 app-level 광고 설정과 `ads.txt` 경계를 기록했다.
  - `apps/web/public/ads.txt`에 AdSense publisher id를 Google direct seller로 선언했다.
  - AdSense에서 수평형 반응형 디스플레이 광고 단위 `Shell Top Banner`를 생성하고 slot id `1786926204`를 확인했다.
  - `.env.example`에 `GOOGLE_ADSENSE_CLIENT=ca-pub-6548236332173042`, `GOOGLE_ADSENSE_SHELL_SLOT=1786926204`를 반영했다.
  - `apps/web/src/app/_lib/advertising.test.ts`로 설정 누락과 정상 설정을 고정했다.
- 검증:
  - `docker compose config` 통과
  - `node scripts/harness/check-docs.mjs` 통과
  - `pnpm --filter web lint` 통과
  - `pnpm --filter web typecheck` 통과
  - `pnpm --filter web test` 통과: 5 files, 21 tests
  - `pnpm --filter web build` 통과. sandbox에서는 Turbopack 포트 바인딩 제한으로 실패했으나, 승인 후 동일 명령이 통과했다.

## Pre-commit Review

- 목표 달성: shell 광고 placeholder가 env 기반 AdSense loader와 slot markup으로 연결됐고, 설정이 없으면 기존 placeholder가 유지된다.
- 경계·유연성: AdSense publisher/slot 값은 서버 env로 받으며, Docker Compose 운영에도 env pass-through를 추가했다. 공개 식별자는 `.env.example`과 `ads.txt`에 기록했고, secret은 커밋하지 않았다.
- 선언성·가독성: 서버 설정 helper와 client placement를 분리해 root shell의 책임을 작게 유지했다.
- 테스트·검증: env helper unit test, lint, typecheck, web test, build, 문서 검사, compose config를 통과했다.
- 운영 위험·문서 정합성: 실제 광고 노출은 AdSense 사이트 승인, publisher client id, shell slot id, `ads.txt` 값이 준비되어야 확인 가능하다.

## 필요한 사용자 제공 정보

- AdSense publisher client id: `ca-pub-...`
- shell 상단 광고 단위 slot id
- AdSense가 제공하는 `ads.txt` 라인
- 광고를 붙일 실제 공개 도메인과 AdSense 사이트 승인 상태

## 결과

AdSense Placement 작업은 앱의 기존 광고 placeholder를 설정 기반 실제 광고 슬롯으로 연결했다. 설정이 있으면 로컬·테스트 환경에서도 실제 AdSense script와 slot markup을 렌더하고, Google이 광고를 채우지 않는 동안에는 바닥 안내 문구가 보인다.

## 남은 위험

- 실제 광고 fill과 정책 승인은 로컬 검증 대상이 아니다. AdSense 사이트 승인과 공개 도메인 배포가 완료된 뒤 확인해야 한다.
- 운영 서버의 실제 `.env`에도 `GOOGLE_ADSENSE_CLIENT`와 `GOOGLE_ADSENSE_SHELL_SLOT` 값을 채워야 한다.
