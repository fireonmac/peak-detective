import type {
  InvestorFlowLatestObservationDateQuery,
  InvestorFlowObservation,
  InvestorFlowObservationRangeQuery,
  InvestorFlowObservationRepository,
  UpsertInvestorFlowObservationInput,
} from "@peak-detective/core";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import type { DbClient } from "../connection.ts";
import { investorFlowObservations } from "../schema.ts";

export class DrizzleInvestorFlowObservationRepository implements InvestorFlowObservationRepository {
  constructor(private readonly db: DbClient) {}

  async upsertInvestorFlowObservations(
    inputs: UpsertInvestorFlowObservationInput[],
  ): Promise<InvestorFlowObservation[]> {
    const observations: InvestorFlowObservation[] = [];

    for (const input of inputs) {
      const [row] = await this.db
        .insert(investorFlowObservations)
        .values({
          market: input.market,
          observedOn: input.observedOn,
          investorType: input.investorType,
          source: input.source,
          buyAmountKrw: input.buyAmountKrw,
          sellAmountKrw: input.sellAmountKrw,
          netBuyAmountKrw: input.netBuyAmountKrw,
          status: input.status,
          sourceUrl: input.sourceUrl ?? null,
          sourceMetadata: input.sourceMetadata ?? {},
          receivedAt: input.receivedAt,
        })
        .onConflictDoUpdate({
          target: [
            investorFlowObservations.market,
            investorFlowObservations.observedOn,
            investorFlowObservations.investorType,
            investorFlowObservations.source,
          ],
          set: {
            buyAmountKrw: input.buyAmountKrw,
            sellAmountKrw: input.sellAmountKrw,
            netBuyAmountKrw: input.netBuyAmountKrw,
            status: input.status,
            sourceUrl: input.sourceUrl ?? null,
            sourceMetadata: input.sourceMetadata ?? {},
            receivedAt: input.receivedAt,
            updatedAt: new Date(),
          },
        })
        .returning();

      observations.push(toCoreInvestorFlowObservation(row));
    }

    return observations;
  }

  async findInvestorFlowObservationsInRange(
    query: InvestorFlowObservationRangeQuery,
  ): Promise<InvestorFlowObservation[]> {
    const filters = [
      eq(investorFlowObservations.market, query.market),
      gte(investorFlowObservations.observedOn, query.from),
      lte(investorFlowObservations.observedOn, query.to),
    ];

    if (query.source !== undefined) {
      filters.push(eq(investorFlowObservations.source, query.source));
    }

    const rows = await this.db
      .select()
      .from(investorFlowObservations)
      .where(and(...filters))
      .orderBy(
        asc(investorFlowObservations.observedOn),
        asc(investorFlowObservations.investorType),
      );

    return rows.map(toCoreInvestorFlowObservation);
  }

  async findLatestInvestorFlowObservationDate(
    query: InvestorFlowLatestObservationDateQuery,
  ): Promise<Date | null> {
    const filters = [
      eq(investorFlowObservations.market, query.market),
      lte(investorFlowObservations.observedOn, query.to),
    ];

    if (query.source !== undefined) {
      filters.push(eq(investorFlowObservations.source, query.source));
    }

    const [row] = await this.db
      .select({ observedOn: investorFlowObservations.observedOn })
      .from(investorFlowObservations)
      .where(and(...filters))
      .orderBy(desc(investorFlowObservations.observedOn))
      .limit(1);

    return row?.observedOn ?? null;
  }
}

function toCoreInvestorFlowObservation(
  row: typeof investorFlowObservations.$inferSelect,
): InvestorFlowObservation {
  return {
    id: row.id,
    market: row.market === "KOSDAQ" ? "KOSDAQ" : "KOSPI",
    observedOn: row.observedOn,
    investorType: row.investorType,
    source: row.source,
    buyAmountKrw: row.buyAmountKrw,
    sellAmountKrw: row.sellAmountKrw,
    netBuyAmountKrw: row.netBuyAmountKrw,
    status: row.status,
    sourceUrl: row.sourceUrl,
    sourceMetadata: row.sourceMetadata as Record<string, unknown>,
    receivedAt: row.receivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
