# 고점탐정 구현 체크리스트

> **문서 역할:** 구현 순서, 완료 기준, 현재 진행 상태, 검증 결과의 정본(SSoT)입니다. 제품·기술 문서의 로드맵과 내용이 겹칠 경우 실제 작업 상태는 이 문서를 따릅니다. 기술 기준은 [기술 마스터 플랜](peak-detective-technical-master-plan.md), 전체 구조는 [문서 안내](README.md)를 참고하세요.

- 문서 버전: 1.0
- 작성일: 2026-06-23
- 기준 문서: [기술 마스터 플랜](peak-detective-technical-master-plan.md)
- 목적: 새로운 채팅·다른 LLM·다른 작업자가 중간부터 이어서 구현할 수 있는 실행 기준

---

## 0. 사용 방법

### 상태 표기

- `[ ]` 시작하지 않음
- `[-]` 진행 중
- `[x]` 완료 및 검증됨
- `[!]` 차단됨

### 작업 원칙

1. 한 번의 작업 세션에서는 한 Phase 전체보다 **하나의 작업 묶음**을 완료한다.
2. 코드만 작성하고 완료 처리하지 않는다. 테스트·빌드·수동 확인까지 통과해야 `[x]`로 바꾼다.
3. 기술 결정을 변경할 때는 먼저 ADR을 추가하고 변경 이유와 영향을 기록한다.
4. 관련 없는 리팩터링과 패키지 추가를 동시에 진행하지 않는다.
5. 실제 명령 출력이나 테스트 결과가 없는 “완료 추정”은 완료로 인정하지 않는다.
6. 다음 Phase는 직전 Checkpoint를 통과한 뒤 시작한다.
7. 외부 데이터는 이용 조건과 기준 시각을 확인하기 전 프로덕션 코드에 연결하지 않는다.

### 새로운 채팅·LLM에 전달할 시작 프롬프트

```text
고점탐정 프로젝트 작업을 이어서 진행해줘.

먼저 다음 문서를 읽어:
1. README.md
2. docs/README.md
3. docs/peak-detective-technical-master-plan.md
4. docs/peak-detective-implementation-checklist.md

그다음 저장소 구조, git 상태, package.json, 현재 테스트 결과를 확인해.
체크리스트에서 가장 앞에 있는 미완료 작업 묶음 하나를 선택하고,
현재 상태와 이번 세션의 완료 목표를 짧게 보고한 뒤 구현해.

규칙:
- 기존 아키텍처 결정을 임의로 변경하지 말 것
- 변경이 필요하면 ADR 초안을 먼저 제시할 것
- 관련 없는 파일을 수정하지 말 것
- 구현 후 lint, typecheck, test, build 중 해당되는 검증을 실행할 것
- 마지막에 체크리스트와 작업 로그를 실제 결과에 맞게 갱신할 것
- 완료하지 못한 항목을 완료 처리하지 말 것
```

---

## 1. 프로젝트 현재 상태

작업자가 매 세션 시작 시 갱신한다.

```text
현재 Phase: Phase 0
현재 목표: 첫 번째 실제 데이터 세로 슬라이스 준비
마지막 완료 작업: 없음
현재 차단 사항: 없음
다음 작업: 데이터 범위와 첫 데이터 소스 확정
```

### 고정된 기술 기준

- [x] Web: Next.js App Router
- [x] Strategy: 반응형 Web + PWA
- [x] Database: PostgreSQL
- [x] ORM: Drizzle
- [x] Package Manager: PNPM
- [x] Repository: PNPM Workspaces 모노레포
- [x] Initial Backend: Next.js RSC + Server Actions + 필요한 Route Handlers
- [x] Data Access: Application Service → Repository → Drizzle
- [x] Ingestion: 사용자 요청과 분리된 Job
- [x] React Native: 서비스 성장 후 재검토
- [x] Hono: 다중 클라이언트 등장 후 재검토
- [x] Turborepo: 두 번째 앱 또는 CI 병목 이후 재검토

