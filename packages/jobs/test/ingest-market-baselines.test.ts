import type {
  IndicatorObservation,
  IndicatorObservationRepository,
  JobRun,
  JobRunRepository,
  StartJobRunInput,
  FinishJobRunInput,
  UpsertIndicatorObservationInput,
} from "@peak-detective/core";
import { expect, test } from "vitest";
import { FixtureMarketBaselineProviderClient } from "../src/job-handlers/market-baselines/fixture-provider.js";
import { ingestMarketBaselines } from "../src/job-handlers/market-baselines/ingest-market-baselines.js";

test("ingest-market-baselines records partial success when one baseline fails", async () => {
  const observationRepository = new InMemoryIndicatorObservationRepository();
  const jobRunRepository = new InMemoryJobRunRepository();
  const providerClient = new FixtureMarketBaselineProviderClient({
    "bitcoin-usd": {
      symbol: "BTC/USD",
      timestamp: 1782335400,
      close: "64210.12000",
    },
    "gold-usd": {},
  });

  const summary = await ingestMarketBaselines(
    {
      observationRepository,
      jobRunRepository,
      providerClient,
      now: () => new Date("2026-06-24T21:10:00.000Z"),
    },
    {
      mappings: [
        {
          provider: "twelve-data",
          baselineId: "bitcoin-usd",
          providerSymbol: "BTC/USD",
          endpoint: "quote",
        },
        {
          provider: "twelve-data",
          baselineId: "gold-usd",
          providerSymbol: "XAU/USD",
          endpoint: "quote",
        },
      ],
    },
  );

  expect(summary).toMatchObject({
    status: "partial",
    attemptedCount: 2,
    processedCount: 1,
    failureCount: 1,
    failures: [
      {
        baselineId: "gold-usd",
        reason: "empty_response",
      },
    ],
  });
  expect(observationRepository.observations).toHaveLength(1);
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    status: "partial",
    processedCount: 1,
    metadata: {
      providers: ["twelve-data"],
      attemptedCount: 2,
      failureCount: 1,
    },
  });
});

test("ingest-market-baselines records failure when no baseline is stored", async () => {
  const observationRepository = new InMemoryIndicatorObservationRepository();
  const jobRunRepository = new InMemoryJobRunRepository();
  const providerClient = new FixtureMarketBaselineProviderClient({
    "bitcoin-usd": {},
  });

  const summary = await ingestMarketBaselines(
    {
      observationRepository,
      jobRunRepository,
      providerClient,
      now: () => new Date("2026-06-24T21:10:00.000Z"),
    },
    {
      mappings: [
        {
          provider: "twelve-data",
          baselineId: "bitcoin-usd",
          providerSymbol: "BTC/USD",
          endpoint: "quote",
        },
      ],
    },
  );

  expect(summary).toMatchObject({
    status: "failed",
    attemptedCount: 1,
    processedCount: 0,
    failureCount: 1,
  });
  expect(observationRepository.observations).toHaveLength(0);
  expect(jobRunRepository.finishedRuns[0]?.status).toBe("failed");
});

class InMemoryIndicatorObservationRepository implements IndicatorObservationRepository {
  readonly observations: IndicatorObservation[] = [];

  async upsertIndicatorObservation(input: UpsertIndicatorObservationInput): Promise<IndicatorObservation> {
    const existing = this.observations.find(
      (observation) =>
        observation.source === input.source &&
        observation.observedAt.getTime() === input.observedAt.getTime() &&
        observation.sourceMetadata.baselineId === input.instrument.symbol,
    );

    if (existing !== undefined) {
      existing.rawValue = input.rawValue;
      existing.status = input.status;
      existing.sourceMetadata = input.sourceMetadata ?? {};
      return existing;
    }

    const observation = {
      id: `observation-${this.observations.length + 1}`,
      instrumentId: input.instrument.symbol,
      definitionId: input.definition.key,
      observedAt: input.observedAt,
      storedAt: new Date("2026-06-24T21:10:00.000Z"),
      source: input.source,
      rawValue: input.rawValue,
      normalizedScore: input.normalizedScore ?? null,
      status: input.status,
      sourceMetadata: input.sourceMetadata ?? {},
    } satisfies IndicatorObservation;

    this.observations.push(observation);
    return observation;
  }

  async findLatestIndicatorObservation(): Promise<IndicatorObservation | null> {
    return this.observations.at(-1) ?? null;
  }

  async findIndicatorObservationsInRange(): Promise<IndicatorObservation[]> {
    return this.observations;
  }
}

class InMemoryJobRunRepository implements JobRunRepository {
  readonly finishedRuns: JobRun[] = [];
  private currentRun: JobRun | null = null;

  async startJobRun(input: StartJobRunInput): Promise<JobRun> {
    this.currentRun = {
      id: "job-run-1",
      kind: input.kind,
      target: input.target ?? null,
      scheduledFor: input.scheduledFor ?? null,
      startedAt: new Date("2026-06-24T21:10:00.000Z"),
      finishedAt: null,
      status: "running",
      processedCount: 0,
      errorSummary: null,
      metadata: input.metadata ?? {},
    };

    return this.currentRun;
  }

  async finishJobRun(input: FinishJobRunInput): Promise<JobRun> {
    if (this.currentRun === null) {
      throw new Error("No running job");
    }

    const finished = {
      ...this.currentRun,
      finishedAt: input.finishedAt ?? new Date("2026-06-24T21:10:00.000Z"),
      status: input.status,
      processedCount: input.processedCount,
      errorSummary: input.errorSummary ?? null,
      metadata: input.metadata ?? {},
    } satisfies JobRun;

    this.finishedRuns.push(finished);
    return finished;
  }
}
