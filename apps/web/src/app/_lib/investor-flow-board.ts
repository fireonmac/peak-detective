import {
  DrizzleInvestorFlowObservationRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import {
  createInvestorFlowBoardFailure,
  createInvestorFlowBoardService,
  type InvestorFlowBoard,
  type InvestorFlowMarket,
  type InvestorFlowPeriod,
} from "@peak-detective/investor-flows";

export async function getStoredInvestorFlowBoard({
  market = "KOSPI",
  offset = 0,
  period = "daily",
}: {
  market?: InvestorFlowMarket;
  offset?: number;
  period?: InvestorFlowPeriod;
} = {}): Promise<InvestorFlowBoard> {
  let pool: ReturnType<typeof createPool> | null = null;

  try {
    pool = createPool();
    const service = createInvestorFlowBoardService(
      new DrizzleInvestorFlowObservationRepository(createDbClient(pool)),
    );

    return await service.getInvestorFlowBoard({ market, offset, period });
  } catch (error) {
    return createInvestorFlowBoardFailure(error, { market, offset, period });
  } finally {
    await pool?.end();
  }
}
