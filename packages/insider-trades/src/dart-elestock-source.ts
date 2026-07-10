import { insiderTradeDartIssuers } from "./insider-trade-boards.ts";
import { runSequentialTasks, type SequentialTaskResult } from "./sequential-task-runner.ts";
import { z } from "zod";

export const openDartElestockSource = "opendart-elestock";

export interface DartElestockIssuer {
  corpCode: string;
  stockCode: string;
  displayName: string;
}

export const defaultOpenDartSemiconductorIssuers = insiderTradeDartIssuers;

export interface OpenDartElestockProviderClient {
  fetchElestockReports(query: OpenDartElestockProviderQuery): Promise<OpenDartElestockProviderResult>;
}

export interface OpenDartElestockProviderQuery {
  issuers: readonly DartElestockIssuer[];
  receivedAt: Date;
  requestDelayMs?: number;
  requestTimeoutMs?: number;
}

export type OpenDartElestockProviderResult =
  | {
      ok: true;
      reports: OpenDartElestockReport[];
      requestCount: number;
      failures: readonly OpenDartElestockProviderFailure[];
    }
  | {
      ok: false;
      reason: string;
      message: string;
      requestCount: number;
      failures?: readonly OpenDartElestockProviderFailure[];
    };

export interface OpenDartElestockProviderFailure {
  issuer: DartElestockIssuer;
  reason: "provider_error";
  message: string;
}

export interface OpenDartElestockReport {
  receiptNumber: string;
  receiptDate: Date;
  issuer: DartElestockIssuer;
  issuerName: string;
  ownerName: string | null;
  ownerRole: string | null;
  ownerRelationship: {
    isRegisteredExecutive: boolean;
    officerTitle: string | null;
    isMajorShareholder: boolean;
  };
  shareCount: number;
  shareChangeCount: number;
  shareRate: string | null;
  shareChangeRate: string | null;
  sourceUrl: string;
  raw: Record<string, unknown>;
}

export function createOpenDartElestockProviderClient(options: {
  apiKey: string | undefined;
  fetch?: typeof fetch;
}): OpenDartElestockProviderClient {
  return {
    async fetchElestockReports(query) {
      if (options.apiKey === undefined || options.apiKey.trim().length === 0) {
        return {
          ok: false,
          reason: "missing_api_key",
          message: "OPENDART_API_KEY가 설정되지 않았습니다.",
          requestCount: 0,
        };
      }

      const fetcher = options.fetch ?? fetch;
      const issuerByCorpCode = new Map(query.issuers.map((issuer) => [issuer.corpCode, issuer]));

      const issuerResults = await runSequentialTasks({
        items: query.issuers,
        delayMs: query.requestDelayMs ?? 500,
        timeoutMs: query.requestTimeoutMs ?? 10_000,
        execute: (issuer, context) =>
          fetchElestockIssuer(fetcher, options.apiKey!, issuer, context.signal),
      });
      const reports = extractReports(issuerResults.results, issuerByCorpCode);
      const failures = extractFailures(issuerResults.results);

      if (failures.length === 0 || reports.length > 0) {
        return {
          ok: true,
          reports,
          requestCount: issuerResults.attemptedCount,
          failures,
        };
      }

      return {
        ok: false,
        reason: "provider_error",
        message: failures.map((failure) => failure.message).join(", "),
        requestCount: issuerResults.attemptedCount,
        failures,
      };
    },
  };
}

const openDartElestockItemSchema = z.record(z.string(), z.unknown());

const openDartElestockResponseSchema = z.looseObject({
  status: z.string().optional(),
  message: z.string().optional(),
  list: z.array(openDartElestockItemSchema).optional(),
});

type OpenDartElestockItem = z.infer<typeof openDartElestockItemSchema>;

