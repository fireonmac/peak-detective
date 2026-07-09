import { expect, test } from "vitest";
import {
  createOpenDartElestockBoardService,
  toOpenDartElestockRepositoryInputs,
} from "../src/index.ts";

const issuers = [
  { corpCode: "00126380", stockCode: "005930", displayName: "삼성전자" },
  { corpCode: "00164779", stockCode: "000660", displayName: "SK하이닉스" },
];

test("OpenDART elestock board service maps ownership changes into board rows", async () => {
  const service = createOpenDartElestockBoardService({
    apiKey: "test-key",
    issuers,
    now: () => new Date("2026-07-05T00:00:00.000Z"),
    fetch: async (url) => {
      const corpCode = new URL(String(url)).searchParams.get("corp_code");

      return jsonResponse({
        status: "000",
        message: "정상",
        list: [
          {
            rcept_no: corpCode === "00126380" ? "20260705000001" : "20260705000002",
            rcept_dt: corpCode === "00126380" ? "20260704" : "20260703",
            corp_code: corpCode,
            corp_name: corpCode === "00126380" ? "삼성전자" : "SK하이닉스",
            repror: corpCode === "00126380" ? "홍길동" : "김하이닉",
            isu_exctv_rgist_at: "등기임원",
            isu_exctv_ofcps: corpCode === "00126380" ? "대표이사" : "사장",
            isu_main_shrholdr: "-",
            sp_stock_lmp_cnt: "10,000",
            sp_stock_lmp_irds_cnt: corpCode === "00126380" ? "-1,200" : "300",
            sp_stock_lmp_rate: "0.01",
            sp_stock_lmp_irds_rate: "-0.01",
          },
          ...(corpCode === "00164779"
            ? [
                {
                  rcept_no: "20260705000003",
                  rcept_dt: "20260702",
                  corp_code: corpCode,
                  corp_name: "SK하이닉스",
                  repror: "변동안",
                  isu_exctv_rgist_at: "비등기임원",
                  isu_exctv_ofcps: "담당",
                  isu_main_shrholdr: "-",
                  sp_stock_lmp_cnt: "5,000",
                  sp_stock_lmp_irds_cnt: "0",
                  sp_stock_lmp_rate: "0.01",
                  sp_stock_lmp_irds_rate: "0.00",
                },
              ]
            : []),
        ],
      });
    },
  });

  const board = await service.getInsiderSaleBoard();

  expect(board).toMatchObject({
    status: "fresh",
    statusLabel: "OpenDART 연결됨",
    sourceLabel: "OpenDART 임원·주요주주 소유보고 · 보유 증감 기준 · 투자 판단 아님",
  });
  expect(board.rows).toHaveLength(3);
  expect(board.rows[0]).toMatchObject({
    issuerSymbol: "005930",
    issuerName: "삼성전자",
    ownerName: "홍길동",
    ownerRole: "등기임원 · 대표이사",
    direction: "sale",
    transactionCategory: "eligible_sale",
    transactionCode: "DART_DECREASE",
    shares: "1200",
    sourceUrl: "https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260705000001",
  });
  expect(board.rows[1]).toMatchObject({
    issuerSymbol: "000660",
    issuerName: "SK하이닉스",
    direction: "purchase",
    transactionCategory: "purchase_evidence",
    transactionCode: "DART_INCREASE",
    shares: "300",
  });
  expect(board.rows[2]).toMatchObject({
    issuerSymbol: "000660",
    issuerName: "SK하이닉스",
    ownerName: "변동안",
    direction: "neutral",
    transactionCategory: "excluded",
    excludedReason: "unsupported_code",
    transactionCode: "DART_UNCHANGED",
    shares: "0",
  });
  expect(board.summary).toEqual({
    displayedTransactions: 3,
    excludedReasons: [{ reason: "unsupported_code", count: 1 }],
    excludedTransactions: 1,
    filingsScanned: 2,
    transactionsScanned: 3,
  });
});