---

# Phase 0. 구현 전 범위 확정

## 0.1 MVP 시장 범위

- [ ] 첫 번째 시장 범위를 한 문장으로 확정
- [ ] 초기 지원 종목 또는 지수 목록 확정
- [ ] MVP에서 제외할 시장·자산 목록 작성
- [ ] 모든 날짜와 거래일의 기준 timezone 확정

권장 초기 범위:

```text
한국 반도체 투자자가 체감하는 시장심리
- KOSPI
- 삼성전자
- SK하이닉스
- NASDAQ 또는 미국 반도체 참고 지표
```

### 완료 기준

- README 또는 제품 문서에 지원 범위가 명시됨
- “모든 종목 지원” 같은 모호한 표현이 없음
- 초기 데이터 모델이 해당 범위를 표현할 수 있음

## 0.2 첫 데이터 소스

- [ ] 세로 슬라이스에 사용할 첫 지표 하나 선택
- [ ] 원본 데이터 제공자 확인
- [ ] 상업적 이용 조건 확인
- [ ] 출처 표기 요구 확인
- [ ] 갱신 주기 확인
- [ ] 데이터 지연 시간 확인
- [ ] 호출 제한 확인
- [ ] 장애 시 대체 정책 작성
- [ ] 샘플 응답 저장

첫 지표 선택 기준:

- 무료 또는 명확한 이용 조건
- 하루 단위로도 가치가 있음
- 과거 데이터 확보 가능
- 사용자에게 설명하기 쉬움
- 장애와 지연 상태를 재현할 수 있음

## 0.3 첫 세로 슬라이스 정의

- [ ] 입력 데이터 예시 작성
- [ ] 저장할 DB row 예시 작성
- [ ] Application Service 응답 예시 작성
- [ ] UI 카드 예시 작성
- [ ] fresh·delayed·stale·failed 상태 정의

### Phase 0 Checkpoint

다음 질문에 모두 답할 수 있어야 한다.

- [ ] 무엇을 수집하는가?
- [ ] 언제 갱신되는가?
- [ ] 어디까지 사용할 수 있는가?
- [ ] 실패하면 사용자에게 무엇을 보여주는가?
- [ ] DB에 어떤 형태로 저장하는가?

**Checkpoint를 통과하기 전 패키지를 대량 설치하지 않는다.**

---

# Phase 1. 저장소와 개발 환경

## 1.1 모노레포 초기화

- [ ] 루트 `package.json` 생성
- [ ] `packageManager` 필드에 PNPM 버전 고정
- [ ] `pnpm-workspace.yaml` 생성
- [ ] `apps/web` 생성
- [ ] `packages/core` 생성
- [ ] `packages/db` 생성
- [ ] `packages/jobs` 생성
- [ ] 공통 TypeScript 설정 생성
- [ ] 공통 lint 설정 생성
- [ ] `.gitignore` 확인
- [ ] `.env.example` 작성
- [ ] 루트 README 작성

권장 구조:

```text
apps/web
packages/core
packages/db
packages/jobs
packages/contracts
packages/design-tokens
```

## 1.2 Next.js 웹 초기화

- [ ] App Router 기반으로 생성
- [ ] TypeScript strict mode 확인
- [ ] 기본 페이지 렌더링 확인
- [ ] 서버 전용 모듈과 클라이언트 모듈 경계 확인
- [ ] 기본 metadata 설정
- [ ] 모바일 viewport 확인
- [ ] 개발·빌드 명령 확인

## 1.3 루트 명령 정리

- [ ] `dev`
- [ ] `build`
- [ ] `lint`
- [ ] `typecheck`
- [ ] `test`
- [ ] `db:generate`
- [ ] `db:migrate`
- [ ] `job:ingest`

### 검증

```text
pnpm install
pnpm -r typecheck
pnpm --filter web build
```

