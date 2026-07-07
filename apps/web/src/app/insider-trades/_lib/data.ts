import {
  SecEdgarFilingProvider,
  createInsiderSaleBoardService,
  createOpenDartElestockBoardService,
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

  const now = Date.now();
  const cacheKey = boardCacheKey(theme);
  const cached = insiderBoardCache.get(cacheKey);
  if (cached !== undefined && cached.expiresAt > now) {
    return cached.value;
  }

  const service =
    theme.source === "dart"
      ? createOpenDartElestockBoardService({
          apiKey: process.env.OPENDART_API_KEY,
          issuers: theme.issuers.map(toDartIssuer),
          maxRows: 50,
        })
      : createInsiderSaleBoardService(
          new SecEdgarFilingProvider({
            issuers: theme.issuers,
            maxFilingsPerIssuer: 8,
            userAgent: process.env.SEC_USER_AGENT,
          }),
        );
  const value = await service.getInsiderSaleBoard();
  insiderBoardCache.set(cacheKey, {
    expiresAt: now + insiderBoardCacheTtlMs,
    value,
  });
  return value;
}

function boardCacheKey(theme: ThemeTab): string {
  return `${theme.id}:${theme.issuers.map((issuer) => issuer.symbol).join(",")}`;
}
