# 고점탐정 기술 선택 고민 기록

> **문서 역할:** 기술 선택의 대안, 판단 근거, 재검토 조건을 시간 순서대로 보존하는 기록입니다. 결정이 바뀌어도 과거 기록을 현재 결론처럼 덮어쓰지 않습니다. 적용할 목표 기술 기준은 [기술 마스터 플랜](peak-detective-technical-master-plan.md), 전체 구조는 [문서 안내](README.md)를 따릅니다.

- 문서 버전: 1.0
- 작성일: 2026-06-23
- 문서 성격: Architecture Decision Journal
- 관련 문서:
  - [기술 마스터 플랜](peak-detective-technical-master-plan.md)
  - [구현 체크리스트](peak-detective-implementation-checklist.md)

---

## 1. 이 문서를 별도로 두는 이유

마스터 기술 문서는 현재의 결론과 구현 기준을 설명한다. 하지만 최종 결론만 보면 다음과 같은 중요한 맥락이 사라진다.

- 어떤 대안 사이에서 고민했는가
- 처음 판단이 왜 바뀌었는가
- 제품 요구와 포트폴리오 요구가 어디서 충돌했는가
- 현재 결정으로 무엇을 얻고 무엇을 포기했는가
- 어떤 조건이 생기면 결정을 뒤집을 것인가

이 문서는 그 사고 과정을 보존한다. 기술을 많이 사용했다는 사실보다 **요구사항과 시점에 맞춰 기술 도입을 늦추거나 선택한 판단**을 보여주는 것이 목적이다.

---

## 2. 의사결정의 출발점

고점탐정에는 두 가지 목표가 동시에 있다.

### 제품 목표

- 장기적으로 실제 사용자가 반복 방문하는 서비스
- 여러 시장심리 지표를 한곳에서 확인하는 보조 도구
- 초기에는 읽기 중심, 이후 인간지표 제보와 커뮤니티로 확장
- 과도한 개발비 없이 빠르게 제품 가설 검증

### 포트폴리오 목표

- 시니어 프론트엔드 역량이 가장 먼저 보일 것
- 백엔드 설계와 운영 역량까지 확장 가능할 것
- 프로덕트 엔지니어로서의 판단이 드러날 것
- 가능하면 React Native 경험도 확보할 것

두 목표는 항상 같은 결론을 만들지 않는다.

예를 들어 React Native를 추가하면 지원 가능한 포지션은 넓어질 수 있다. 하지만 현재 제품에 네이티브 앱이 필요하지 않다면 개발비만 늘고 핵심 웹 경험의 완성도가 떨어질 수 있다.

따라서 모든 결정에 다음 순서를 적용했다.

1. 현재 제품에 필요한가?
2. 지금 도입하지 않으면 나중에 되돌리기 어려운가?
3. 포트폴리오 신호가 실제 공수를 정당화하는가?
4. 도입 조건을 미래의 구체적인 지표로 표현할 수 있는가?

---

## 3. 전체 의사결정이 변화한 과정

### 초기 생각

```text
Web + React Native + API
→ PNPM + Turborepo 모노레포
→ 독립 Hono API
→ 공용 Domain과 Client
```

프론트엔드, RN, 백엔드를 모두 보여주기에는 좋은 구조였다. 하지만 제품 요구보다 포트폴리오 범위를 먼저 확장하는 문제가 있었다.

### 중간 검토

- 고점탐정의 핵심 기능 대부분이 웹으로 가능함
- Web Push도 PWA에서 가능함
- 복잡한 데이터 시각화는 웹이 오히려 유리함
- RN WebView는 RN 역량도, 네이티브 품질도 충분히 보여주지 못함
- RN이 멀어지면 독립 API를 즉시 만들 이유도 약해짐
- 독립 API가 없으면 Turbo의 초기 실익도 줄어듦

### 현재 결론

