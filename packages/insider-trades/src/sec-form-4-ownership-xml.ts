import { XMLParser, XMLValidator } from "fast-xml-parser";
import { z } from "zod";

export const secForm4DocumentTypeSchema = z.enum(["4", "4/A"]);
export type SecForm4DocumentType = z.infer<typeof secForm4DocumentTypeSchema>;

export const secForm4PlannedStatusSchema = z.enum(["yes", "no", "unknown"]);
export type SecForm4PlannedStatus = z.infer<typeof secForm4PlannedStatusSchema>;

export const secForm4TransactionCategorySchema = z.enum(["eligible_sale", "purchase_evidence", "excluded"]);
export type SecForm4TransactionCategory = z.infer<typeof secForm4TransactionCategorySchema>;

export const secForm4ExcludedReasonSchema = z.enum([
  "award",
  "gift",
  "missing_price",
  "missing_shares",
  "not_disposition",
  "option_exercise",
  "tax_withholding",
  "unsupported_code",
]);
export type SecForm4ExcludedReason = z.infer<typeof secForm4ExcludedReasonSchema>;

export interface SecForm4ParseContext {
  accessionNumber: string;
  sourceUrl: string;
  receivedAt: Date;
}

export interface SecForm4OwnershipDocument {
  accessionNumber: string;
  sourceUrl: string;
  receivedAt: Date;
  documentType: SecForm4DocumentType;
  periodOfReport: Date;
  issuer: SecForm4Issuer;
  reportingOwners: SecForm4ReportingOwner[];
  aff10b5One: boolean | null;
  footnotes: SecForm4Footnote[];
  nonDerivativeTransactions: SecForm4NonDerivativeTransaction[];
}

export interface SecForm4Issuer {
  cik: string;
  name: string;
  tradingSymbol: string;
}

export interface SecForm4ReportingOwner {
  cik: string;
  name: string;
  relationship: {
    isDirector: boolean;
    isOfficer: boolean;
    isTenPercentOwner: boolean;
    isOther: boolean;
    officerTitle: string | null;
    otherText: string | null;
  };
}

export interface SecForm4Footnote {
  id: string;
  text: string;
}

export interface SecForm4NonDerivativeTransaction {
  transactionId: string;
  reportingOwnerCik: string | null;
  securityTitle: string;
  transactionDate: Date;
  transactionCode: string;
  acquiredDisposedCode: "A" | "D" | null;
  shares: string | null;
  pricePerShare: string | null;
  postTransactionShares: string | null;
  directOrIndirectOwnership: "D" | "I" | null;
  footnoteIds: string[];
  footnoteTexts: string[];
  plannedStatus: SecForm4PlannedStatus;
  category: SecForm4TransactionCategory;
  excludedReason: SecForm4ExcludedReason | null;
}

export type SecForm4ParseResult =
  | {
      ok: true;
      document: SecForm4OwnershipDocument;
    }
  | {
      ok: false;
      reason: "invalid_xml" | "unsupported_document_type" | "missing_required_field";
      message: string;
    };

const xmlParser = new XMLParser({
  attributeNamePrefix: "@_",
  ignoreAttributes: false,
  parseAttributeValue: false,
  parseTagValue: false,
  trimValues: true,
});

export function parseSecForm4OwnershipXml(
  xml: string,
  context: SecForm4ParseContext,
): SecForm4ParseResult {
  const root = parseXml(xml);
  if (!isRecord(root)) {
    return parseFailure("invalid_xml", "Ownership XML did not parse into an object.");
  }

  const ownershipDocument = readRecord(root.ownershipDocument);
  if (ownershipDocument === null) {
    return parseFailure("missing_required_field", "Missing ownershipDocument root.");
  }

  const documentType = readText(ownershipDocument.documentType);
  if (documentType !== "4" && documentType !== "4/A") {
    return parseFailure(
      "unsupported_document_type",
      `Unsupported ownership document type: ${documentType ?? "unknown"}.`,
    );
  }

  const issuer = readIssuer(ownershipDocument.issuer);
  const periodOfReport = readDate(ownershipDocument.periodOfReport);
  if (issuer === null || periodOfReport === null) {
    return parseFailure(
      "missing_required_field",
      "Missing issuer or periodOfReport in ownership document.",
    );
  }

  const footnotes = readFootnotes(ownershipDocument.footnotes);
  const footnoteTextById = new Map(footnotes.map((footnote) => [footnote.id, footnote.text]));
  const aff10b5One = readBoolean(ownershipDocument.aff10b5One);
  const reportingOwners = arrayify(ownershipDocument.reportingOwner)
    .map(readReportingOwner)
    .filter((owner): owner is SecForm4ReportingOwner => owner !== null);
  const primaryOwner = reportingOwners[0] ?? null;

  return {
    ok: true,
    document: {
      accessionNumber: context.accessionNumber,
      sourceUrl: context.sourceUrl,
      receivedAt: context.receivedAt,
      documentType,
      periodOfReport,
      issuer,
      reportingOwners,
      aff10b5One,
      footnotes,
      nonDerivativeTransactions: readNonDerivativeTransactions(
        ownershipDocument.nonDerivativeTable,
        primaryOwner,
        footnoteTextById,
        aff10b5One,
      ),
    },
  };
}

