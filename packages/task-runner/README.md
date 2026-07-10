# @peak-detective/task-runner

Sequential and bounded task execution primitives shared by ingestion boundaries.

This package is intentionally small. It contains domain-independent helpers for sequential and bounded task execution, but it must not become a generic `utils` bucket.

## Current Scope

- Sequential task execution with delay, timeout, AbortSignal, max item limits, and partial failure results.

## Boundaries

- Does not depend on React, Next.js, Drizzle, or product domain packages.
- Does not own source-specific parsing, display formatting, or business status decisions.
- Does not own env parsing, durable queues, worker pools, or pg-boss adapters.
