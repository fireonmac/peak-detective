---
id: opendart-web-read-path
phase: 5
status: pending
created: 2026-07-09
---

# Phase 5 — OpenDART Web Read Path

## 배경

OpenDART 임원·주요주주 소유보고는 `insider-trades:ingest-opendart-elestock` scheduler job으로 PostgreSQL에 저장할 수 있게 됐다. 그러나 `/insider-trades` 한국 반도체 탭은 아직 화면 요청 중 OpenDART `elestock.json`을 직접 호출하고 15분 process cache로 완충한다.

공개 배포 전에는 웹 요청 경계에서 외부 API 호출을 제거하고, 화면은 scheduler가 저장한 마지막 정상 데이터를 읽어야 한다.

## 목표

`/insider-trades` 한국 반도체 탭을 OpenDART request-time 호출에서 PostgreSQL read path로 전환한다.

## 범위

- 한국 반도체 탭이 `source_filings` / `insider_transactions`의 `opendart-elestock` row를 읽도록 전환
- 기존 board row 표현과 summary 의미를 가능한 유지
- OpenDART API key를 web runtime 필수값에서 제거
- request-time 15분 process cache 제거 또는 DB read cache로 축소
- 관련 README와 operations 문서 갱신
- web read path 테스트 추가·수정

## 변경 금지 범위

- OpenDART 수집 job cadence 변경
- DB schema migration
- 한국 반도체 universe 확장
- SEC 탭 의미 변경
- UI 디자인 개편

## Acceptance

- [ ] `/insider-trades` 한국 탭 production request path가 OpenDART 외부 API를 직접 호출하지 않는다.
- [ ] 한국 탭은 `opendart-elestock` source로 저장된 DB row를 읽어 기존 board row에 매핑한다.
- [ ] 저장 데이터가 없거나 오래된 경우 화면 상태가 명확히 표현된다.
- [ ] web runtime에서 `OPENDART_API_KEY`가 필요하지 않다.
- [ ] 관련 테스트는 network stub 없이 DB/read repository 경계로 검증한다.
