# `@peak-detective/hormuz-live`

Hormuz live AIS contracts and normalization helpers.

This package owns provider-independent DTOs for the `/hormuz-live` surface. It does not call external AIS providers, connect to PostgreSQL, or know about React.

## Responsibilities

- Public `HormuzLiveSnapshot` and vessel observation schemas
- Fixture snapshot generation for local/test only
- Snapshot summary helpers shared by web and jobs

External provider adapters and storage orchestration should call into this package, not the other way around.