### Phase 1 Checkpoint

- [ ] 새로 clone한 환경에서 README만 보고 실행 가능
- [ ] 루트에서 모든 기본 검증 실행 가능
- [ ] 내부 패키지 의존성이 명시적임
- [ ] Turborepo 없이 불편 없이 동작함
- [ ] 비밀 값이 Git에 포함되지 않음

---

# Phase 2. PostgreSQL과 Drizzle

## 2.1 로컬 PostgreSQL

- [ ] 로컬 실행 방법 결정
- [ ] 개발 DB 연결 확인
- [ ] 테스트 DB 분리
- [ ] 연결 문자열을 환경변수로 관리
- [ ] DB 준비 방법 README에 기록

## 2.2 Drizzle 설정

- [ ] `packages/db`에 Drizzle 설정
- [ ] schema export 구조 구성
- [ ] migration 디렉터리 구성
- [ ] migration 생성 명령 확인
- [ ] migration 적용 명령 확인
- [ ] 앱 시작과 migration 실행 분리

## 2.3 최소 테이블

- [ ] `market_instruments`
- [ ] `indicator_definitions`
- [ ] `indicator_observations`
- [ ] `job_runs`

각 테이블에서 확인할 내용:

- [ ] primary key
- [ ] unique constraint
- [ ] foreign key
- [ ] 관측 시각과 저장 시각 구분
- [ ] timezone 정책
- [ ] 필요한 index
- [ ] 원본 source metadata

## 2.4 Repository 기본 구현

- [ ] `IndicatorRepository` interface
- [ ] Drizzle 구현체
- [ ] 최신 관측값 조회
- [ ] 기간 범위 조회
- [ ] idempotent insert 또는 upsert
- [ ] integration test

### 검증

```text
빈 DB에 migration 적용
동일 migration 재실행 안전성 확인
샘플 데이터 insert
최신 값과 기간 조회 integration test
```

### Phase 2 Checkpoint

- [ ] 빈 PostgreSQL에서 스키마 생성 가능
- [ ] 동일 관측값 중복 저장 방지
- [ ] 실제 PostgreSQL integration test 통과
- [ ] SQLite를 테스트 대역으로 사용하지 않음
- [ ] DB row 타입을 UI API 타입으로 직접 노출하지 않음

---

# Phase 3. 첫 데이터 세로 슬라이스

## 3.1 Source Adapter

- [ ] 외부 응답 타입 정의
- [ ] fetch timeout 처리
- [ ] HTTP 오류 처리
- [ ] schema validation
- [ ] rate limit 대응
- [ ] 원본 응답 일부 보존 정책
- [ ] source 기준 시각 추출

## 3.2 Ingestion Job

- [ ] 첫 지표 수집 Job 작성
- [ ] `job_runs` 시작 기록
- [ ] 성공·실패·부분 성공 기록
- [ ] idempotency 보장
- [ ] 재실행 가능
- [ ] 특정 날짜 수집 가능
- [ ] 사용자 페이지 요청과 분리

## 3.3 Application Service

- [ ] `getIndicatorOverview` 작성
- [ ] Repository를 의존성으로 주입
- [ ] 데이터 신선도 판정
- [ ] UI 독립 DTO 반환
- [ ] unit test

## 3.4 RSC 표시

- [ ] RSC에서 Application Service 호출
- [ ] 정상 데이터 카드
- [ ] delayed 상태
- [ ] stale 상태
- [ ] missing 상태
- [ ] failed 상태
- [ ] 기준 시각과 출처 표시

## 3.5 반응형 확인

- [ ] 작은 모바일 화면
- [ ] 일반 모바일 화면
- [ ] 태블릿
- [ ] 데스크톱
- [ ] 긴 숫자·긴 출처명 overflow

### Phase 3 Checkpoint: 첫 데모

다음을 실제 화면으로 시연할 수 있어야 한다.

