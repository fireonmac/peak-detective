import type {
  InsiderTransaction,
  InsiderTransactionQuery,
  InsiderTransactionRepository,
  InsiderTransactionWithFiling,
  SourceFiling,
  SourceFilingWithTransactions,
  UpsertSourceFilingWithTransactionsInput,
} from "@peak-detective/core";
import { and, eq, gte, inArray, lte, notInArray } from "drizzle-orm";
import type { DbClient } from "../connection.ts";
import { insiderTransactions, sourceFilings } from "../schema.ts";

type InsiderTransactionRepositoryDb = Pick<DbClient, "delete" | "insert" | "select">;

export class DrizzleInsiderTransactionRepository implements InsiderTransactionRepository {
  constructor(private readonly db: DbClient) {}

  async upsertSourceFilingWithTransactions(
    input: UpsertSourceFilingWithTransactionsInput,
  ): Promise<SourceFilingWithTransactions> {
    return this.db.transaction(async (transactionDb) => {
      const filing = await this.upsertSourceFiling(transactionDb, input);
      await this.deleteTransactionsMissingFromInput(transactionDb, filing.id, input.transactions);

      const transactions: InsiderTransaction[] = [];

      for (const transaction of input.transactions) {
        const [row] = await transactionDb
          .insert(insiderTransactions)
          .values({
            sourceFilingId: filing.id,
            transactionId: transaction.transactionId,
            reportingOwnerCik: transaction.reportingOwnerCik,
            reportingOwnerName: transaction.reportingOwnerName,
            reportingOwnerRelationship: transaction.reportingOwnerRelationship,
            securityTitle: transaction.securityTitle,
            transactionDate: transaction.transactionDate,
            transactionCode: transaction.transactionCode,
            acquiredDisposedCode: transaction.acquiredDisposedCode,
            shares: transaction.shares,
            pricePerShare: transaction.pricePerShare,
            postTransactionShares: transaction.postTransactionShares,
            directOrIndirectOwnership: transaction.directOrIndirectOwnership,
            plannedStatus: transaction.plannedStatus,
            category: transaction.category,
            excludedReason: transaction.excludedReason,
            footnoteIds: transaction.footnoteIds,
            footnoteTexts: transaction.footnoteTexts,
            metadata: transaction.metadata,
          })
          .onConflictDoUpdate({
            target: [insiderTransactions.sourceFilingId, insiderTransactions.transactionId],
            set: {
              reportingOwnerCik: transaction.reportingOwnerCik,
              reportingOwnerName: transaction.reportingOwnerName,
              reportingOwnerRelationship: transaction.reportingOwnerRelationship,
              securityTitle: transaction.securityTitle,
              transactionDate: transaction.transactionDate,
              transactionCode: transaction.transactionCode,
              acquiredDisposedCode: transaction.acquiredDisposedCode,
              shares: transaction.shares,
              pricePerShare: transaction.pricePerShare,
              postTransactionShares: transaction.postTransactionShares,
              directOrIndirectOwnership: transaction.directOrIndirectOwnership,
              plannedStatus: transaction.plannedStatus,
              category: transaction.category,
              excludedReason: transaction.excludedReason,
              footnoteIds: transaction.footnoteIds,
              footnoteTexts: transaction.footnoteTexts,
              metadata: transaction.metadata,
              updatedAt: new Date(),
            },
          })
          .returning();

        transactions.push(toCoreInsiderTransaction(row));
      }

      return { filing, transactions };
    });
  }

  async findSourceFiling(source: string, accessionNumber: string): Promise<SourceFiling | null> {
    const [filing] = await this.db
      .select()
      .from(sourceFilings)
      .where(
        and(
          eq(sourceFilings.source, source),
          eq(sourceFilings.accessionNumber, accessionNumber),
        ),
      )
      .limit(1);

    return filing ? toCoreSourceFiling(filing) : null;
  }

  async findInsiderTransactions(query: InsiderTransactionQuery): Promise<InsiderTransaction[]> {
    const rows = await this.db
      .select()
      .from(insiderTransactions)
      .innerJoin(sourceFilings, eq(insiderTransactions.sourceFilingId, sourceFilings.id))
      .where(and(...filtersForQuery(query)))
      .orderBy(insiderTransactions.transactionDate);

    return rows.map((row) => toCoreInsiderTransaction(row.insider_transactions));
  }

  async findInsiderTransactionsWithFilings(
    query: InsiderTransactionQuery,
  ): Promise<InsiderTransactionWithFiling[]> {
    const rows = await this.db
      .select()
      .from(insiderTransactions)
      .innerJoin(sourceFilings, eq(insiderTransactions.sourceFilingId, sourceFilings.id))
      .where(and(...filtersForQuery(query)))
      .orderBy(insiderTransactions.transactionDate);

    return rows.map((row) => ({
      filing: toCoreSourceFiling(row.source_filings),
      transaction: toCoreInsiderTransaction(row.insider_transactions),
    }));
  }

