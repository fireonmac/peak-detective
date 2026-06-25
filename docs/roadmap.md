# @roadmap — 진행 상태와 방향

이 문서는 **현재 상태, 마일스톤 순서, 다음 투자 범위, 확장 Gate**의 정본입니다. 세부 작업은 [실행 계획](plans/README.md), 작업 방식과 완료 기준은 [@playbook](playbook.md)을 따릅니다.

## 현재 상태

| 항목 | 상태 |
|---|---|
| 현재 Phase | Phase 3 — 첫 데이터 세로 슬라이스 보강 |
| 현재 목표 | Phase 3 PR 전 수집 안정성 보강 |
| 활성 계획 | [Phase 3 수집 안정성 보강](plans/active/2026-06-25-phase-3-ingestion-hardening.md) |
| 대기 계획 | [Phase 4 디자인 기반](plans/pending/phase-4-design-foundation.md) |
| 마지막 완료 작업 | [Phase 3 첫 데이터 세로 슬라이스](plans/completed/2026-06-25-phase-3-first-data-vertical-slice.md) |
| 차단 사항 | 없음 |
| 다음 작업 | Phase 3 hardening 검증 후 PR 갱신 |

상태는 실제 검증 결과가 있을 때만 변경합니다.

## Now / Next / Later

### Now

- Phase 3 보강: 수집 실패 감사 기록과 저장 원자성 보강

### Next

- Phase 4: 디자인 기반. Phase 3 PR 통합 전까지 [pending](plans/pending/phase-4-design-foundation.md)에 둔다.

### Later

- Phase 4~6: 디자인 시스템, 다중 지표, 점수, 차트와 사건일지
- Phase 7~8: PWA, 관심 종목과 Web Push
- Phase 9~10: 품질·운영·보안, 배포와 공개
- Phase 11: 8주 제품 검증과 다음 투자 판단

미착수 단계의 상세 후보는 [backlog](plans/backlog.md)에 보존하며, 계획은 있으나 선행 조건 때문에 시작하지 않는 작업은 `plans/pending/`에 둡니다. 실제로 시작할 때만 독립 실행 계획을 `plans/active/`로 승격합니다.

## 마일스톤

| 마일스톤 | 결과 | 다음 단계 허용 조건 |
|---|---|---|
| M0 범위 확정 | 기준선 계약과 첫 시그니처 과열 단서 정의 | provider 독립 계약·대표 샘플·해석 기준 확보 |
| M1 개발 기반 | PNPM workspace와 Next.js 실행 | 새 환경에서 build 성공 |
| M2 데이터 기반 | PostgreSQL, Drizzle, Repository | 실제 DB integration test |
| M3 세로 슬라이스 | 기준선과 첫 과열 단서의 외부 데이터부터 RSC 카드까지 | 실패·재실행·반응형 검증 |
| M4 Web MVP | 다중 지표, 점수, 차트, 사건일지 | 설명 가능성·접근성 검증 |
| M5 PWA | 설치, 오프라인, 업데이트 | 플랫폼별 수동 검증 |
| M6 관심 종목·Push | 조건 기반 알림 | 중복 방지·deep link 검증 |
| M7 출시 | 자동 수집과 운영 가능 | smoke test와 rollback 문서 |
| M8 제품 검증 | 8주 사용 데이터와 인터뷰 | 확장·수정·중단 판단 |

## 장기 확장 Gate

다음 조건을 만족하기 전에는 구현하지 않습니다.

| 확장 | 진입 조건 |
|---|---|
| 커뮤니티 | 데이터 제품의 반복 방문, 정기적 자발 제보, 신고·삭제·제재와 결과 복기 준비 |
| Hono API | 다중 클라이언트, 독립 배포 또는 공유 HTTP 계약 필요 |
| Turborepo | 독립 앱 둘 이상, 측정된 CI 중복 또는 복잡한 작업 순서 |
| React Native | 높은 모바일 비중, PWA 병목, 네이티브 가치와 유지 여력 확인 |

## 상태 갱신 규칙

1. 현재 상태에는 하나의 주 활성 제품 계획만 연결합니다.
2. 큰 작업은 `plans/active`, 선행 조건 대기 작업은 `plans/pending`, 완료된 계획은 `plans/completed`에서 관리합니다.
3. 완료는 [@playbook의 완료 정의](playbook.md#공통-완료-정의)를 통과한 뒤 기록합니다.
4. 다음 Phase 계획은 이전 Phase PR이 통합되기 전까지 `pending`에 두며, 현재 Phase처럼 표현하지 않습니다.
5. 제품·기술 방향 변경은 먼저 [@decisions](decisions.md)에 근거를 남깁니다.
6. 상세 체크와 검증 기록을 이 문서에 복사하지 않습니다.