```text
Next.js 반응형 Web + PWA
→ PostgreSQL + Drizzle
→ RSC / Server Actions
→ 논리적 Application·Repository 경계
→ 사용자 요청과 분리된 Job

성장 신호 발생 시
→ Hono API
→ Turborepo
→ React Native
```

핵심 변화는 기술을 버린 것이 아니라 **도입 순서를 제품 검증 뒤로 옮긴 것**이다.

---

# Decision 01. 모노레포는 지금 필요한가?

## 질문

웹, 미래 RN, API, 공용 도메인을 고려하면 처음부터 모노레포로 가는 것이 좋은가?

## 검토한 선택지

### A. 웹 단일 저장소

장점:

- 가장 단순함
- 초기 설정이 적음
- 패키지 경계를 고민하지 않아도 됨

단점:

- DB, Job, Domain 코드가 웹 앱 내부에 섞일 가능성
- RN과 API를 추가할 때 구조 이동 필요
- 공용 타입의 소유권이 불분명해짐

### B. PNPM Workspaces 모노레포

장점:

- `web`, `core`, `db`, `jobs`의 책임을 구분 가능
- 나중에 `api`, `mobile`을 자연스럽게 추가
- 하나의 PR에서 스키마와 소비 코드 변경 가능
- 공용 설정과 타입 관리가 쉬움

단점:

- 패키지를 지나치게 쪼갤 위험
- 단일 앱 단계에서 일부 설정 비용 발생
- 내부 의존성 방향을 관리해야 함

## 결정

**PNPM Workspaces 기반 모노레포를 처음부터 사용한다.**

## 판단 이유

현재도 실행 가능한 웹 외에 `db`, `jobs`, 프레임워크 독립 도메인이라는 실제 경계가 존재한다. 미래 RN을 상상해서 모노레포를 만드는 것이 아니라, 이미 다른 생명주기를 가진 코드가 있기 때문이다.

## 포기한 것

- 가장 단순한 단일 앱 구조
- 파일 이동 없이 빠르게 시작하는 편의

## 과설계 방지선

- 사용처가 하나뿐인 작은 유틸을 공용 패키지로 만들지 않는다.
- 웹과 RN UI를 하나의 패키지로 통합하지 않는다.
- 초기 패키지는 `core`, `db`, `jobs` 정도로 제한한다.

## 재검토 조건

없음. 저장소를 다시 분리할 정도의 조직·배포 요구가 생기기 전까지 유지한다.

## 면접에서 설명할 포인트

> RN을 미리 만들기 위해서가 아니라 데이터 수집, 도메인 계산, 웹 렌더링의 생명주기가 달라 모노레포를 선택했습니다. 공유율보다 의존성 방향을 명확히 하는 것을 우선했습니다.

---

# Decision 02. PNPM 단독인가, Turborepo도 즉시 도입할 것인가?

## 최초 생각

웹·모바일·API가 모두 있다면 PNPM과 Turborepo를 처음부터 사용하는 편이 합리적으로 보였다.

## 고민

PNPM과 Turborepo는 대체 관계가 아니다.

- PNPM: 패키지·의존성·Workspace 관리
- Turborepo: task graph, 병렬 실행, 캐싱, 영향 범위 관리

문제는 현재 독립 실행 앱이 사실상 Next.js 하나라는 점이다. 빌드 캐시도 아직 병목이 아니며, `pnpm -r`만으로 충분한 단계다.

## 선택지

### A. PNPM + Turbo 즉시 도입

장점:

- 이후 앱 추가 시 구조 변경이 없음
- task 이름이 초기에 통일됨
- 포트폴리오에서 모노레포 도구 경험을 보여줄 수 있음

단점:

- 아직 존재하지 않는 병목을 해결함
- 잘못된 `inputs`, `outputs`, 환경변수 설정으로 캐시 오류 가능
- Turbo 설정 자체가 목적이 될 위험

### B. PNPM Workspaces만 시작

장점:

- 현재 필요한 수준의 단순성
- 실제 task graph가 생긴 뒤 정확히 설정 가능
- Turbo는 기존 Workspace에 점진적으로 추가 가능