  private async upsertSourceFiling(
    db: InsiderTransactionRepositoryDb,
    input: UpsertSourceFilingWithTransactionsInput,
  ) {
    const [filing] = await db
      .insert(sourceFilings)
      .values({
        source: input.filing.source,
        issuerCik: input.filing.issuerCik,
        accessionNumber: input.filing.accessionNumber,
        formType: input.filing.formType,
        filedAt: input.filing.filedAt,
        receivedAt: input.filing.receivedAt,
        sourceUrl: input.filing.sourceUrl,
        sourceHash: input.filing.sourceHash,
        amendedAccessionNumber: input.filing.amendedAccessionNumber,
        isLatest: input.filing.isLatest,
        parseStatus: input.filing.parseStatus,
        parseError: input.filing.parseError,
        metadata: input.filing.metadata,
      })
      .onConflictDoUpdate({
        target: [sourceFilings.source, sourceFilings.accessionNumber],
        set: {
          issuerCik: input.filing.issuerCik,
          formType: input.filing.formType,
          filedAt: input.filing.filedAt,
          receivedAt: input.filing.receivedAt,
          sourceUrl: input.filing.sourceUrl,
          sourceHash: input.filing.sourceHash,
          amendedAccessionNumber: input.filing.amendedAccessionNumber,
          isLatest: input.filing.isLatest,
          parseStatus: input.filing.parseStatus,
          parseError: input.filing.parseError,
          metadata: input.filing.metadata,
          updatedAt: new Date(),
        },
      })
      .returning();

    return toCoreSourceFiling(filing);
  }

  private async deleteTransactionsMissingFromInput(
    db: InsiderTransactionRepositoryDb,
    sourceFilingId: string,
    transactions: UpsertSourceFilingWithTransactionsInput["transactions"],
  ) {
    if (transactions.length === 0) {
      await db
        .delete(insiderTransactions)
        .where(eq(insiderTransactions.sourceFilingId, sourceFilingId));
      return;
    }

    await db
      .delete(insiderTransactions)
      .where(
        and(
          eq(insiderTransactions.sourceFilingId, sourceFilingId),
          notInArray(
            insiderTransactions.transactionId,
            transactions.map((transaction) => transaction.transactionId),
          ),
        ),
      );
  }
}

function filtersForQuery(query: InsiderTransactionQuery) {
  const filters = [
    eq(sourceFilings.issuerCik, query.issuerCik),
    gte(insiderTransactions.transactionDate, query.from),
    lte(insiderTransactions.transactionDate, query.to),
  ];

  if (query.source !== undefined) {
    filters.push(eq(sourceFilings.source, query.source));
  }

  if (query.categories !== undefined && query.categories.length > 0) {
    filters.push(inArray(insiderTransactions.category, query.categories));
  }

  return filters;
}

function toCoreSourceFiling(row: typeof sourceFilings.$inferSelect): SourceFiling {
  return {
    id: row.id,
    source: row.source,
    issuerCik: row.issuerCik,
    accessionNumber: row.accessionNumber,
    formType: row.formType,
    filedAt: row.filedAt,
    receivedAt: row.receivedAt,
    sourceUrl: row.sourceUrl,
    sourceHash: row.sourceHash,
    amendedAccessionNumber: row.amendedAccessionNumber,
    isLatest: row.isLatest,
    parseStatus: row.parseStatus,
    parseError: row.parseError,
    metadata: row.metadata as Record<string, unknown>,
  };
}

function toCoreInsiderTransaction(
  row: typeof insiderTransactions.$inferSelect,
): InsiderTransaction {
  return {
    id: row.id,
    sourceFilingId: row.sourceFilingId,
    transactionId: row.transactionId,
    reportingOwnerCik: row.reportingOwnerCik,
    reportingOwnerName: row.reportingOwnerName,
    reportingOwnerRelationship:
      row.reportingOwnerRelationship as InsiderTransaction["reportingOwnerRelationship"],
    securityTitle: row.securityTitle,
    transactionDate: row.transactionDate,
    transactionCode: row.transactionCode,
    acquiredDisposedCode:
      row.acquiredDisposedCode === "A" || row.acquiredDisposedCode === "D"
        ? row.acquiredDisposedCode
        : null,
    shares: row.shares,
    pricePerShare: row.pricePerShare,
    postTransactionShares: row.postTransactionShares,
    directOrIndirectOwnership:
      row.directOrIndirectOwnership === "D" || row.directOrIndirectOwnership === "I"
        ? row.directOrIndirectOwnership
        : null,
    plannedStatus: row.plannedStatus,
    category: row.category,
    excludedReason: row.excludedReason,
    footnoteIds: Array.isArray(row.footnoteIds) ? (row.footnoteIds as string[]) : [],
    footnoteTexts: Array.isArray(row.footnoteTexts) ? (row.footnoteTexts as string[]) : [],
    metadata: row.metadata as Record<string, unknown>,
  };
}
