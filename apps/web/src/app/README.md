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