```text
외부 데이터 수집
→ PostgreSQL 저장
→ Application Service
→ RSC 렌더링
→ 갱신 시각 표시
→ 실패·지연 상태 전환
```

- [ ] 외부 API를 끊었을 때 화면이 무너지지 않음
- [ ] 같은 Job을 두 번 실행해도 중복이 생기지 않음
- [ ] 새 데이터가 들어오면 화면에서 확인 가능
- [ ] 관련 unit·integration test 통과
- [ ] build 통과

**이 Checkpoint가 전체 프로젝트의 첫 번째 포트폴리오 마일스톤이다.**

---

# Phase 4. 프론트엔드 기반과 디자인 시스템

## 4.1 정보 구조

- [ ] 홈: 오늘의 수사 현황
- [ ] 단서 보드
- [ ] 사건일지
- [ ] 인간지표
- [ ] 방법론과 출처
- [ ] 오류·오프라인 화면

## 4.2 디자인 토큰

- [ ] 색상
- [ ] 위험 단계
- [ ] 간격
- [ ] 타이포그래피
- [ ] radius
- [ ] shadow
- [ ] motion duration

위험 단계는 색상만으로 표현하지 않는다.

## 4.3 공용 UI

- [ ] Page Shell
- [ ] Header
- [ ] Bottom Navigation
- [ ] Indicator Card
- [ ] Freshness Badge
- [ ] Empty State
- [ ] Error State
- [ ] Skeleton
- [ ] Visually Hidden Text

## 4.4 상태 경계

- [ ] Server data와 UI state 구분
- [ ] URL state 정의
- [ ] 필터를 URL에 반영
- [ ] 새로고침 후 상태 복원
- [ ] 뒤로 가기 동작 확인

## 4.5 접근성 기반

- [ ] 키보드 포커스 표시
- [ ] landmark
- [ ] heading hierarchy
- [ ] 폼 label
- [ ] 색상 대비
- [ ] reduced motion
- [ ] 최소 터치 영역

### Phase 4 Checkpoint

- [ ] 주요 화면이 동일한 토큰을 사용
- [ ] 모바일과 데스크톱 정보 우선순위가 다르게 설계됨
- [ ] URL만 복사해도 동일한 필터 화면 복원
- [ ] 키보드만으로 주요 탐색 가능
- [ ] 빈 상태와 오류 상태가 디자인됨

---

# Phase 5. 다중 지표와 과열 단서 지수

## 5.1 지표 확장

- [ ] MVP 지표 5~6개 확정
- [ ] 지표별 Source Adapter
- [ ] 지표별 갱신 주기
- [ ] 지표별 freshness 정책
- [ ] 지표별 이용 조건 문서화
- [ ] 지표별 backfill 가능 여부

## 5.2 계산 모델

- [ ] `methodology_versions`
- [ ] `score_snapshots`
- [ ] `score_components`
- [ ] 정규화 함수
- [ ] 방향 통일
- [ ] 가중치
- [ ] 결측 지표 제외 정책
- [ ] 데이터 완전성
- [ ] 계산 버전 저장

## 5.3 테스트 케이스

- [ ] 모든 데이터 정상
- [ ] 지표 하나 누락
- [ ] 지표 절반 누락
- [ ] 오래된 데이터
- [ ] 경계값 0
- [ ] 경계값 100
- [ ] 계산 버전 변경
- [ ] 같은 입력의 같은 결과

## 5.4 점수 설명

- [ ] 포함된 단서 목록
- [ ] 제외된 단서와 이유
- [ ] 전일 대비 변화 원인
- [ ] 계산 버전
- [ ] 데이터 기준 시각

### Phase 5 Checkpoint

- [ ] 특정 날짜의 점수를 재현할 수 있음
- [ ] 어떤 DB row가 점수에 사용됐는지 추적 가능
- [ ] 결측치가 있어도 거짓 정밀도를 보여주지 않음
- [ ] 계산 방식 변경 전후 비교 가능
- [ ] 방법론 페이지에 사용자용 설명 존재

