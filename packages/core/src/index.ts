import { z } from "zod";

/**
 * 사용자가 보는 시장 단서의 신뢰 상태다.
 *
 * 예를 들어 같은 KOSPI 종가라도 방금 수집한 값은 `fresh`, provider가
 * 지연 제공한 값은 `delayed`, 오래된 마지막 정상값은 `stale`, 수집 실패는
 * `failed`, 아직 관측값이 없으면 `missing`으로 표현한다.
 */
export const indicatorObservationStatusSchema = z.enum(["fresh", "delayed", "stale", "failed", "missing"]);
export type IndicatorObservationStatus = z.infer<typeof indicatorObservationStatusSchema>;

export const sourceMetadataSchema = z.record(z.string(), z.unknown());

/**
 * 고점탐정이 조사할 대상이다.
 *
 * KOSPI, S&P 500, NASDAQ, BTC, 특정 주식처럼 "무엇의 고점/과열 단서를
 * 볼 것인가"를 나타낸다. `timezone`과 `sourceMetadata`는 시장별 거래일,
 * provider symbol, 원본 시간대 같은 해석 근거를 보존하기 위한 필드다.
 */
export const instrumentSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  assetClass: z.string(),
  market: z.string(),
  timezone: z.string(),
  source: z.string(),
  sourceMetadata: sourceMetadataSchema,
});
export type Instrument = z.infer<typeof instrumentSchema>;

/**
 * 조사 대상에서 어떤 단서를 볼지 정의한다.
 *
 * 예: `close`, `distance_from_52w_high`, `fear_greed`, `insider_sell_amount`.
 * 값 자체가 아니라 단서의 이름, 단위, 출처를 정의하므로 여러 시장 대상이
 * 같은 indicator definition을 공유할 수 있다.
 */
export const indicatorDefinitionSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  unit: z.string(),
  description: z.string().nullable(),
  source: z.string(),
  sourceMetadata: sourceMetadataSchema,
});
export type IndicatorDefinition = z.infer<typeof indicatorDefinitionSchema>;

/**
 * 특정 시각에 실제로 관측된 단서 값이다.
 *
 * 예: "2026-06-24 15:30 KST의 KOSPI 종가 2810.00"처럼 조사 대상,
 * 단서 정의, 관측 시각, 원본 값, 정규화 점수, 신뢰 상태를 한 레코드로 묶는다.
 * 화면 카드와 차트는 provider 응답이 아니라 이 관측값을 읽는다.
 */
export const indicatorObservationSchema = z.object({
  id: z.string(),
  instrumentId: z.string(),
  definitionId: z.string(),
  observedAt: z.date(),
  storedAt: z.date(),
  source: z.string(),
  rawValue: z.string(),
  normalizedScore: z.string().nullable(),
  status: indicatorObservationStatusSchema,
  sourceMetadata: sourceMetadataSchema,
});
export type IndicatorObservation = z.infer<typeof indicatorObservationSchema>;

/**
 * 수집 Job이 새 관측값을 저장할 때 넘기는 입력이다.
 *
 * 같은 provider 응답을 다시 처리해도 중복 행을 만들지 않고 같은 관측값을
 * 갱신해야 하므로, indicator observation 저장은 기본적으로 idempotent upsert로
 * 동작한다. 이 완충층 덕분에 사용자 화면 요청마다 외부 provider를 반복 호출하지
 * 않고, 요금·rate limit·provider 장애 영향을 Job 경계에서 통제할 수 있다.
 */
export const upsertIndicatorObservationInputSchema = z.object({
  instrument: instrumentSchema.omit({ id: true }),
  definition: indicatorDefinitionSchema.omit({ id: true }),
  observedAt: z.date(),
  source: z.string(),
  rawValue: z.string(),
  normalizedScore: z.string().nullable().optional(),
  status: indicatorObservationStatusSchema,
  sourceMetadata: sourceMetadataSchema.optional(),
});
export type UpsertIndicatorObservationInput = z.infer<typeof upsertIndicatorObservationInputSchema>;