function parseXml(xml: string): unknown {
  const validationResult = XMLValidator.validate(xml);
  if (validationResult !== true) {
    return null;
  }

  try {
    return xmlParser.parse(xml);
  } catch {
    return null;
  }
}

function readIssuer(value: unknown): SecForm4Issuer | null {
  const issuer = readRecord(value);
  if (issuer === null) {
    return null;
  }

  const cik = readText(issuer.issuerCik);
  const name = readText(issuer.issuerName);
  const tradingSymbol = readText(issuer.issuerTradingSymbol);

  if (cik === null || name === null || tradingSymbol === null) {
    return null;
  }

  return { cik, name, tradingSymbol };
}

function readReportingOwner(value: unknown): SecForm4ReportingOwner | null {
  const owner = readRecord(value);
  if (owner === null) {
    return null;
  }

  const ownerId = readRecord(owner.reportingOwnerId);
  const relationship = readRecord(owner.reportingOwnerRelationship);
  const cik = readText(ownerId?.rptOwnerCik);
  const name = readText(ownerId?.rptOwnerName);

  if (cik === null || name === null) {
    return null;
  }

  return {
    cik,
    name,
    relationship: {
      isDirector: readBoolean(relationship?.isDirector) ?? false,
      isOfficer: readBoolean(relationship?.isOfficer) ?? false,
      isTenPercentOwner: readBoolean(relationship?.isTenPercentOwner) ?? false,
      isOther: readBoolean(relationship?.isOther) ?? false,
      officerTitle: readText(relationship?.officerTitle),
      otherText: readText(relationship?.otherText),
    },
  };
}

function readFootnotes(value: unknown): SecForm4Footnote[] {
  const footnotes = readRecord(value);
  if (footnotes === null) {
    return [];
  }

  return arrayify(footnotes.footnote)
    .map((footnote) => {
      const footnoteRecord = readRecord(footnote);
      const id = readText(footnoteRecord?.["@_id"]);
      const text = readText(footnoteRecord?.["#text"]);
      return id === null || text === null ? null : { id, text };
    })
    .filter((footnote): footnote is SecForm4Footnote => footnote !== null);
}

function readNonDerivativeTransactions(
  value: unknown,
  primaryOwner: SecForm4ReportingOwner | null,
  footnoteTextById: Map<string, string>,
  aff10b5One: boolean | null,
): SecForm4NonDerivativeTransaction[] {
  const table = readRecord(value);
  if (table === null) {
    return [];
  }

  return arrayify(table.nonDerivativeTransaction)
    .map((transaction, index) =>
      readNonDerivativeTransaction(
        transaction,
        index,
        primaryOwner,
        footnoteTextById,
        aff10b5One,
      ),
    )
    .filter(
      (transaction): transaction is SecForm4NonDerivativeTransaction =>
        transaction !== null,
    );
}

