import {
  DrizzleInsiderTransactionRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import {
  createOpenDartElestockBoardService,
  createStoredInsiderSaleBoardFailure,
  createStoredInsiderSaleBoardService,
  type InsiderSaleBoard,
} from "@peak-detective/insider-trades";
import { toDartIssuer, type ThemeTab } from "./config.ts";
import { createTestInsiderBoardService } from "./test-fixtures.ts";

const insiderBoardCacheTtlMs = 15 * 60 * 1000;

const insiderBoardCache = new Map<
  string,
  {
    expiresAt: number;
    value: InsiderSaleBoard;
  }
>();

export async function getInsiderSaleBoard(theme: ThemeTab): Promise<InsiderSaleBoard> {
  if (process.env.NODE_ENV === "test") {
    return createTestInsiderBoardService(theme).getInsiderSaleBoard();
  }

  if (theme.source === "sec") {
    return getStoredSecInsiderSaleBoard(theme);
  }

  return getCachedDartInsiderSaleBoard(theme);
}

async function getCachedDartInsiderSaleBoard(theme: ThemeTab): Promise<InsiderSaleBoard> {
  const now = Date.now();
  const cacheKey = boardCacheKey(theme);
  const cached = insiderBoardCache.get(cacheKey);
  if (cached !== undefined && cached.expiresAt > now) {
    return cached.value;
  }

  const service = createOpenDartElestockBoardService({
    apiKey: process.env.OPENDART_API_KEY,
    issuers: theme.issuers.map(toDartIssuer),
    maxRows: 50,
  });
  const value = await service.getInsiderSaleBoard();
  insiderBoardCache.set(cacheKey, {
    expiresAt: now + insiderBoardCacheTtlMs,
    value,
  });
  return value;
}

async function getStoredSecInsiderSaleBoard(theme: ThemeTab): Promise<InsiderSaleBoard> {
  let pool: ReturnType<typeof createPool> | null = null;

  try {
    pool = createPool();
    const service = createStoredInsiderSaleBoardService(
      new DrizzleInsiderTransactionRepository(createDbClient(pool)),
      {
        issuers: theme.issuers,
        maxRows: 50,
      },
    );

    return await service.getInsiderSaleBoard();
  } catch (error) {
    return createStoredInsiderSaleBoardFailure(error);
  } finally {
    await pool?.end();
  }
}

function boardCacheKey(theme: ThemeTab): string {
  return `${theme.id}:${theme.issuers.map((issuer) => issuer.symbol).join(",")}`;
}
