import type {
  InvestorFlowInvestorType,
  InvestorFlowMarket,
  UpsertInvestorFlowObservationInput,
} from "@peak-detective/core";
import { investorFlowMarketSchema } from "@peak-detective/core";
import { z } from "zod";

export * from "./board-service.ts";
export type { InvestorFlowMarket } from "@peak-detective/core";

export const investorFlowProvider = "pykrx" as const;

export const investorFlowInvestorLabels = {
  individual: "개인",
  foreign: "외국인",
  institution_total: "기관합계",
  pension: "연기금",
} satisfies Record<InvestorFlowInvestorType, string>;

export const investorFlowInvestorOrder = [
  "individual",
  "foreign",
  "institution_total",
  "pension",
] as const satisfies readonly InvestorFlowInvestorType[];

export const pykrxTradingValueSectionKindSchema = z.enum(["net_buy", "buy", "sell"]);
export type PykrxTradingValueSectionKind = z.infer<typeof pykrxTradingValueSectionKindSchema>;

export const pykrxTradingValueRowSchema = z.object({
  observedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  columns: z.record(z.string(), z.union([z.string(), z.number()])),
});
export type PykrxTradingValueRow = z.infer<typeof pykrxTradingValueRowSchema>;

export const pykrxTradingValueSectionSchema = z.object({
  kind: pykrxTradingValueSectionKindSchema,
  rows: z.array(pykrxTradingValueRowSchema),
});
export type PykrxTradingValueSection = z.infer<typeof pykrxTradingValueSectionSchema>;

export const pykrxTradingValuePayloadSchema = z.object({
  market: investorFlowMarketSchema,
  sourceUrl: z.string().nullable().optional(),
  receivedAt: z.coerce.date(),
  sections: z.array(pykrxTradingValueSectionSchema),
});
export type PykrxTradingValuePayload = z.infer<typeof pykrxTradingValuePayloadSchema>;

const institutionDetailColumns = [
  "금융투자",
  "보험",
  "투신",
  "사모",
  "은행",
  "기타금융",
  "연기금",
] as const;

const columnByInvestorType = {
  individual: "개인",
  foreign: "외국인",
  pension: "연기금",
} satisfies Partial<Record<InvestorFlowInvestorType, string>>;

type AmountField = "buyAmountKrw" | "sellAmountKrw" | "netBuyAmountKrw";

export function buildInvestorFlowObservationInputsFromPykrxPayload(
  payloadInput: PykrxTradingValuePayload,
): UpsertInvestorFlowObservationInput[] {
  const payload = pykrxTradingValuePayloadSchema.parse(payloadInput);
  const rowsByDateAndInvestor = new Map<string, UpsertInvestorFlowObservationInput>();

  for (const section of payload.sections) {
    const amountField = amountFieldFor(section.kind);

    for (const row of section.rows) {
      for (const investorType of investorFlowInvestorOrder) {
        const key = `${row.observedOn}:${investorType}`;
        const observation =
          rowsByDateAndInvestor.get(key) ??
          emptyObservationInput(payload.market, row.observedOn, investorType, payload);

        observation[amountField] = amountForInvestor(row, investorType);
        observation.sourceMetadata = {
          ...observation.sourceMetadata,
          rawColumns: Object.keys(row.columns),
        };
        rowsByDateAndInvestor.set(key, observation);
      }
    }
  }

  return [...rowsByDateAndInvestor.values()].sort((left, right) => {
    const byDate = left.observedOn.getTime() - right.observedOn.getTime();
    if (byDate !== 0) {
      return byDate;
    }

    return (
      investorFlowInvestorOrder.indexOf(left.investorType) -
      investorFlowInvestorOrder.indexOf(right.investorType)
    );
  });
}

export function parsePykrxTradingValuePayload(
  rawPayload: unknown,
): UpsertInvestorFlowObservationInput[] {
  return buildInvestorFlowObservationInputsFromPykrxPayload(
    pykrxTradingValuePayloadSchema.parse(rawPayload),
  );
}

function emptyObservationInput(
  market: InvestorFlowMarket,
  observedOn: string,
  investorType: InvestorFlowInvestorType,
  payload: PykrxTradingValuePayload,
): UpsertInvestorFlowObservationInput {
  return {
    market,
    observedOn: parseObservedOn(observedOn),
    investorType,
    source: investorFlowProvider,
    buyAmountKrw: null,
    sellAmountKrw: null,
    netBuyAmountKrw: null,
    status: "fresh",
    sourceUrl: payload.sourceUrl ?? null,
    receivedAt: payload.receivedAt,
    sourceMetadata: {
      provider: investorFlowProvider,
      observedOn,
      market,
    },
  };
}

function amountFieldFor(kind: PykrxTradingValueSectionKind): AmountField {
  if (kind === "buy") {
    return "buyAmountKrw";
  }

  if (kind === "sell") {
    return "sellAmountKrw";
  }

  return "netBuyAmountKrw";
}

function amountForInvestor(
  row: PykrxTradingValueRow,
  investorType: InvestorFlowInvestorType,
): string {
  if (investorType === "institution_total") {
    return institutionDetailColumns
      .map((column) => amountFromColumn(row, column))
      .reduce((total, amount) => total + amount, 0)
      .toFixed(0);
  }

  const column = columnByInvestorType[investorType];
  if (column === undefined) {
    throw new Error(`Unsupported investor type: ${investorType}`);
  }

  return amountFromColumn(row, column).toFixed(0);
}

function amountFromColumn(row: PykrxTradingValueRow, column: string): number {
  const value = row.columns[column];

  if (value === undefined || value === null || value === "") {
    throw new Error(`Missing pykrx investor flow column '${column}' for ${row.observedOn}`);
  }

  return Number(String(value).replaceAll(",", ""));
}

function parseObservedOn(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}