단점:

- 나중에 루트 scripts와 CI를 일부 수정해야 함
- 초기에는 캐시와 영향 범위 최적화가 없음

## 결정

**PNPM Workspaces는 즉시 사용하고 Turborepo는 보류한다.**

## Turbo 도입 트리거

- `apps/api` 또는 `apps/mobile`이 실제로 추가됨
- CI에서 중복 빌드 시간이 측정됨
- 패키지별 선행 작업 순서가 복잡해짐
- 변경된 앱만 테스트·배포해야 함

## 포기한 것

- 초반부터 보여줄 수 있는 Turbo 경험
- 로컬 task cache

## 면접에서 설명할 포인트

> Turborepo를 몰라서 빼는 것이 아니라 task graph와 캐시의 실익이 생기는 시점을 도입 조건으로 잡았습니다. 독립 앱이 추가되면 dev, build, lint, typecheck, test부터 최소 설정으로 도입할 계획입니다.

---

# Decision 03. Web은 Next.js인가, 다른 React 구성이 나은가?

## 후보

- Next.js App Router
- React Router Framework Mode
- Vite SPA
- React Native Web 기반 통합

## 제품 요구

- 공개 홈과 종목 페이지
- 검색 가능한 방법론과 사건일지
- 공유 미리보기와 독립 URL
- 인터랙티브 차트
- 모바일 반응형
- PWA
- 장기적으로 개인화 화면

## 고민

고점탐정은 대시보드이므로 Vite SPA도 충분히 구현 가능하다. 그러나 서비스의 유입은 공유 카드, 사건 상세, 방법론 같은 공개 페이지에서 발생한다. 검색과 공유 초기 HTML이 중요하다.

React Router Framework Mode도 SSR과 사전 렌더링이 가능하지만, 포트폴리오와 채용 시장에서 Next.js가 전달하는 신호가 더 직접적이다.

React Native Web은 코드 공유율을 높일 수 있지만 복잡한 웹 차트, SEO, DOM 접근성에서 타협할 가능성이 크다.

## 결정

**Next.js App Router를 사용한다.**

## 중요한 제한

Next.js를 선택했다고 모든 기능을 Server Component로 만들지는 않는다.

- RSC: 초기 데이터, 문서, 공유 페이지
- Client Component: 차트, 필터, 브라우저 API
- Server Action: 웹의 mutation
- Route Handler: 실제 HTTP endpoint가 필요한 경우

## 포기한 것

- Vite SPA의 단순한 클라이언트 모델
- React Router의 프레임워크 중립성
- React Native Web의 높은 표면적 코드 공유

## 재검토 조건

초기 구현 후 Next 런타임과 캐시 모델이 제품 복잡도를 유의미하게 높이고, SSR·공유 이점이 실제로 사용되지 않을 경우에만 재검토한다.

## 면접에서 설명할 포인트

> Next.js를 채용 키워드로 선택한 것이 아니라 공개 데이터 페이지와 인터랙티브 대시보드를 한 제품 안에서 다루기 위해 선택했습니다. 페이지별 렌더링 전략과 Server/Client 경계를 명시했습니다.

---

# Decision 04. React Native를 처음부터 해야 하는가?

## 최초 동기

React Native 경험이 있으면 지원 가능한 포지션이 넓어진다는 포트폴리오상의 이점이 있었다.

## 제품 관점의 질문

고점탐정에 RN이 실제로 필요한가?

현재 핵심 행동:

- 시장 지표 확인
- 차트 탐색
- 사건일지 열람
- 공유
- 관심 종목과 알림

대부분 웹에서 구현 가능하다. 카메라, 위치, 블루투스, 복잡한 백그라운드 작업은 핵심이 아니다.

## 선택지

### A. Web과 RN 동시 개발

장점:

- 포트폴리오 범위 확대
- 네이티브 내비게이션·푸시·오프라인 경험
- 앱스토어 유통

