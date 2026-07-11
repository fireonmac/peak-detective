# `/hormuz-live`

`호르무즈 해협 실시간` route는 AIS 관측 기반 1~2분 지연 선박 흐름을 보여주는 실험 surface다.

## V0 범위

- Valkey/Redis에 저장된 latest snapshot만 읽는다.
- 사용자 요청 중 외부 AIS API를 직접 호출하지 않는다.
- cache가 비어 있거나 읽기에 실패하면 fixture fallback 없이 `missing` 상태를 보여준다.
- 지도와 선박 흐름 요약을 함께 보여준다.
- Brent/WTI/OVX/EIA 같은 공통 시장·에너지 지표 수집은 이 route의 V0 범위가 아니다.

## 상태 표현

- `fresh`: 최신 AIS 관측이 3분 이내다.
- `delayed`: 마지막 정상 snapshot을 보여주지만 새 관측이 늦다.
- `stale`: 오래된 snapshot이므로 label과 문장으로 강조한다.
- `missing`: 아직 표시할 snapshot이 없다.
- `failed`: 최근 수집 실패가 있고 마지막 정상 snapshot 유지 여부를 표시한다.

AIS는 꺼짐, 지연, 스푸핑, 누락이 가능하므로 화면에서 통행 안전, 봉쇄, 군사 상황을 단정하지 않는다.

## Polling

클라이언트는 TanStack Query로 `/api/hormuz-live/snapshot`을 polling한다.

- `refetchInterval: 90_000`
- `staleTime: 90_000`
- `refetchIntervalInBackground: false`

API route는 외부 source를 호출하지 않고 저장된 latest snapshot cache만 반환해야 한다. cache key 기본값은 `hormuz-live:latest-snapshot:v1`이다.

## Map Labels

기본 지도는 OpenStreetMap public raster tile을 사용한다. 이 tile은 지역별 원문 지명을 포함하므로 호르무즈 해협 주변에서는 아랍어·페르시아어 표기가 보일 수 있다.

V0는 별도 유료 key나 tile proxy 없이 지도 위에 route-owned 한국어 지명 label overlay를 얹는다. 지도 전체 label 언어를 완전히 바꾸려면 MapTiler, Tracestrack 같은 language-aware tile provider 또는 MapLibre/vector tile 전환을 별도 작업으로 검토한다.