/**
 * 카드, 차트, 사건일지가 일정 기간의 단서 흐름을 요청할 때 쓰는 조회 조건이다.
 */
export const indicatorObservationRangeQuerySchema = z.object({
  instrumentSymbol: z.string(),
  definitionKey: z.string(),
  from: z.date(),
  to: z.date(),
});
export type IndicatorObservationRangeQuery = z.infer<typeof indicatorObservationRangeQuerySchema>;

/**
 * 제품 로직이 단서 데이터를 저장하고 읽는 통로다.
 *
 * Application Service와 Job은 "어느 DB/ORM을 쓰는가"가 아니라 이 계약만 안다. 이
 * repository는 사용자에게 직접 노출되는 API가 아니라, 저장된 indicator observation을
 * 읽고 쓰는 내부 통로다. 화면은 외부 provider 응답이 아니라 이 계약 뒤의 DB 값을
 * 읽으므로 같은 데이터를 보는 사용자 수가 늘어도 provider 호출이 선형으로 늘지 않는다.
 */
export interface IndicatorObservationRepository {
  upsertIndicatorObservation(input: UpsertIndicatorObservationInput): Promise<IndicatorObservation>;
  findLatestIndicatorObservation(
    instrumentSymbol: string,
    definitionKey: string,
  ): Promise<IndicatorObservation | null>;
  findIndicatorObservationsInRange(query: IndicatorObservationRangeQuery): Promise<IndicatorObservation[]>;
}

export const jobRunStatusSchema = z.enum(["running", "succeeded", "failed", "partial", "skipped"]);
export type JobRunStatus = z.infer<typeof jobRunStatusSchema>;

export const jobRunSchema = z.object({
  id: z.string(),
  kind: z.string(),
  target: z.string().nullable(),
  scheduledFor: z.date().nullable(),
  startedAt: z.date(),
  finishedAt: z.date().nullable(),
  status: jobRunStatusSchema,
  processedCount: z.number().int().nonnegative(),
  errorSummary: z.string().nullable(),
  metadata: sourceMetadataSchema,
});
export type JobRun = z.infer<typeof jobRunSchema>;

export const startJobRunInputSchema = z.object({
  kind: z.string(),
  target: z.string().nullable().optional(),
  scheduledFor: z.date().nullable().optional(),
  metadata: sourceMetadataSchema.optional(),
});
export type StartJobRunInput = z.infer<typeof startJobRunInputSchema>;

export const finishJobRunInputSchema = z.object({
  id: z.string(),
  status: jobRunStatusSchema.exclude(["running"]),
  processedCount: z.number().int().nonnegative(),
  errorSummary: z.string().nullable().optional(),
  metadata: sourceMetadataSchema.optional(),
  finishedAt: z.date().optional(),
});
export type FinishJobRunInput = z.infer<typeof finishJobRunInputSchema>;

export interface JobRunRepository {
  startJobRun(input: StartJobRunInput): Promise<JobRun>;
  finishJobRun(input: FinishJobRunInput): Promise<JobRun>;
}

export const jobStatusSchema = z.object({
  jobName: z.string(),
  lastRunId: z.string().nullable(),
  lastStatus: jobRunStatusSchema.exclude(["running"]),
  lastScheduledFor: z.date().nullable(),
  lastStartedAt: z.date().nullable(),
  lastFinishedAt: z.date().nullable(),
  lastSucceededAt: z.date().nullable(),
  lastFailedAt: z.date().nullable(),
  nextScheduledFor: z.date().nullable(),
  errorSummary: z.string().nullable(),
  metadata: sourceMetadataSchema,
  updatedAt: z.date(),
});
export type JobStatus = z.infer<typeof jobStatusSchema>;

export const upsertJobStatusInputSchema = z.object({
  jobName: z.string(),
  lastRunId: z.string().nullable().optional(),
  lastStatus: jobRunStatusSchema.exclude(["running"]),
  lastScheduledFor: z.date().nullable().optional(),
  lastStartedAt: z.date().nullable().optional(),
  lastFinishedAt: z.date().nullable().optional(),
  nextScheduledFor: z.date().nullable().optional(),
  errorSummary: z.string().nullable().optional(),
  metadata: sourceMetadataSchema.optional(),
});
export type UpsertJobStatusInput = z.infer<typeof upsertJobStatusInputSchema>;

