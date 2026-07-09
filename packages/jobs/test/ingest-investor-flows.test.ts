import type {
  FinishJobRunInput,
  InvestorFlowLatestObservationDateQuery,
  InvestorFlowObservation,
  InvestorFlowObservationRangeQuery,
  InvestorFlowObservationRepository,
  JobRun,
  JobRunRepository,
  StartJobRunInput,
  UpsertInvestorFlowObservationInput,
} from "@peak-detective/core";
import { expect, test } from "vitest";
import { FixtureInvestorFlowProviderClient } from "../src/job-handlers/investor-flows/fixture-provider.js";
import { ingestInvestorFlows } from "../src/job-handlers/investor-flows/ingest-investor-flows.js";

test("ingest-investor-flows stores fixture observations and records job metadata", async () => {
  const investorFlowObservationRepository = new InMemoryInvestorFlowObservationRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestInvestorFlows(
    {
      investorFlowObservationRepository,
      jobRunRepository,
      providerClient: new FixtureInvestorFlowProviderClient(),
      now: () => new Date("2026-07-09T01:00:00.000Z"),
    },
    {
      market: "KOSPI",
      from: new Date("2026-07-01T00:00:00.000Z"),
      to: new Date("2026-07-08T00:00:00.000Z"),
    },
  );

  expect(summary).toMatchObject({
    status: "succeeded",
    market: "KOSPI",
    from: "2026-07-01",
    to: "2026-07-08",
    processedCount: 8,
    requestCount: 0,
  });
  expect(investorFlowObservationRepository.observations).toHaveLength(8);
  expect(investorFlowObservationRepository.observations[0]).toMatchObject({
    market: "KOSPI",
    investorType: "individual",
    buyAmountKrw: "10000",
    sellAmountKrw: "9000",
    netBuyAmountKrw: "1000",
  });
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    status: "succeeded",
    processedCount: 8,
    metadata: {
      market: "KOSPI",
      requestCount: 0,
      processedCount: 8,
      observedDateCount: 2,
    },
  });
});

test("ingest-investor-flows stores KOSDAQ fixture observations with market metadata", async () => {
  const investorFlowObservationRepository = new InMemoryInvestorFlowObservationRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestInvestorFlows(
    {
      investorFlowObservationRepository,
      jobRunRepository,
      providerClient: new FixtureInvestorFlowProviderClient(),
      now: () => new Date("2026-07-09T01:00:00.000Z"),
    },
    {
      market: "KOSDAQ",
      from: new Date("2026-07-01T00:00:00.000Z"),
      to: new Date("2026-07-08T00:00:00.000Z"),
    },
  );

  expect(summary).toMatchObject({
    status: "succeeded",
    market: "KOSDAQ",
    processedCount: 8,
  });
  expect(investorFlowObservationRepository.observations[0]).toMatchObject({
    market: "KOSDAQ",
    sourceUrl: "fixture://investor-flows/kosdaq",
    sourceMetadata: {
      market: "KOSDAQ",
    },
  });
  expect(jobRunRepository.finishedRuns[0]?.metadata).toMatchObject({
    market: "KOSDAQ",
    processedCount: 8,
  });
});

class InMemoryInvestorFlowObservationRepository implements InvestorFlowObservationRepository {
  readonly observations: InvestorFlowObservation[] = [];

  async upsertInvestorFlowObservations(
    inputs: UpsertInvestorFlowObservationInput[],
  ): Promise<InvestorFlowObservation[]> {
    const stored = inputs.map((input, index) => {
      const existing = this.observations.find(
        (observation) =>
          observation.market === input.market &&
          observation.observedOn.getTime() === input.observedOn.getTime() &&
          observation.investorType === input.investorType &&
          observation.source === input.source,
      );

      if (existing !== undefined) {
        Object.assign(existing, input, { updatedAt: new Date("2026-07-09T01:00:00.000Z") });
        return existing;
      }

      const created = {
        id: `investor-flow-${index + 1}`,
        ...input,
        sourceUrl: input.sourceUrl ?? null,
        sourceMetadata: input.sourceMetadata ?? {},
        createdAt: new Date("2026-07-09T01:00:00.000Z"),
        updatedAt: new Date("2026-07-09T01:00:00.000Z"),
      } satisfies InvestorFlowObservation;
      this.observations.push(created);
      return created;
    });

    return stored;
  }

  async findInvestorFlowObservationsInRange(
    query: InvestorFlowObservationRangeQuery,
  ): Promise<InvestorFlowObservation[]> {
    return this.observations.filter(
      (observation) =>
        observation.market === query.market &&
        observation.observedOn >= query.from &&
        observation.observedOn <= query.to &&
        (query.source === undefined || observation.source === query.source),
    );
  }

  async findLatestInvestorFlowObservationDate(
    query: InvestorFlowLatestObservationDateQuery,
  ): Promise<Date | null> {
    return (
      this.observations
        .filter(
          (observation) =>
            observation.market === query.market &&
            observation.observedOn <= query.to &&
            (query.source === undefined || observation.source === query.source),
        )
        .sort((left, right) => right.observedOn.getTime() - left.observedOn.getTime())[0]
        ?.observedOn ?? null
    );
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
      startedAt: new Date("2026-07-09T01:00:00.000Z"),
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
      finishedAt: input.finishedAt ?? new Date("2026-07-09T01:00:00.000Z"),
      status: input.status,
      processedCount: input.processedCount,
      errorSummary: input.errorSummary ?? null,
      metadata: input.metadata ?? {},
    } satisfies JobRun;

    this.finishedRuns.push(finished);
    return finished;
  }
}
