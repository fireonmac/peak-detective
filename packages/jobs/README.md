# Jobs Package

`packages/jobs`는 외부 source 수집, cache warming, 운영 maintenance를 사용자 요청과 분리해서 실행하는 worker/orchestration 패키지다.

도메인 패키지가 source 해석과 정규화를 맡고, jobs 패키지는 그것을 실행 가능한 job handler로 묶어 저장소와 실행 기록에 연결한다.

## 책임

- 수집·cache warming·maintenance use-case를 실행한다.
- `job_runs`와 scheduler status에 실행 결과를 남긴다.
- CLI와 scheduler container에서 실제 provider, repository, cache writer를 조립한다.
- 순수 scheduler engine과 제품 job handler의 경계를 같은 패키지 안에서 분리한다.

## 하지 않는 일

- source parser 의미를 새로 정의하지 않는다. parser와 provider-independent DTO는 해당 도메인 패키지에 둔다.
- 화면 read model을 직접 소유하지 않는다. 화면 조회 경계는 web/application service 쪽에서 관리한다.
- scheduler engine 안쪽에 도메인, provider, DB, Redis/Valkey 구현을 넣지 않는다.

## 디렉터리

- `src/scheduler/`: `SchedulerJob` 실행 엔진과 일반 계약. 외부 패키지와 도메인 handler를 모른다.
- `src/scheduler-adapters/`: scheduler 계약을 PostgreSQL 같은 인프라로 구현하는 adapter.
- `src/job-handlers/`: 도메인 use-case를 실제 job 실행 단위로 처리하는 handler.
- `src/job-handlers/create-scheduler-jobs.ts`: handler를 `SchedulerJob[]`로 감싸는 scheduler job 조립 경계.
- `src/cli/`: env, provider, repository, cache writer를 실제 구현으로 조립하는 entrypoint.

## 새 Job 추가

1. source 해석이나 정규화 계약이 필요하면 먼저 도메인 패키지에 둔다.
2. 저장·실행 기록·재시도 단위가 필요하면 `src/job-handlers/<domain>/`에 handler를 둔다.
3. scheduler로 자동 실행해야 하면 `src/job-handlers/create-scheduler-jobs.ts`에서 `SchedulerJob`으로 감싼다.
4. 실제 provider/repository/cache 구현체 생성은 `src/cli/` entrypoint에서 끝낸다.
5. handler가 구현체의 메서드 일부만 필요하면 concrete class 타입 대신 최소 인터페이스를 받는다.
