import {
  DrizzleInvestorFlowObservationRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import {
  createInvestorFlowBoardFailure,
  createInvestorFlowBoardService,
  type InvestorFlowBoard,
  type InvestorFlowPeriod,
} from "@peak-detective/investor-flows";

export async function getStoredInvestorFlowBoard({
  offset = 0,
  period = "daily",
}: {
  offset?: number;
  period?: InvestorFlowPeriod;
} = {}): Promise<InvestorFlowBoard> {
  let pool: ReturnType<typeof createPool> | null = null;

  try {
    pool = createPool();
    const service = createInvestorFlowBoardService(
      new DrizzleInvestorFlowObservationRepository(createDbClient(pool)),
    );

    return await service.getInvestorFlowBoard({ offset, period });
  } catch (error) {
    return createInvestorFlowBoardFailure(error, { offset, period });
  } finally {
    await pool?.end();
  }
}