단점:

- 제품 검증 전 개발량 증가
- 웹 핵심 시각화 완성도 저하 가능
- 두 플랫폼의 QA·배포·운영 비용

### B. Web/PWA 우선, RN 나중

장점:

- 제품 핵심 가설에 집중
- 모바일 웹에서도 실제 사용성 검증
- RN이 해결할 문제가 무엇인지 데이터로 판단

단점:

- 초기 포트폴리오에 RN 경험이 없음
- 나중에 두 번째 클라이언트를 구현해야 함

## 결정

**반응형 Web + PWA로 먼저 출시하고 RN은 성장 후 검토한다.**

## RN 도입 트리거

- 모바일 사용 비중이 매우 높음
- iOS PWA 설치 과정이 알림 전환의 핵심 병목
- 앱스토어 검색 유입 가치가 확인됨
- 위젯, Live Activity, 네이티브 Push 요구
- 네이티브 내비게이션과 오프라인 경험이 리텐션에 중요

## RN 도입 시 역할

웹 전체 복제가 아니라 모바일 컴패니언으로 제한한다.

- 오늘의 수사 현황
- 관심 종목
- 사건 상세
- Push와 딥링크
- 오프라인 스냅샷

## 면접에서 설명할 포인트

> RN을 추가하면 이력서 키워드는 늘지만 제품의 현재 핵심은 웹 데이터 탐색이었습니다. 먼저 PWA로 모바일 수요를 측정하고 네이티브 앱이 해결할 병목이 생길 때 두 번째 클라이언트로 추가하도록 결정했습니다.

---

# Decision 05. WebView로 한 코드베이스를 유지할 것인가?

## 검토 배경

반응형 Next.js 사이트를 RN WebView로 감싸면 웹 코드 하나로 앱스토어까지 갈 수 있어 보였다.

## 장점

- 빠른 앱 패키징
- 웹 UI 대부분 재사용
- 앱스토어 등록 가능
- 일부 네이티브 API 연결 가능

## 문제

- RN 실력을 충분히 보여주지 못함
- 웹 UI가 자동으로 네이티브 UI가 되지 않음
- 인증, 딥링크, 뒤로 가기, 키보드, 스크롤, 브리지 복잡도
- 웹과 네이티브 내비게이션의 중복
- 장애 시 빈 WebView가 될 가능성

## 대안: Capacitor

목적이 “웹을 앱 컨테이너로 배포하고 소수의 네이티브 API를 사용”하는 것이라면 RN WebView보다 Capacitor가 목적에 맞다.

## 결정

**RN WebView 방식은 제외한다.**

- 제품이 PWA로 충분하면 웹만 유지
- 앱스토어 포장만 필요하면 Capacitor 재검토
- 네이티브 경험이 필요하면 실제 RN 앱 개발

## 면접에서 설명할 포인트

> 코드 재사용률보다 플랫폼 경험의 진정성을 우선했습니다. WebView는 RN 포트폴리오와 네이티브 UX 모두 애매해질 수 있어 목적에 따라 PWA, Capacitor, RN을 분리했습니다.

---

# Decision 06. PWA 알림으로 충분한가?

## 질문

알림 기능 때문에 네이티브 앱이 필요한가?

## 확인한 사실

Web Push는 PWA에서 가능하다. iOS에서는 홈 화면에 추가된 웹 앱에서 사용할 수 있고 사용자 동작 이후 권한을 요청해야 한다.

## 제품상의 한계

알림 기술 자체보다 iOS 설치 퍼널이 문제다.

```text
사이트 방문
→ 공유 메뉴
→ 홈 화면에 추가
→ 설치된 PWA 실행
→ 알림 권한 요청
```

## 결정

**알림을 이유로 RN을 만들지 않고 PWA Web Push를 먼저 구현한다.**

## 측정할 항목

- 설치 안내 노출 대비 설치율
- 설치 후 알림 권한 허용률
- 알림 클릭률
- iOS 설치 과정 이탈률