---

# Phase 6. 데이터 시각화와 사건일지

## 6.1 차트 기본

- [ ] 30일·90일·1년 범위
- [ ] 과열 단서 지수
- [ ] 개별 지표 overlay
- [ ] 모바일 touch interaction
- [ ] 데스크톱 hover interaction
- [ ] loading·empty·error

## 6.2 동기화된 탐색

- [ ] 날짜 선택 시 모든 지표 동기화
- [ ] 사건 선택 시 차트 포커스 이동
- [ ] 차트 선택 시 사건 목록 필터
- [ ] 활성 지표를 URL에 저장
- [ ] 선택 날짜를 URL에 저장

## 6.3 접근 가능한 대체 표현

- [ ] 차트 요약 문장
- [ ] 데이터 테이블
- [ ] 키보드 날짜 이동
- [ ] 색상 외 상태 표현
- [ ] 스크린리더에서 단위 제공

## 6.4 성능

- [ ] 차트 지연 로딩
- [ ] 범위별 데이터 요청
- [ ] 툴팁 이동 렌더링 프로파일
- [ ] 긴 시계열 다운샘플링 검토
- [ ] 모바일 저사양 프로파일

### Phase 6 Checkpoint: 프론트엔드 포트폴리오 마일스톤

- [ ] 특정 날짜를 중심으로 지표 관계를 탐색 가능
- [ ] 모바일과 데스크톱 인터랙션이 자연스러움
- [ ] 차트 없이도 같은 핵심 정보를 확인 가능
- [ ] 성능 측정 결과 기록
- [ ] 접근성 검사 결과 기록
- [ ] 핵심 시나리오 E2E 통과

---

# Phase 7. PWA

## 7.1 설치

- [ ] Web App Manifest
- [ ] 이름과 short name
- [ ] 앱 아이콘
- [ ] theme color
- [ ] standalone display
- [ ] start URL
- [ ] 설치 상태 감지
- [ ] Android 설치 안내
- [ ] iOS 홈 화면 추가 안내

## 7.2 Service Worker

- [ ] 정적 자산 캐시
- [ ] 문서 fallback
- [ ] 마지막 시장 스냅샷
- [ ] 캐시 버전
- [ ] 오래된 캐시 삭제
- [ ] 업데이트 준비 알림
- [ ] 사용자가 업데이트 시점 선택

## 7.3 오프라인

- [ ] 오프라인 감지
- [ ] 마지막 정상 데이터 표시
- [ ] 마지막 갱신 시각 강조
- [ ] mutation 비활성화 또는 재시도 정책
- [ ] 네트워크 복구 후 갱신

## 7.4 PWA 테스트

- [ ] 설치 전
- [ ] 설치 후 standalone
- [ ] 오프라인
- [ ] 느린 네트워크
- [ ] 새 Service Worker 배포
- [ ] 캐시가 오래된 상태

### Phase 7 Checkpoint

- [ ] 홈 화면에서 앱처럼 실행
- [ ] 오프라인에서 마지막 데이터 확인
- [ ] 데이터가 오래됐다는 사실을 명확히 표시
- [ ] 새 버전 배포 후 안전하게 업데이트
- [ ] 플랫폼별 설치 안내 확인

---

# Phase 8. 관심 종목과 Web Push

## 8.1 인증 결정 Checkpoint

다음 중 하나를 ADR로 선택한다.

- [ ] 익명 설치 기반 관심 종목·알림
- [ ] 사용자 계정 기반 관심 종목·알림

판단 기준:

- 여러 기기 동기화가 MVP에 필요한가?
- 커뮤니티 계정이 곧 필요한가?
- 개인정보 처리 비용을 감당할 가치가 있는가?

## 8.2 관심 종목

