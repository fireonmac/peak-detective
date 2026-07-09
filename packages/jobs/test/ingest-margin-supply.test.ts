import type {
  IndicatorObservation,
  IndicatorObservationRepository,
  IndicatorObservationRangeQuery,
  JobRun,
  JobRunRepository,
  StartJobRunInput,
  FinishJobRunInput,
  UpsertIndicatorObservationInput,
} from "@peak-detective/core";
import { expect, test } from "vitest";
import { ingestMarginSupply, type MarginSupplyLeverageProvider } from "../src/job-handlers/margin-supply/ingest-margin-supply.js";

test("ingest-margin-supply stores FreeSIS leverage observations", async () => {
  const observationRepository = new InMemoryIndicatorObservationRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestMarginSupply({
    observationRepository,
    jobRunRepository,
    provider: new FixtureMarginSupplyProvider(),
    now: () => new Date("2026-06-26T00:00:00.000Z"),
  });

  expect(summary).toMatchObject({
    status: "succeeded",
    market: "KOSPI",
    processedCount: 3,
    observedDateCount: 1,
  });
  expect(observationRepository.observations.map((observation) => observation.rawValue)).toEqual([
    "29389.386",
    "2068.789",
    "47.653",
  ]);
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    status: "succeeded",
    processedCount: 3,
    metadata: {
      observedDateCount: 1,
      processedCount: 3,
    },
  });
});

class FixtureMarginSupplyProvider implements MarginSupplyLeverageProvider {
  async fetchLeveragePoints() {
    return {
      source: {
        provider: "kofia-freesis-test",
        providerLabel: "FreeSIS",
        sourceUrl: "https://freesis.kofia.or.kr/",
        observedAt: "2026-06-25",
        receivedAt: "2026-06-26T00:00:00.000Z",
        status: "live" as const,
      },
      points: [
        {
          observedAt: "2026-06-25",
          creditBalanceBillionKrw: 29389.386,
          receivableBalanceBillionKrw: 2068.789,
          forcedSaleAmountBillionKrw: 47.653,
        },
      ],
    };
  }
}

class InMemoryIndicatorObservationRepository implements IndicatorObservationRepository {
  readonly observations: IndicatorObservation[] = [];

  async upsertIndicatorObservation(input: UpsertIndicatorObservationInput): Promise<IndicatorObservation> {
    const observation = {
      id: `observation-${this.observations.length + 1}`,
      instrumentId: input.instrument.symbol,
      definitionId: input.definition.key,
      observedAt: input.observedAt,
      storedAt: new Date("2026-06-26T00:00:00.000Z"),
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

  async findIndicatorObservationsInRange(
    _query: IndicatorObservationRangeQuery,
  ): Promise<IndicatorObservation[]> {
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
      startedAt: new Date("2026-06-26T00:00:00.000Z"),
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
      finishedAt: input.finishedAt ?? new Date("2026-06-26T00:00:00.000Z"),
      status: input.status,
      processedCount: input.processedCount,
      errorSummary: input.errorSummary ?? null,
      metadata: input.metadata ?? {},
    } satisfies JobRun;

    this.finishedRuns.push(finished);
    return finished;
  }
}
