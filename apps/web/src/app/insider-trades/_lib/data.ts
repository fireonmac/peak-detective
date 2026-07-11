import {
  DrizzleInsiderTransactionRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import {
  createStoredInsiderSaleBoardFailure,
  createStoredInsiderSaleBoardService,
  openDartElestockSource,
  secEdgarSource,
  type InsiderSaleBoard,
  type StoredInsiderSaleBoardServiceOptions,
} from "@peak-detective/insider-trades";
import type { ThemeTab } from "./config.ts";
import { createTestInsiderBoardService } from "./test-fixtures.ts";

const insiderBoardWindowDays = 365;

export async function getInsiderSaleBoard(theme: ThemeTab): Promise<InsiderSaleBoard> {
  if (process.env.NODE_ENV === "test") {
    return createTestInsiderBoardService(theme).getInsiderSaleBoard();
  }

  if (theme.source === "sec") {
    return getStoredSecInsiderSaleBoard(theme);
  }

  return getStoredDartInsiderSaleBoard(theme);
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
        source: secEdgarSource,
        windowDays: insiderBoardWindowDays,
      },
    );

    return await service.getInsiderSaleBoard();
  } catch (error) {
    return createStoredInsiderSaleBoardFailure(error);
  } finally {
    await pool?.end();
  }
}

async function getStoredDartInsiderSaleBoard(theme: ThemeTab): Promise<InsiderSaleBoard> {
  let pool: ReturnType<typeof createPool> | null = null;

  try {
    pool = createPool();
    const service = createStoredInsiderSaleBoardService(
      new DrizzleInsiderTransactionRepository(createDbClient(pool)),
      openDartStoredBoardOptions(theme),
    );

    return await service.getInsiderSaleBoard();
  } catch (error) {
    return createStoredInsiderSaleBoardFailure(error, new Date(), openDartStoredBoardOptions(theme));
  } finally {
    await pool?.end();
  }
}

function openDartStoredBoardOptions(theme: ThemeTab): StoredInsiderSaleBoardServiceOptions {
  return {
    issuers: theme.issuers,
    maxRows: 50,
    windowDays: insiderBoardWindowDays,
    source: openDartElestockSource,
    boardId: "dart-elestock-board",
    statusLabels: {
      fresh: "OpenDART 저장 DB 조회됨",
      missing: "저장 보고 없음",
      failed: "OpenDART 저장 DB 조회 실패",
    },
    sourceLabels: {
      fresh: "OpenDART 임원·주요주주 소유보고 · 저장 DB 조회 · 투자 판단 아님",
      failed: "OpenDART 임원·주요주주 소유보고 · DB 조회 실패 · 투자 판단 아님",
    },
  };
}