이 지표가 네이티브 앱 전환의 근거가 된다.

---

# Decision 07. SQLite로 가볍게 시작할 것인가, PostgreSQL로 시작할 것인가?

## SQLite의 매력

- 설치와 로컬 실행이 간단함
- 초기 데이터가 적음
- 단일 파일로 백업 가능
- Drizzle이 지원함

## PostgreSQL을 요구하는 장기 구조

- 시장 데이터 수집 Job
- 사용자 요청
- 점수 재계산과 백필
- 관심 종목과 Push Subscription
- 커뮤니티 제보
- 기간 집계와 분석 쿼리

## 중요한 판단

Drizzle이 두 DB를 지원해도 DB 전환 비용이 사라지지는 않는다.

- 타입
- 날짜 표현
- 인덱스
- JSON
- upsert
- 제약조건
- migration
- 통계 쿼리

## 결정

**PostgreSQL을 초기부터 사용한다.**

## 포기한 것

- SQLite의 매우 간단한 로컬 시작
- 파일 하나로 끝나는 개발 환경

## 과설계가 아닌 이유

관리형 PostgreSQL과 로컬 컨테이너를 사용하면 운영 부담은 제한적이다. 반면 DB 방언을 나중에 바꾸는 비용은 데이터와 쿼리가 늘수록 커진다.

## 면접에서 설명할 포인트

> 트래픽 규모 때문이 아니라 수집·백필·사용자 요청이라는 동시 작업과 SQL 방언 전환 비용 때문에 PostgreSQL을 선택했습니다. 개발과 테스트도 동일한 DB를 사용합니다.

---

# Decision 08. ORM은 왜 Drizzle인가?

## 결정

Drizzle 사용은 사전에 확정됐다.

## 선택을 유지한 이유

- TypeScript schema와 query 타입
- SQL에 가까운 표현
- migration 관리
- PostgreSQL 기능을 과도하게 가리지 않음
- 복잡한 쿼리는 SQL로 내려갈 수 있음

## 경계

- Drizzle row 타입을 API나 UI 계약으로 직접 노출하지 않는다.
- ORM 사용을 이유로 Repository 경계를 생략하지 않는다.
- 분석 쿼리를 억지로 ORM DSL에만 표현하지 않는다.
- 앱 시작 시 자동 migration하지 않는다.

## 재검토 조건

Drizzle이 필요한 PostgreSQL 기능이나 migration 안정성을 반복적으로 막을 때만 재검토한다.

---

# Decision 09. Next Route Handlers + OpenAPI인가, Hono + Hono RPC인가?

## 초기 전제

Web과 RN이 동시에 존재한다면 독립 API가 자연스럽다.

### Next Route Handlers + OpenAPI

장점:

- 공개 표준 계약
- 다양한 언어의 클라이언트 생성
- API 문서화
- Next 배포 안에서 시작 가능

단점:

- 초기 코드 생성 파이프라인과 관리 비용
- 내부 TypeScript 클라이언트만 있는 단계에는 무거움
- Route Handler가 웹과 API 책임을 모두 갖게 될 가능성

### Hono + Hono RPC

장점:

- TypeScript 클라이언트 타입 추론
- 코드 생성 없음
- RN과 웹이 client를 공유하기 쉬움
- Next에서 독립된 런타임 선택 가능

단점:

- 서버 타입과 클라이언트의 컴파일 타임 결합
- 외부·비 TypeScript 소비자에게 부족
- 런타임 검증과 에러 계약은 별도로 필요

## 당시 결론

RN과 독립 API가 필요하다면 **Hono + Hono RPC를 우선하고, 외부 공개 시 OpenAPI를 추가**하는 것이 적합하다고 판단했다.

## 이후 수정

RN을 뒤로 미루면서 독립 API 자체를 지금 만들 이유가 줄었다. 따라서 Hono와 OpenAPI의 선택도 함께 보류했다.