async function fetchElestockIssuer(
  fetcher: typeof fetch,
  apiKey: string,
  issuer: DartElestockIssuer,
  signal: AbortSignal,
): Promise<OpenDartElestockItem[]> {
  const params = new URLSearchParams({
    crtfc_key: apiKey,
    corp_code: issuer.corpCode,
  });
  const response = await fetcher(`https://opendart.fss.or.kr/api/elestock.json?${params.toString()}`, {
    signal,
  });

  if (!response.ok) {
    throw new Error(`OpenDART request failed: ${response.status}`);
  }

  const parsed = openDartElestockResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error(
      `OpenDART elestock JSON did not match schema: ${parsed.error.issues[0]?.message ?? "unknown schema error"}`,
    );
  }

  const payload = parsed.data;
  const status = readText(payload.status);

  if (status === "013") {
    return [];
  }

  if (status !== "000") {
    throw new Error(`OpenDART ${status ?? "unknown"}: ${readText(payload.message) ?? "unknown error"}`);
  }

  return payload.list ?? [];
}

function toOpenDartElestockReport(
  item: OpenDartElestockItem,
  issuerByCorpCode: ReadonlyMap<string, DartElestockIssuer>,
): OpenDartElestockReport | null {
  const corpCode = readText(item.corp_code);
  const receiptNumber = readText(item.rcept_no);
  const receiptDate = parseDartDate(readText(item.rcept_dt));
  const issuer = corpCode === null ? undefined : issuerByCorpCode.get(corpCode);

  if (corpCode === null || receiptNumber === null || receiptDate === null || issuer === undefined) {
    return null;
  }

  const officerTitle = readText(item.isu_exctv_ofcps);
  const majorShareholderMarker = readText(item.isu_main_shrholdr);
  const ownerRelationship = {
    isRegisteredExecutive: readText(item.isu_exctv_rgist_at) === "등기임원",
    officerTitle,
    isMajorShareholder: majorShareholderMarker !== null && majorShareholderMarker !== "-",
  };

  return {
    receiptNumber,
    receiptDate,
    issuer,
    issuerName: readText(item.corp_name) ?? issuer.displayName,
    ownerName: readText(item.repror),
    ownerRole: dartOwnerRole(item),
    ownerRelationship,
    shareCount: parseDartNumber(readText(item.sp_stock_lmp_cnt)),
    shareChangeCount: parseDartNumber(readText(item.sp_stock_lmp_irds_cnt)),
    shareRate: readText(item.sp_stock_lmp_rate),
    shareChangeRate: readText(item.sp_stock_lmp_irds_rate),
    sourceUrl: openDartFilingUrl(receiptNumber),
    raw: item,
  };
}

function dartOwnerRole(item: OpenDartElestockItem): string | null {
  return [
    readText(item.isu_exctv_rgist_at),
    readText(item.isu_exctv_ofcps),
    readText(item.isu_main_shrholdr),
  ]
    .filter((part): part is string => part !== null && part.trim().length > 0 && part !== "-")
    .join(" · ") || null;
}

function openDartFilingUrl(receiptNumber: string): string {
  return `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${receiptNumber}`;
}

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function parseDartDate(value: string | null): Date | null {
  if (value === null) {
    return null;
  }

  const normalized = /^\d{8}$/.test(value)
    ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
    : value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return null;
  }

  const date = new Date(`${normalized}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseDartNumber(value: string | null): number {
  if (value === null) {
    return 0;
  }

  const parsed = Number(value.replaceAll(",", ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function extractReports(
  results: readonly SequentialTaskResult<DartElestockIssuer, OpenDartElestockItem[]>[],
  issuerByCorpCode: ReadonlyMap<string, DartElestockIssuer>,
): OpenDartElestockReport[] {
  return results
    .filter((r): r is { ok: true; item: DartElestockIssuer; value: OpenDartElestockItem[]; durationMs: number } => r.ok)
    .flatMap((r) => r.value)
    .map((item) => toOpenDartElestockReport(item, issuerByCorpCode))
    .filter((report): report is OpenDartElestockReport => report !== null);
}

function extractFailures(
  results: readonly SequentialTaskResult<DartElestockIssuer, OpenDartElestockItem[]>[],
): OpenDartElestockProviderFailure[] {
  return results
    .filter((r): r is { ok: false; item: DartElestockIssuer; error: Error; durationMs: number } => !r.ok)
    .map((r) => ({
      issuer: r.item,
      reason: "provider_error" as const,
      message: r.error.message,
    }));
}