- [ ] 추가
- [ ] 삭제
- [ ] 목록 조회
- [ ] Server Action
- [ ] 권한 검사
- [ ] 낙관적 UI 여부 결정

## 8.3 Push Subscription

- [ ] Service Worker push handler
- [ ] 권한 요청 전 제품 설명
- [ ] 사용자 제스처 후 권한 요청
- [ ] subscription 저장
- [ ] subscription 갱신
- [ ] subscription 삭제
- [ ] 만료·실패 endpoint 정리

## 8.4 알림 Job

- [ ] 알림 조건 정의
- [ ] 중복 발송 방지
- [ ] 발송 기록
- [ ] 실패 기록
- [ ] 재시도 정책
- [ ] 알림 클릭 딥링크

## 8.5 측정

- [ ] 설치 안내 노출
- [ ] 설치 완료
- [ ] 권한 요청
- [ ] 권한 허용·거절
- [ ] subscription 성공
- [ ] 알림 클릭

### Phase 8 Checkpoint

- [ ] 관심 종목을 선택하고 알림 신청 가능
- [ ] 조건 충족 시 알림이 한 번만 발송됨
- [ ] 알림 클릭 시 정확한 사건으로 이동
- [ ] 거절한 사용자에게 반복적으로 권한 요청하지 않음
- [ ] 구독 해제와 데이터 삭제 가능

---

# Phase 9. 품질·운영·보안

## 9.1 테스트 체계

- [ ] Domain unit test
- [ ] Repository integration test
- [ ] Component test
- [ ] 핵심 E2E
- [ ] Job idempotency test
- [ ] Migration test

## 9.2 보안

- [ ] 환경변수 검증
- [ ] 서버 전용 모듈 보호
- [ ] Server Action 인증·인가
- [ ] Route Handler 런타임 입력 검증
- [ ] rate limit 대상 정의
- [ ] 민감 정보 로그 제거
- [ ] Push Subscription 보호
- [ ] 보안 헤더 검토

## 9.3 관측 가능성

- [ ] 웹 오류
- [ ] 서버 오류
- [ ] Job 실행 시간
- [ ] Job 성공률
- [ ] 외부 소스별 오류율
- [ ] 마지막 정상 수집 시각
- [ ] 데이터 완전성
- [ ] Push 성공·실패

## 9.4 관리자 기능

- [ ] 데이터 소스 상태
- [ ] 실패 Job 목록
- [ ] 특정 날짜 재실행
- [ ] 계산 버전 확인
- [ ] 지표 임시 제외
- [ ] 인간지표 숨김

## 9.5 성능 예산

- [ ] 초기 페이지 성능 목표 기록
- [ ] JavaScript bundle 측정
- [ ] 차트 bundle 분리
- [ ] DB slow query 확인
- [ ] 이미지 최적화
- [ ] PWA 캐시 용량 제한

### Phase 9 Checkpoint

- [ ] 대표 장애 3개를 의도적으로 재현하고 복구 가능
- [ ] 외부 데이터 장애가 페이지 전체 장애로 번지지 않음
- [ ] 운영자가 실패 Job을 확인하고 재실행 가능
- [ ] 핵심 접근성·성능 결과 문서화
- [ ] 보안 체크리스트 검토 완료

---

# Phase 10. 배포와 공개

## 10.1 인프라 결정 ADR

- [ ] 웹 호스팅
- [ ] PostgreSQL 호스팅
- [ ] Scheduler 실행 환경
- [ ] 로그·오류 관측
- [ ] 백업 정책

## 10.2 배포 파이프라인

- [ ] install
- [ ] lint
- [ ] typecheck
- [ ] unit test
- [ ] integration test
- [ ] build
- [ ] migration dry run
- [ ] migration
- [ ] deploy
- [ ] smoke test

## 10.3 운영 문서

- [ ] 환경변수 목록
- [ ] 배포 절차
- [ ] rollback 절차
- [ ] migration 실패 대응
- [ ] 데이터 소스 장애 대응
- [ ] 수동 백필 방법
- [ ] Push 중단 방법