## 현재 결정

- 초기: 독립 API 없음
- 필요한 HTTP만 Next Route Handler
- 다중 클라이언트 시 Hono RPC
- 외부 공개 시 OpenAPI 병행

## 면접에서 설명할 포인트

> RPC와 OpenAPI를 취향으로 고르지 않고 소비자 유형으로 나눴습니다. 내부 TypeScript 클라이언트에는 RPC, 외부 계약에는 OpenAPI가 적합하지만 현재는 소비자 자체가 하나라 독립 API를 보류했습니다.

---

# Decision 10. RSC에서 DB를 직접 조회할 것인가?

## 질문의 두 가지 의미

“RSC에서 직접 조회”는 다음 두 방식으로 해석될 수 있다.

### A. 페이지 컴포넌트에서 Drizzle 쿼리 직접 작성

```tsx
export default async function Page() {
  const rows = await db.select().from(indicators);
  return <Dashboard rows={rows} />;
}
```

### B. RSC가 Application Service를 직접 호출

```tsx
export default async function Page() {
  const overview = await getMarketOverview({ market: "semiconductor" });
  return <Dashboard overview={overview} />;
}
```

## 판단

A는 빠르지만 UI, 쿼리, 계산 규칙이 섞이고 미래 API에서 중복 구현될 가능성이 크다.

B는 불필요한 HTTP 왕복 없이 RSC의 장점을 살리면서 미래 Hono에서도 같은 use case를 재사용할 수 있다.

## 결정

**별도 백엔드 서버는 두지 않지만 Application Service와 Repository 경계는 둔다.**

```text
RSC ────────────┐
Server Action ──┼──> Application Service → Repository → DB
Future Hono ────┘
Job ────────────┘
```

## 포기한 것

- 페이지 파일 하나에서 끝나는 최고의 초기 속도
- 모든 읽기를 HTTP API로 통일하는 구조적 단순성

## 얻는 것

- RSC의 서버 직접 조회 성능
- 도메인 로직 재사용
- 단위 테스트 가능성
- 미래 API 분리 경로

## 면접에서 설명할 포인트

> 물리적인 서버 분리는 늦췄지만 코드 경계는 늦추지 않았습니다. RSC가 내부 API를 다시 호출하는 왕복은 제거하고, Application Service를 transport-independent하게 유지했습니다.

---

# Decision 11. Server Actions를 제품 API로 사용할 것인가?

## 장점

- 웹 form과 mutation 구현이 빠름
- RSC 갱신과 연결하기 쉬움
- 별도 endpoint boilerplate 감소

## 한계

- Next 웹 클라이언트에 강하게 결합
- 미래 RN이 호출할 계약으로 사용하기 부적합
- 공개 POST 요청이므로 인증·인가가 여전히 필요
- 읽기 API 대체로 사용하기 부적합

## 결정

초기 웹 mutation에 사용하되 Application Service를 호출하는 transport로 제한한다.

예상 사용처:

- 관심 종목
- 알림 설정
- 인간지표 제보
- 관리자 변경

RN이 등장하면 같은 use case를 Hono endpoint로 노출한다.

---

# Decision 12. 데이터 수집을 어디에서 실행할 것인가?

## 피해야 할 방식

```text
페이지 요청
→ 외부 금융 API
→ 정규화와 계산
→ DB 저장
→ 페이지 응답
```

문제:

- 외부 API 장애가 사용자 요청 장애로 전파
- 응답시간 증가
- 중복 수집
- 재시도와 백필 어려움
- 사용자 트래픽에 따라 수집 횟수가 변함

## 결정

수집, 정규화, 계산, 알림 판정을 사용자 요청과 분리한 Job으로 실행한다.

초기에는 별도 Queue나 마이크로서비스 없이 Scheduler가 명령을 실행한다.

## Queue 도입 조건

- Job 겹침
- 개별 source 재시도
- 대량 알림
- 실패 작업 단위 재처리
- 동시 처리량 제어

