# 진행 상태와 방향

이 문서는 **현재 상태, 마일스톤 순서, 다음 투자 범위, 확장 Gate**의 정본입니다.

## 현재 상태

| 항목 | 상태 |
|---|---|
| 현재 Phase | Phase 5 |
| 현재 목표 | Market Strip Redis Warm Cache V1, 책임 분리, Zod contract foundation 완료 후 다음 작업 선택 |
| 활성 계획 | 없음 |
| 대기 계획 | [Phase 5 Local Production Compose V0](pending/2026-07-09-local-production-compose-v0.md) |
| 마지막 완료 작업 | [Phase 5 Zod Contract Foundation](completed/2026-07-09-zod-contract-foundation.md) |
| 차단 사항 | 없음 |
| 다음 작업 | Phase 5 Local Production Compose V0 착수 여부 확인 |

상태는 실제 검증 결과가 있을 때만 변경합니다.

## Now / Next / Later

### Now

- Phase 5: Market Strip Redis Warm Cache V1, 책임 분리, Zod contract foundation 완료

### Next

- Phase 5: Local Production Compose V0

### Later

- Phase 5: [Zod Source Parser Hardening](pending/2026-07-09-zod-source-parser-hardening.md)
- Phase 5: [수급 손바뀜 V0](pending/phase-5-investor-flow-v0.md) 재표시 권한과 source Gate 재검토
- Phase 4~6: 디자인 시스템, 경제 이해도 기반 최소 지표, 필요성이 확인된 점수·차트
- Phase 7~8: PWA, 관심 종목과 Web Push
- Phase 9~10: 품질·운영·보안, 배포와 공개
- Phase 11: 8주 제품 검증과 다음 투자 판단

작업 단위 후보는 `pending/`의 독립 문서로 보존합니다. `roadmap.md`는 전체 pending 목록이 아니라 next-up 하나만 현재 상태에 연결합니다. 아직 작업 단위가 되지 않은 넓은 후보는 Later에 짧게 남깁니다. 실행 계획 lifecycle은 [plan README](README.md)를 따릅니다.

## 마일스톤

| 마일스톤 | 결과 | 다음 단계 허용 조건 |
|---|---|---|
| M0 범위 확정 | 기준선 계약과 첫 시그니처 과열 단서 정의 | provider 독립 계약·대표 샘플·해석 기준 확보 |
| M1 개발 기반 | PNPM workspace와 Next.js 실행 | 새 환경에서 build 성공 |
| M2 데이터 기반 | PostgreSQL, Drizzle, Repository | 실제 DB integration test |
| M3 세로 슬라이스 | 기준선과 첫 과열 단서의 외부 데이터부터 RSC 카드까지 | 실패·재실행·반응형 검증 |
| M4 Web MVP | 이해 가능한 시장 단서, 승인된 최소 지표, 필요성이 확인된 점수·차트 | 설명 가능성·접근성 검증 |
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
2. 큰 작업은 `plans/active`, 시작 전 작업 단위 후보는 `plans/pending`, 완료된 계획은 `plans/completed`에서 관리합니다.
3. `대기 계획`에는 next-up pending 하나만 연결합니다. 전체 후보 목록은 Later 요약이나 각 pending 문서에서 확인합니다.
4. 완료는 [완료 정의](../agent/playbook.md#공통-완료-정의)를 통과한 뒤 기록합니다.
5. 실행 계획 lifecycle은 [plan README](README.md)를 따릅니다.
6. 제품 방향 변경은 [제품 결정 기록](../product/decisions.md), 개발 구조 변경은 [개발 결정 기록](../development/decisions.md)에 근거를 남깁니다.
7. 상세 체크와 검증 기록을 이 문서에 복사하지 않습니다.