export const investorFlowMarketSchema = z.enum(["KOSPI", "KOSDAQ"]);
export type InvestorFlowMarket = z.infer<typeof investorFlowMarketSchema>;

export const investorFlowInvestorTypeSchema = z.enum([
  "individual",
  "foreign",
  "institution_total",
  "pension",
]);
export type InvestorFlowInvestorType = z.infer<typeof investorFlowInvestorTypeSchema>;

export const investorFlowObservationSchema = z.object({
  id: z.string(),
  market: investorFlowMarketSchema,
  observedOn: z.date(),
  investorType: investorFlowInvestorTypeSchema,
  source: z.string(),
  buyAmountKrw: z.string().nullable(),
  sellAmountKrw: z.string().nullable(),
  netBuyAmountKrw: z.string().nullable(),
  status: indicatorObservationStatusSchema,
  sourceUrl: z.string().nullable(),
  sourceMetadata: sourceMetadataSchema,
  receivedAt: z.date(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type InvestorFlowObservation = z.infer<typeof investorFlowObservationSchema>;

export const upsertInvestorFlowObservationInputSchema = z.object({
  market: investorFlowMarketSchema,
  observedOn: z.date(),
  investorType: investorFlowInvestorTypeSchema,
  source: z.string(),
  buyAmountKrw: z.string().nullable(),
  sellAmountKrw: z.string().nullable(),
  netBuyAmountKrw: z.string().nullable(),
  status: indicatorObservationStatusSchema,
  sourceUrl: z.string().nullable().optional(),
  sourceMetadata: sourceMetadataSchema.optional(),
  receivedAt: z.date(),
});
export type UpsertInvestorFlowObservationInput = z.infer<
  typeof upsertInvestorFlowObservationInputSchema
>;

export const investorFlowObservationRangeQuerySchema = z.object({
  market: investorFlowMarketSchema,
  from: z.date(),
  to: z.date(),
  source: z.string().optional(),
});
export type InvestorFlowObservationRangeQuery = z.infer<
  typeof investorFlowObservationRangeQuerySchema
>;

export const investorFlowLatestObservationDateQuerySchema = z.object({
  market: investorFlowMarketSchema,
  to: z.date(),
  source: z.string().optional(),
});
export type InvestorFlowLatestObservationDateQuery = z.infer<
  typeof investorFlowLatestObservationDateQuerySchema
>;

export interface InvestorFlowObservationRepository {
  upsertInvestorFlowObservations(
    inputs: UpsertInvestorFlowObservationInput[],
  ): Promise<InvestorFlowObservation[]>;
  findInvestorFlowObservationsInRange(
    query: InvestorFlowObservationRangeQuery,
  ): Promise<InvestorFlowObservation[]>;
  findLatestInvestorFlowObservationDate(
    query: InvestorFlowLatestObservationDateQuery,
  ): Promise<Date | null>;
}

export const sourceFilingParseStatusSchema = z.enum(["parsed", "failed", "skipped"]);
export type SourceFilingParseStatus = z.infer<typeof sourceFilingParseStatusSchema>;

export const insiderTransactionPlannedStatusSchema = z.enum(["yes", "no", "unknown"]);
export type InsiderTransactionPlannedStatus = z.infer<typeof insiderTransactionPlannedStatusSchema>;

export const insiderTransactionCategorySchema = z.enum(["eligible_sale", "purchase_evidence", "excluded"]);
export type InsiderTransactionCategory = z.infer<typeof insiderTransactionCategorySchema>;

export const sourceFilingSchema = z.object({
  id: z.string(),
  source: z.string(),
  issuerCik: z.string(),
  accessionNumber: z.string(),
  formType: z.string(),
  filedAt: z.date(),
  receivedAt: z.date(),
  sourceUrl: z.string(),
  sourceHash: z.string().nullable(),
  amendedAccessionNumber: z.string().nullable(),
  isLatest: z.boolean(),
  parseStatus: sourceFilingParseStatusSchema,
  parseError: z.string().nullable(),
  metadata: sourceMetadataSchema,
});
export type SourceFiling = z.infer<typeof sourceFilingSchema>;

export const insiderTransactionOwnerRelationshipSchema = z.object({
  isDirector: z.boolean(),
  isOfficer: z.boolean(),
  isTenPercentOwner: z.boolean(),
  isOther: z.boolean(),
  officerTitle: z.string().nullable(),
  otherText: z.string().nullable(),
});
export type InsiderTransactionOwnerRelationship = z.infer<typeof insiderTransactionOwnerRelationshipSchema>;

export const insiderTransactionSchema = z.object({
  id: z.string(),
  sourceFilingId: z.string(),
  transactionId: z.string(),
  reportingOwnerCik: z.string().nullable(),
  reportingOwnerName: z.string().nullable(),
  reportingOwnerRelationship: insiderTransactionOwnerRelationshipSchema.nullable(),
  securityTitle: z.string(),
  transactionDate: z.date(),
  transactionCode: z.string(),
  acquiredDisposedCode: z.enum(["A", "D"]).nullable(),
  shares: z.string().nullable(),
  pricePerShare: z.string().nullable(),
  postTransactionShares: z.string().nullable(),
  directOrIndirectOwnership: z.enum(["D", "I"]).nullable(),
  plannedStatus: insiderTransactionPlannedStatusSchema,
  category: insiderTransactionCategorySchema,
  excludedReason: z.string().nullable(),
  footnoteIds: z.array(z.string()),
  footnoteTexts: z.array(z.string()),
  metadata: sourceMetadataSchema,
});
export type InsiderTransaction = z.infer<typeof insiderTransactionSchema>;

export const sourceFilingWithTransactionsSchema = z.object({
  filing: sourceFilingSchema,
  transactions: z.array(insiderTransactionSchema),
});
export type SourceFilingWithTransactions = z.infer<typeof sourceFilingWithTransactionsSchema>;

export const insiderTransactionWithFilingSchema = z.object({
  filing: sourceFilingSchema,
  transaction: insiderTransactionSchema,
});
export type InsiderTransactionWithFiling = z.infer<typeof insiderTransactionWithFilingSchema>;

export const upsertSourceFilingWithTransactionsInputSchema = z.object({
  filing: sourceFilingSchema.omit({ id: true }),
  transactions: z.array(insiderTransactionSchema.omit({ id: true, sourceFilingId: true })),
});
export type UpsertSourceFilingWithTransactionsInput = z.infer<typeof upsertSourceFilingWithTransactionsInputSchema>;

export const insiderTransactionQuerySchema = z.object({
  issuerCik: z.string(),
  from: z.date(),
  to: z.date(),
  source: z.string().optional(),
  categories: z.array(insiderTransactionCategorySchema).optional(),
});
export type InsiderTransactionQuery = z.infer<typeof insiderTransactionQuerySchema>;

/**
 * SEC 제출 단위와 그 안에서 정규화한 내부자 거래 행을 저장하고 읽는 통로다.
 *
 * XML parser나 SEC API client가 아니라 DB에 보존된 source filing과 insider
 * transaction만 다룬다. 같은 accession number와 transaction id를 다시 처리해도
 * 행 수가 늘지 않도록 upsert가 기본 동작이다.
 */
export interface InsiderTransactionRepository {
  upsertSourceFilingWithTransactions(
    input: UpsertSourceFilingWithTransactionsInput,
  ): Promise<SourceFilingWithTransactions>;
  findSourceFiling(source: string, accessionNumber: string): Promise<SourceFiling | null>;
  findInsiderTransactions(query: InsiderTransactionQuery): Promise<InsiderTransaction[]>;
  findInsiderTransactionsWithFilings(
    query: InsiderTransactionQuery,
  ): Promise<InsiderTransactionWithFiling[]>;
}