test("OpenDART elestock reports can be converted into repository inputs", async () => {
  const service = createOpenDartElestockBoardService({
    apiKey: "test-key",
    issuers,
    now: () => new Date("2026-07-05T00:00:00.000Z"),
    fetch: async (url) => {
      const corpCode = new URL(String(url)).searchParams.get("corp_code");

      return jsonResponse({
        status: "000",
        message: "정상",
        list: [
          {
            rcept_no: "20260705000001",
            rcept_dt: "20260704",
            corp_code: corpCode,
            corp_name: "삼성전자",
            repror: "홍길동",
            isu_exctv_rgist_at: "등기임원",
            isu_exctv_ofcps: "대표이사",
            isu_main_shrholdr: "-",
            sp_stock_lmp_cnt: "10,000",
            sp_stock_lmp_irds_cnt: "-1,200",
            sp_stock_lmp_rate: "0.01",
            sp_stock_lmp_irds_rate: "-0.01",
          },
        ],
      });
    },
  });
  const board = await service.getInsiderSaleBoard();
  const inputs = toOpenDartElestockRepositoryInputs(
    board.rows.map((row) => ({
      receiptNumber: row.accessionNumber,
      receiptDate: row.filedAt,
      issuer: issuers[0],
      issuerName: row.issuerName,
      ownerName: row.ownerName,
      ownerRole: row.ownerRole,
      ownerRelationship: {
        isRegisteredExecutive: true,
        officerTitle: "대표이사",
        isMajorShareholder: false,
      },
      shareCount: 10_000,
      shareChangeCount: -1_200,
      shareRate: "0.01",
      shareChangeRate: "-0.01",
      sourceUrl: row.sourceUrl,
      raw: { rcept_no: row.accessionNumber },
    })),
    { receivedAt: new Date("2026-07-05T00:00:00.000Z") },
  );

  expect(inputs).toHaveLength(1);
  expect(inputs[0].filing).toMatchObject({
    source: "opendart-elestock",
    issuerCik: "00126380",
    accessionNumber: "20260705000001",
    formType: "DART_ELESTOCK",
    parseStatus: "parsed",
    metadata: {
      issuerName: "삼성전자",
      issuerTradingSymbol: "005930",
      issuerCorpCode: "00126380",
    },
  });
  expect(inputs[0].transactions[0]).toMatchObject({
    reportingOwnerName: "홍길동",
    transactionCode: "DART_DECREASE",
    acquiredDisposedCode: "D",
    shares: "1200.00000000",
    postTransactionShares: "10000.00000000",
    category: "eligible_sale",
    plannedStatus: "unknown",
  });
});

test("OpenDART elestock board service reports missing API key", async () => {
  const service = createOpenDartElestockBoardService({
    apiKey: undefined,
    issuers,
    now: () => new Date("2026-07-05T00:00:00.000Z"),
  });

  const board = await service.getInsiderSaleBoard();

  expect(board).toMatchObject({
    status: "failed",
    statusLabel: "OpenDART 키 없음",
    failureMessage: "OPENDART_API_KEY가 설정되지 않았습니다.",
    rows: [],
  });
});

test("OpenDART elestock board service reports schema failure", async () => {
  const service = createOpenDartElestockBoardService({
    apiKey: "test-key",
    issuers,
    now: () => new Date("2026-07-05T00:00:00.000Z"),
    fetch: async () => jsonResponse({
      status: "000",
      message: "정상",
      list: "not-a-list",
    }),
  });

  const board = await service.getInsiderSaleBoard();

  expect(board).toMatchObject({
    status: "failed",
    statusLabel: "OpenDART 확인 실패",
  });
  expect(board.failureMessage).toContain("OpenDART elestock JSON did not match schema");
});

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    headers: { "content-type": "application/json" },
    status: 200,
  });
}