## 면접에서 설명할 포인트

> HTTP 요청과 데이터 수집의 실패 도메인이 다르기 때문에 실행 경계를 분리했습니다. 다만 초기에는 Queue까지 도입하지 않고 idempotent command와 job_runs로 운영합니다.

---

# Decision 13. 프론트엔드 포트폴리오의 중심은 무엇인가?

## 피해야 할 포트폴리오 설명

> Next.js, PostgreSQL, Drizzle, PWA를 사용했습니다.

기술 목록은 시니어 역량을 충분히 보여주지 않는다.

## 선택한 중심 서사

> 서로 다른 갱신 주기와 신뢰도를 가진 금융 데이터를 정규화하고, 계산 근거와 데이터 신선도를 설명 가능한 인터랙티브 시각화로 제공했다.

## 가장 중요한 구현 포인트

- 여러 지표가 동기화된 차트
- URL로 복원되는 탐색 상태
- fresh·delayed·stale·missing·failed 모델
- 데이터 완전성과 계산 버전
- 차트의 접근 가능한 대체 표현
- 모바일 touch와 데스크톱 pointer UX
- PWA 오프라인과 업데이트
- 실제 성능 측정과 개선

## 백엔드로 확장되는 지점

- idempotent ingestion
- 원천 데이터와 계산 결과 분리
- PostgreSQL 집계
- migration과 backfill
- Job 운영과 관측
- Hono API 분리

## 프로덕트로 확장되는 지점

- PWA 설치 퍼널
- 알림 허용과 클릭률
- RN 도입 조건을 실제 지표로 판단
- 커뮤니티 개방 Gate
- 구현하지 않은 기능의 이유

---

# Decision 14. 커뮤니티를 언제 만드는가?

## 초기 생각

시간이 많은 사용자가 인간지표를 올리고 활동하면 운영자 편집 부담을 줄일 수 있다.

## 위험

- 아무도 없는 사이트에는 아무도 기여하지 않음
- 조작 캡처와 종목 홍보
- 개인정보·저작권
- 댓글과 분쟁 관리
- 기능을 만들었지만 활동이 없는 콜드스타트

## 결정

초기에는 자동 데이터가 방문 가치를 만들고, 인간지표는 운영자 등록과 간단한 제보 폼 정도로 시작한다.

커뮤니티 진입 조건:

- 반복 방문자 확보
- 자발적 제보가 실제로 발생
- 신고·삭제 정책 준비
- 관리 시간 확보

처음 추가할 참여 기능:

- 링크 중심 목격 제보
- 공감·과장 투표
- 신고
- 기여 이력

댓글과 실시간 채팅은 가장 늦게 검토한다.

---

## 4. 현재 결정의 연결 관계

각 결정은 독립적이지 않다.

```mermaid
flowchart TD
    PWA["Web + PWA 우선"] --> NoRN["초기 RN 보류"]
    NoRN --> NoAPI["독립 API 보류"]
    NoAPI --> RSC["RSC + Server Actions"]
    RSC --> Layers["논리적 Application / Repository 경계"]
    NoRN --> NoTurbo["Turborepo 보류"]
    Data["시장 데이터 수집"] --> PG["PostgreSQL"]
    Data --> Jobs["독립 Job"]
    Growth["성장 신호"] --> Hono["Hono API"]
    Growth --> RN["React Native"]
    Hono --> Turbo["Turborepo"]
    RN --> Turbo
```

따라서 한 결정을 바꾸면 연결된 결정을 함께 검토해야 한다.

예:

- RN을 즉시 개발한다면 Hono와 Turbo의 도입 시점도 당겨질 수 있다.
- PWA 설치율이 충분하다면 RN은 계속 보류할 수 있다.
- 외부 API를 먼저 공개한다면 RN 없이도 Hono와 OpenAPI가 필요할 수 있다.

---

## 5. 결정 재검토 표