## 10.4 사용자 문서

- [ ] 서비스 소개
- [ ] 투자 추천 아님 고지
- [ ] 방법론
- [ ] 데이터 출처
- [ ] 개인정보 처리
- [ ] 삭제 요청
- [ ] 문의

## 10.5 출시 전 Smoke Test

- [ ] 홈 정상
- [ ] 지표 상세 정상
- [ ] 사건일지 정상
- [ ] 모바일 정상
- [ ] PWA 설치
- [ ] 오프라인 fallback
- [ ] 알림 신청
- [ ] Job 실행
- [ ] 관리자 상태 확인

### Phase 10 Checkpoint: MVP 출시

- [ ] 신규 환경에 재배포 가능
- [ ] 데이터 수집이 자동 실행됨
- [ ] 장애와 rollback 절차가 문서화됨
- [ ] 핵심 제품 지표가 수집됨
- [ ] 공개 URL에서 모바일·데스크톱 확인 완료

---

# Phase 11. 출시 후 제품 검증

## 11.1 8주간 측정

- [ ] 7일 재방문율
- [ ] 주간 사용자당 방문 일수
- [ ] 단서 보드 열람률
- [ ] 사건일지 사용률
- [ ] PWA 설치 전환율
- [ ] 알림 허용률
- [ ] 알림 클릭률
- [ ] 인간지표 공유율
- [ ] 데이터 오류 신고

## 11.2 사용자 조사

- [ ] 사용자 5명 이상 인터뷰
- [ ] 점수 의미 이해 여부
- [ ] 가장 많이 확인하는 지표
- [ ] 모바일 웹 불편점
- [ ] 알림 필요성
- [ ] 앱스토어 앱 요구
- [ ] 인간지표 제보 의향

## 11.3 다음 단계 판정

- [ ] 계속 개선
- [ ] 지표 구성 수정
- [ ] 커뮤니티 시작
- [ ] 독립 API 시작
- [ ] React Native 시작
- [ ] 범위 축소 또는 중단

---

# Phase 12. 장기 확장 Gate

이 Phase들은 조건을 충족하기 전 구현하지 않는다.

## 12.A 커뮤니티 Gate

진입 조건:

- [ ] 주간 반복 방문자 확보
- [ ] 사용자 제보가 주기적으로 발생
- [ ] 신고·삭제 운영 정책 준비
- [ ] 관리 시간 확보

구현 후보:

- [ ] 계정
- [ ] 목격 제보
- [ ] 공감·과장 투표
- [ ] 신고
- [ ] 탐정 평판
- [ ] 감사 로그

## 12.B Hono API Gate

진입 조건:

- [ ] React Native 개발 시작
- [ ] 별도 관리자 클라이언트 등장
- [ ] Next Route Handler가 제품 API로 커짐
- [ ] 웹과 API 독립 배포 필요

작업:

- [ ] `apps/api` 생성
- [ ] Hono 초기화
- [ ] 기존 Application Service 재사용
- [ ] 런타임 스키마 검증
- [ ] Hono RPC client
- [ ] 인증 컨텍스트
- [ ] 에러 계약
- [ ] API integration test
- [ ] 외부 공개 필요 시 OpenAPI

## 12.C Turborepo Gate

진입 조건:

- [ ] 독립 앱 둘 이상
- [ ] CI 중복 작업 측정
- [ ] 패키지 작업 순서 복잡

작업:

- [ ] `turbo.json`
- [ ] build graph
- [ ] lint
- [ ] typecheck
- [ ] test
- [ ] outputs 확인
- [ ] 캐시 전후 시간 측정
- [ ] 필요할 때만 Remote Cache

## 12.D React Native Gate

진입 조건:

- [ ] 모바일 사용 비중이 높음
- [ ] PWA 설치가 핵심 병목
- [ ] 네이티브 Push·위젯 요구
- [ ] 앱스토어 유입 가치 확인
- [ ] RN 유지 비용 감당 가능

최소 범위:

- [ ] 오늘의 수사 현황
- [ ] 관심 종목
- [ ] 사건 상세
- [ ] Push
- [ ] 딥링크
- [ ] 오프라인 스냅샷
- [ ] 앱 생명주기
- [ ] 네이티브 공유

---

# 공통 완료 정의 Definition of Done

모든 작업은 다음 중 해당되는 항목을 충족해야 한다.

- [ ] 요구사항이 코드 또는 문서로 반영됨
- [ ] 정상 경로가 동작함
- [ ] 오류·빈 상태·지연 상태를 처리함
- [ ] 타입 검사 통과
- [ ] lint 통과
- [ ] 관련 unit test 통과
- [ ] 관련 integration test 통과
- [ ] 영향이 있다면 build 통과
- [ ] 모바일과 데스크톱 수동 확인
- [ ] 접근성 확인
- [ ] README 또는 ADR 갱신
- [ ] 체크리스트 상태 갱신
- [ ] 작업 로그에 실제 검증 결과 기록

---

# LLM 작업 단위 템플릿

한 세션의 작업을 시작할 때 다음 형식으로 선언한다.

```md
## 이번 작업

- 대상 Phase:
- 대상 체크 항목:
- 현재 상태:
- 완료 목표:
- 수정 예상 파일:
- 실행할 검증:
- 아키텍처 변경 여부: 없음 / ADR 필요
```

작업 종료 시 다음 형식으로 기록한다.

```md
## 작업 결과

- 완료한 항목:
- 변경 파일:
- 주요 구현 내용:
- 실행한 명령:
- 테스트 결과:
- 수동 확인 결과:
- 남은 문제:
- 다음 권장 작업:
- 체크리스트 갱신 여부:
```

---

# 작업 로그

새 작업은 가장 위에 추가한다.

## YYYY-MM-DD — 작업 제목

```text
작업자/모델:
대상 Phase:
완료 항목:
변경 파일:
검증 명령:
검증 결과:
남은 문제:
다음 작업:
```

---

# 최종 마일스톤 요약

| 마일스톤 | 핵심 결과 | 다음 단계 허용 조건 |
|---|---|---|
| M0 범위 확정 | 첫 데이터 소스와 상태 정의 | 이용 조건과 데이터 예시 확보 |
| M1 개발 기반 | PNPM 모노레포와 Next 실행 | 새 환경에서 build 성공 |
| M2 데이터 기반 | PostgreSQL·Drizzle·Repository | 실제 DB integration test |
| M3 세로 슬라이스 | 외부 데이터부터 RSC까지 | 실패·재실행·반응형 검증 |
| M4 Web MVP | 다중 지표·점수·차트 | 설명 가능성과 접근성 검증 |
| M5 PWA | 설치·오프라인·업데이트 | 플랫폼별 수동 테스트 |
| M6 Push | 관심 종목 알림 | 중복 방지·딥링크 검증 |
| M7 출시 | 자동 수집과 운영 가능 | smoke test와 rollback 문서 |
| M8 제품 검증 | 실제 재방문·설치·알림 지표 | 커뮤니티·RN·API 투자 판단 |

---

## 가장 먼저 할 일

현재 구현이 시작되지 않았다면 다음 순서만 수행한다.

1. Phase 0에서 첫 데이터 지표 하나를 확정한다.
2. 이용 조건과 샘플 응답을 확보한다.
3. PNPM workspace와 Next.js를 생성한다.
4. PostgreSQL과 최소 Drizzle schema를 만든다.
5. 외부 데이터 하나가 화면에 도달하는 세로 슬라이스를 완성한다.

이 다섯 단계가 끝나기 전에는 React Native, Hono, Turborepo, 커뮤니티를 구현하지 않는다.
