/**
 * 사용자가 보는 시장 단서의 신뢰 상태다.
 *
 * 예를 들어 같은 KOSPI 종가라도 방금 수집한 값은 `fresh`, provider가
 * 지연 제공한 값은 `delayed`, 오래된 마지막 정상값은 `stale`, 수집 실패는
 * `failed`, 아직 관측값이 없으면 `missing`으로 표현한다.
 */
export type IndicatorObservationStatus = "fresh" | "delayed" | "stale" | "failed" | "missing";

/**
 * 고점탐정이 조사할 대상이다.
 *
 * KOSPI, S&P 500, NASDAQ, BTC, 특정 주식처럼 "무엇의 고점/과열 단서를
 * 볼 것인가"를 나타낸다. `timezone`과 `sourceMetadata`는 시장별 거래일,
 * provider symbol, 원본 시간대 같은 해석 근거를 보존하기 위한 필드다.
 */
export interface Instrument {
  id: string;
  symbol: string;
  name: string;
  assetClass: string;
  market: string;
  timezone: string;
  source: string;
  sourceMetadata: Record<string, unknown>;
}

/**
 * 조사 대상에서 어떤 단서를 볼지 정의한다.
 *
 * 예: `close`, `distance_from_52w_high`, `fear_greed`, `insider_sell_amount`.
 * 값 자체가 아니라 단서의 이름, 단위, 출처를 정의하므로 여러 시장 대상이
 * 같은 indicator definition을 공유할 수 있다.
 */
export interface IndicatorDefinition {
  id: string;
  key: string;
  name: string;
  unit: string;
  description: string | null;
  source: string;
  sourceMetadata: Record<string, unknown>;
}

/**
 * 특정 시각에 실제로 관측된 단서 값이다.
 *
 * 예: "2026-06-24 15:30 KST의 KOSPI 종가 2810.00"처럼 조사 대상,
 * 단서 정의, 관측 시각, 원본 값, 정규화 점수, 신뢰 상태를 한 레코드로 묶는다.
 * 화면 카드와 차트는 provider 응답이 아니라 이 관측값을 읽는다.
 */
export interface IndicatorObservation {
  id: string;
  instrumentId: string;
  definitionId: string;
  observedAt: Date;
  storedAt: Date;
  source: string;
  rawValue: string;
  normalizedScore: string | null;
  status: IndicatorObservationStatus;
  sourceMetadata: Record<string, unknown>;
}

/**
 * 수집 Job이 새 관측값을 저장할 때 넘기는 입력이다.
 *
 * 같은 provider 응답을 다시 처리해도 중복 행을 만들지 않고 같은 관측값을
 * 갱신해야 하므로, indicator observation 저장은 기본적으로 idempotent upsert로
 * 동작한다. 이 완충층 덕분에 사용자 화면 요청마다 외부 provider를 반복 호출하지
 * 않고, 요금·rate limit·provider 장애 영향을 Job 경계에서 통제할 수 있다.
 */
export interface UpsertIndicatorObservationInput {
  instrument: Omit<Instrument, "id">;
  definition: Omit<IndicatorDefinition, "id">;
  observedAt: Date;
  source: string;
  rawValue: string;
  normalizedScore?: string | null;
  status: IndicatorObservationStatus;
  sourceMetadata?: Record<string, unknown>;
}

/**
 * 카드, 차트, 사건일지가 일정 기간의 단서 흐름을 요청할 때 쓰는 조회 조건이다.
 */
export interface IndicatorObservationRangeQuery {
  instrumentSymbol: string;
  definitionKey: string;
  from: Date;
  to: Date;
}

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

export type JobRunStatus = "running" | "succeeded" | "failed" | "partial";

export interface JobRun {
  id: string;
  kind: string;
  target: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  status: JobRunStatus;
  processedCount: number;
  errorSummary: string | null;
  metadata: Record<string, unknown>;
}

export interface StartJobRunInput {
  kind: string;
  target?: string | null;
  metadata?: Record<string, unknown>;
}

export interface FinishJobRunInput {
  id: string;
  status: Exclude<JobRunStatus, "running">;
  processedCount: number;
  errorSummary?: string | null;
  metadata?: Record<string, unknown>;
  finishedAt?: Date;
}

export interface JobRunRepository {
  startJobRun(input: StartJobRunInput): Promise<JobRun>;
  finishJobRun(input: FinishJobRunInput): Promise<JobRun>;
}

export type SourceFilingParseStatus = "parsed" | "failed" | "skipped";

export type InsiderTransactionPlannedStatus = "yes" | "no" | "unknown";

export type InsiderTransactionCategory =
  | "eligible_sale"
  | "purchase_evidence"
  | "excluded";

export interface SourceFiling {
  id: string;
  source: string;
  issuerCik: string;
  accessionNumber: string;
  formType: string;
  filedAt: Date;
  receivedAt: Date;
  sourceUrl: string;
  sourceHash: string | null;
  amendedAccessionNumber: string | null;
  isLatest: boolean;
  parseStatus: SourceFilingParseStatus;
  parseError: string | null;
  metadata: Record<string, unknown>;
}

export interface InsiderTransactionOwnerRelationship {
  isDirector: boolean;
  isOfficer: boolean;
  isTenPercentOwner: boolean;
  isOther: boolean;
  officerTitle: string | null;
  otherText: string | null;
}

export interface InsiderTransaction {
  id: string;
  sourceFilingId: string;
  transactionId: string;
  reportingOwnerCik: string | null;
  reportingOwnerName: string | null;
  reportingOwnerRelationship: InsiderTransactionOwnerRelationship | null;
  securityTitle: string;
  transactionDate: Date;
  transactionCode: string;
  acquiredDisposedCode: "A" | "D" | null;
  shares: string | null;
  pricePerShare: string | null;
  postTransactionShares: string | null;
  directOrIndirectOwnership: "D" | "I" | null;
  plannedStatus: InsiderTransactionPlannedStatus;
  category: InsiderTransactionCategory;
  excludedReason: string | null;
  footnoteIds: string[];
  footnoteTexts: string[];
  metadata: Record<string, unknown>;
}

export interface SourceFilingWithTransactions {
  filing: SourceFiling;
  transactions: InsiderTransaction[];
}

export interface UpsertSourceFilingWithTransactionsInput {
  filing: Omit<SourceFiling, "id">;
  transactions: Array<Omit<InsiderTransaction, "id" | "sourceFilingId">>;
}

export interface InsiderTransactionQuery {
  issuerCik: string;
  from: Date;
  to: Date;
  categories?: InsiderTransactionCategory[];
}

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
}
