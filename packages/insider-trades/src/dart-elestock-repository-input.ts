import type {
  InsiderTransaction,
  UpsertSourceFilingWithTransactionsInput,
} from "@peak-detective/core";
import { createHash } from "node:crypto";
import {
  openDartElestockSource,
  type OpenDartElestockReport,
} from "./dart-elestock-source.ts";

export function toOpenDartElestockRepositoryInputs(
  reports: readonly OpenDartElestockReport[],
  options: {
    receivedAt: Date;
  },
): UpsertSourceFilingWithTransactionsInput[] {
  return Array.from(groupReportsByReceipt(reports).values()).map((group) =>
    toRepositoryInput(group, options.receivedAt),
  );
}

function toRepositoryInput(
  reports: readonly OpenDartElestockReport[],
  receivedAt: Date,
): UpsertSourceFilingWithTransactionsInput {
  const first = reports[0];
  if (first === undefined) {
    throw new Error("OpenDART report group cannot be empty.");
  }

  return {
    filing: {
      source: openDartElestockSource,
      issuerCik: first.issuer.corpCode,
      accessionNumber: first.receiptNumber,
      formType: "DART_ELESTOCK",
      filedAt: first.receiptDate,
      receivedAt,
      sourceUrl: first.sourceUrl,
      sourceHash: sourceHashFor(reports),
      amendedAccessionNumber: null,
      isLatest: true,
      parseStatus: "parsed",
      parseError: null,
      metadata: {
        issuerName: first.issuerName,
        issuerTradingSymbol: first.issuer.stockCode,
        issuerCorpCode: first.issuer.corpCode,
        source: openDartElestockSource,
        reportCount: reports.length,
      },
    },
    transactions: reports.map((report, index) => toRepositoryTransaction(report, index)),
  };
}

function toRepositoryTransaction(
  report: OpenDartElestockReport,
  index: number,
): Omit<InsiderTransaction, "id" | "sourceFilingId"> {
  const direction = directionFor(report.shareChangeCount);

  return {
    transactionId: transactionIdFor(report, index),
    reportingOwnerCik: null,
    reportingOwnerName: report.ownerName,
    reportingOwnerRelationship: {
      isDirector: report.ownerRelationship.isRegisteredExecutive,
      isOfficer: report.ownerRelationship.officerTitle !== null,
      isTenPercentOwner: report.ownerRelationship.isMajorShareholder,
      isOther: false,
      officerTitle: report.ownerRelationship.officerTitle,
      otherText: report.ownerRole,
    },
    securityTitle: "특정증권등",
    transactionDate: report.receiptDate,
    transactionCode: direction.transactionCode,
    acquiredDisposedCode: direction.acquiredDisposedCode,
    shares: normalizeDecimal(String(Math.abs(report.shareChangeCount))),
    pricePerShare: null,
    postTransactionShares: normalizeDecimal(String(report.shareCount)),
    directOrIndirectOwnership: null,
    plannedStatus: "unknown",
    category: direction.category,
    excludedReason: direction.excludedReason,
    footnoteIds: [],
    footnoteTexts: [],
    metadata: {
      source: openDartElestockSource,
      receiptNumber: report.receiptNumber,
      sourceUrl: report.sourceUrl,
      issuerCorpCode: report.issuer.corpCode,
      issuerTradingSymbol: report.issuer.stockCode,
      ownerRole: report.ownerRole,
      shareRate: report.shareRate,
      shareChangeRate: report.shareChangeRate,
    },
  };
}

function directionFor(changeCount: number): Pick<
  InsiderTransaction,
  "transactionCode" | "acquiredDisposedCode" | "category" | "excludedReason"
> {
  if (changeCount < 0) {
    return {
      transactionCode: "DART_DECREASE",
      acquiredDisposedCode: "D",
      category: "eligible_sale",
      excludedReason: null,
    };
  }

  if (changeCount > 0) {
    return {
      transactionCode: "DART_INCREASE",
      acquiredDisposedCode: "A",
      category: "purchase_evidence",
      excludedReason: null,
    };
  }

  return {
    transactionCode: "DART_UNCHANGED",
    acquiredDisposedCode: null,
    category: "excluded",
    excludedReason: "unsupported_code",
  };
}

function groupReportsByReceipt(
  reports: readonly OpenDartElestockReport[],
): Map<string, OpenDartElestockReport[]> {
  const groups = new Map<string, OpenDartElestockReport[]>();

  for (const report of reports) {
    const group = groups.get(report.receiptNumber) ?? [];
    group.push(report);
    groups.set(report.receiptNumber, group);
  }

  return groups;
}

function transactionIdFor(report: OpenDartElestockReport, index: number): string {
  const owner = report.ownerName ?? "unknown-owner";
  return `${report.receiptNumber}:${index + 1}:${shortHash([
    report.issuer.corpCode,
    owner,
    String(report.shareChangeCount),
    String(report.shareCount),
  ].join("|"))}`;
}

function sourceHashFor(reports: readonly OpenDartElestockReport[]): string {
  return shortHash(JSON.stringify(reports.map((report) => report.raw)));
}

function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

function normalizeDecimal(value: string): string {
  const parsed = Number(value.replaceAll(",", ""));
  if (!Number.isFinite(parsed)) {
    return "0.00000000";
  }

  return parsed.toFixed(8);
}