| 결정 | 현재 상태 | 재검토 트리거 |
|---|---|---|
| Next.js | 사용 | SSR·공유 이점 없이 복잡도만 증가 |
| PWA 우선 | 사용 | 설치·알림 전환이 핵심 병목 |
| RN 보류 | 보류 | 네이티브 기능과 앱스토어 요구 확인 |
| WebView 제외 | 제외 | 없음. 포장 목적이면 Capacitor 검토 |
| PostgreSQL | 사용 | 사실상 재검토하지 않음 |
| Drizzle | 사용 | PostgreSQL 기능·migration이 반복적으로 막힘 |
| PNPM Workspaces | 사용 | 조직·저장소 분리가 필요할 정도로 성장 |
| Turborepo 보류 | 보류 | 앱 2개 이상 또는 CI 중복 빌드 |
| 독립 API 보류 | 보류 | 다중 클라이언트 또는 독립 배포 |
| Hono RPC 계획 | 계획 | TypeScript 내부 클라이언트 등장 |
| OpenAPI 보류 | 보류 | 외부·비 TypeScript 소비자 등장 |
| Server Actions | 초기 사용 | RN 등장 또는 mutation 계약 공유 필요 |
| Job command | 초기 사용 | 동시성·재시도 때문에 Queue 필요 |
| 커뮤니티 보류 | 보류 | 반복 방문과 자발적 제보 확인 |

---

## 6. 앞으로 결정할 때 사용할 템플릿

```md
# Decision N. 제목

## 맥락

왜 지금 이 결정을 해야 하는가?

## 현재 전제

- 제품 상태:
- 사용자 신호:
- 기술 제약:
- 운영 제약:

## 선택지

### A
- 장점:
- 단점:

### B
- 장점:
- 단점:

## 결정

무엇을 선택했는가?

## 선택 이유

왜 지금 이 선택이 적합한가?

## 포기한 것

이 선택으로 얻지 못하는 것은 무엇인가?

## 재검토 트리거

어떤 사실이 바뀌면 결정을 뒤집을 것인가?

## 검증 방법

이 결정이 맞았는지 무엇으로 확인할 것인가?

## 포트폴리오 설명

면접에서 한 문단으로 어떻게 설명할 것인가?
```

---

## 7. 최종 기술 판단 원칙

1. 기술을 사용할 수 있다는 것을 보여주기 위해 제품을 복잡하게 만들지 않는다.
2. 나중에 추가할 수 있는 기술은 실제 필요가 생길 때까지 미룬다.
3. 나중에 바꾸기 어려운 데이터와 도메인 경계는 초기부터 명확히 한다.
4. 물리적 서비스 분리보다 논리적 코드 경계를 먼저 만든다.
5. 플랫폼 코드 공유율보다 각 플랫폼의 사용자 경험을 우선한다.
6. 기술 선택은 사용자 지표나 운영 병목으로 재검토할 수 있어야 한다.
7. 시니어 역량은 도구 수보다 선택, 포기, 검증의 연결에서 드러난다.

---

## 8. 한 문장 요약

> 고점탐정은 Next.js와 PWA로 제품 가설을 가장 저렴하게 검증하되, PostgreSQL·Application Service·Repository·독립 Job처럼 나중에 바꾸기 비싼 경계는 먼저 세우고, Hono·Turborepo·React Native는 실제 사용자와 운영 신호가 생길 때 단계적으로 추가한다.

---

## 9. 참고 문서

- [Next.js App Router](https://nextjs.org/docs/app)
- [Next.js Backend for Frontend](https://nextjs.org/docs/app/guides/backend-for-frontend)
- [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Drizzle ORM](https://orm.drizzle.team/docs/overview)
- [Hono RPC](https://hono.dev/docs/guides/rpc)
- [Expo Monorepos](https://docs.expo.dev/guides/monorepos/)
- [Apple Web Push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)
- [Capacitor](https://capacitorjs.com/docs)
- [Turborepo Workspaces](https://turborepo.com/repo/docs/handbook/workspaces)