function readNonDerivativeTransaction(
  value: unknown,
  index: number,
  primaryOwner: SecForm4ReportingOwner | null,
  footnoteTextById: Map<string, string>,
  aff10b5One: boolean | null,
): SecForm4NonDerivativeTransaction | null {
  const transaction = readRecord(value);
  if (transaction === null) {
    return null;
  }

  const transactionCoding = readRecord(transaction.transactionCoding);
  const transactionAmounts = readRecord(transaction.transactionAmounts);
  const postTransactionAmounts = readRecord(transaction.postTransactionAmounts);
  const ownershipNature = readRecord(transaction.ownershipNature);

  const transactionDate = readDate(readRecord(transaction.transactionDate)?.value);
  const transactionCode = readText(transactionCoding?.transactionCode);
  const securityTitle = readText(readRecord(transaction.securityTitle)?.value);

  if (transactionDate === null || transactionCode === null || securityTitle === null) {
    return null;
  }

  const footnoteIds = collectFootnoteIds(transaction);
  const footnoteTexts = footnoteIds
    .map((id) => footnoteTextById.get(id))
    .filter((text): text is string => text !== undefined);
  const shares = readText(readRecord(transactionAmounts?.transactionShares)?.value);
  const pricePerShare = readText(readRecord(transactionAmounts?.transactionPricePerShare)?.value);
  const acquiredDisposedCode = readAcquiredDisposedCode(
    readRecord(transactionAmounts?.transactionAcquiredDisposedCode)?.value,
  );
  const { category, excludedReason } = classifyTransaction({
    acquiredDisposedCode,
    pricePerShare,
    shares,
    transactionCode,
  });

  return {
    transactionId: `${primaryOwner?.cik ?? "unknown-owner"}:${transactionDate.toISOString().slice(0, 10)}:${transactionCode}:${index}`,
    reportingOwnerCik: primaryOwner?.cik ?? null,
    securityTitle,
    transactionDate,
    transactionCode,
    acquiredDisposedCode,
    shares,
    pricePerShare,
    postTransactionShares: readText(
      readRecord(postTransactionAmounts?.sharesOwnedFollowingTransaction)?.value,
    ),
    directOrIndirectOwnership: readDirectOrIndirectOwnership(
      readRecord(ownershipNature?.directOrIndirectOwnership)?.value,
    ),
    footnoteIds,
    footnoteTexts,
    plannedStatus: plannedStatusFor(footnoteTexts, aff10b5One),
    category,
    excludedReason,
  };
}

function classifyTransaction(input: {
  acquiredDisposedCode: "A" | "D" | null;
  pricePerShare: string | null;
  shares: string | null;
  transactionCode: string;
}): Pick<SecForm4NonDerivativeTransaction, "category" | "excludedReason"> {
  if (input.transactionCode === "S") {
    if (input.acquiredDisposedCode !== "D") {
      return { category: "excluded", excludedReason: "not_disposition" };
    }

    if (input.shares === null) {
      return { category: "excluded", excludedReason: "missing_shares" };
    }

    if (input.pricePerShare === null) {
      return { category: "excluded", excludedReason: "missing_price" };
    }

    return { category: "eligible_sale", excludedReason: null };
  }

  if (input.transactionCode === "P") {
    return { category: "purchase_evidence", excludedReason: null };
  }

  if (input.transactionCode === "F") {
    return { category: "excluded", excludedReason: "tax_withholding" };
  }

  if (input.transactionCode === "G") {
    return { category: "excluded", excludedReason: "gift" };
  }

  if (input.transactionCode === "M") {
    return { category: "excluded", excludedReason: "option_exercise" };
  }

  if (input.transactionCode === "A") {
    return { category: "excluded", excludedReason: "award" };
  }

  return { category: "excluded", excludedReason: "unsupported_code" };
}

function collectFootnoteIds(value: unknown): string[] {
  const ids: string[] = [];

  function visit(node: unknown) {
    if (Array.isArray(node)) {
      for (const child of node) {
        visit(child);
      }
      return;
    }

    const record = readRecord(node);
    if (record === null) {
      return;
    }

    const id = readText(record["@_id"]);
    if (id !== null) {
      ids.push(id);
    }

    for (const child of Object.values(record)) {
      visit(child);
    }
  }

  visit(value);
  return [...new Set(ids)];
}

function plannedStatusFor(
  footnoteTexts: string[],
  aff10b5One: boolean | null,
): SecForm4PlannedStatus {
  if (footnoteTexts.some((text) => /10b5-1/i.test(text))) {
    return "yes";
  }

  if (aff10b5One === false) {
    return "no";
  }

  return "unknown";
}

function readDate(value: unknown): Date | null {
  const text = readText(value);
  if (text === null) {
    return null;
  }

  const date = new Date(`${text}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function readBoolean(value: unknown): boolean | null {
  const text = readText(value);
  if (text === "1" || text?.toLowerCase() === "true") {
    return true;
  }

  if (text === "0" || text?.toLowerCase() === "false") {
    return false;
  }

  return null;
}

function readAcquiredDisposedCode(value: unknown): "A" | "D" | null {
  const text = readText(value);
  return text === "A" || text === "D" ? text : null;
}

function readDirectOrIndirectOwnership(value: unknown): "D" | "I" | null {
  const text = readText(value);
  return text === "D" || text === "I" ? text : null;
}

function readText(value: unknown): string | null {
  if (typeof value === "string") {
    return value.length > 0 ? value : null;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return null;
}

function readRecord(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function arrayify(value: unknown): unknown[] {
  if (value === undefined || value === null) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

function parseFailure(
  reason: Extract<SecForm4ParseResult, { ok: false }>["reason"],
  message: string,
): SecForm4ParseResult {
  return { ok: false, reason, message };
}
