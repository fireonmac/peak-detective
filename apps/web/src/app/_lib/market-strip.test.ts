import { expect, test, vi } from "vitest";
import {
  createMemoryMarketStripCacheStore,
  createStaticMarketStripProvider,
  getCachedMarketStripSnapshot,
  getMarketStripSnapshot,
  parseFredCsv,
  parseYahooChart,
  warmMarketStripCache,
} from "./market-strip.ts";

test("parseFredCsv keeps numeric observations and skips blank rows", () => {
  expect(
    parseFredCsv(
      [
        "observation_date,DEXKOUS",
        "2026-07-06,1369.60",
        "2026-07-07,",
        "2026-07-08,1372.74",
      ].join("\n"),
      "DEXKOUS",
    ),
  ).toEqual([
    { observedAt: new Date("2026-07-06T00:00:00.000Z"), value: 1369.6 },
    { observedAt: new Date("2026-07-08T00:00:00.000Z"), value: 1372.74 },
  ]);
});

test("parseYahooChart normalizes the latest close against previous close metadata", () => {
  const result = parseYahooChart(
    {
      chart: {
        result: [
          {
            meta: {
              chartPreviousClose: 1370,
            },
            timestamp: [1783554900, 1783555200],
            indicators: {
              quote: [
                {
                  close: [1371.5, 1372.74],
                },
              ],
            },
          },
        ],
      },
    },
    {
      sourceKey: "KRW=X",
      sourceLabel: "Yahoo Finance KRW=X",
      receivedAt: new Date("2026-07-09T00:01:00.000Z"),
    },
  );

  expect(result).toMatchObject({
    ok: true,
    sourceLabel: "Yahoo Finance KRW=X",
    status: "fresh",
    points: [
      {
        value: 1370,
      },
      {
        observedAt: new Date("2026-07-09T00:00:00.000Z"),
        value: 1372.74,
      },
    ],
  });
});

test("getMarketStripSnapshot can swap the underlying provider without changing item contracts", async () => {
  const provider = createStaticMarketStripProvider(
    "fred-daily",
    new Map([
      [
        "DEXKOUS",
        [
          { observedAt: new Date("2026-07-06T00:00:00.000Z"), value: 1360 },
          { observedAt: new Date("2026-07-07T00:00:00.000Z"), value: 1370 },
        ],
      ],
      [
        "DEXJPUS",
        [
          { observedAt: new Date("2026-07-06T00:00:00.000Z"), value: 160 },
          { observedAt: new Date("2026-07-07T00:00:00.000Z"), value: 161 },
        ],
      ],
      [
        "DCOILWTICO",
        [
          { observedAt: new Date("2026-07-06T00:00:00.000Z"), value: 70 },
          { observedAt: new Date("2026-07-07T00:00:00.000Z"), value: 71.4 },
        ],
      ],
      [
        "NASDAQCOM",
        [
          { observedAt: new Date("2026-07-06T00:00:00.000Z"), value: 26000 },
          { observedAt: new Date("2026-07-07T00:00:00.000Z"), value: 26260 },
        ],
      ],
      [
        "CBBTCUSD",
        [
          { observedAt: new Date("2026-07-06T00:00:00.000Z"), value: 60000 },
          { observedAt: new Date("2026-07-07T00:00:00.000Z"), value: 63000 },
        ],
      ],
    ]),
    { sourceLabelPrefix: "Realtime", status: "fresh" },
  );

  const snapshot = await getMarketStripSnapshot({
    now: () => new Date("2026-07-08T00:00:00.000Z"),
    providers: [provider],
  });

  expect(snapshot.items[0]).toMatchObject({
    id: "usd-krw",
    formattedValue: "1,370",
    sourceLabel: "Realtime DEXKOUS",
    status: "fresh",
  });
  expect(snapshot.items[1]).toMatchObject({
    id: "jpy-krw",
    formattedValue: "850.93",
    sourceLabel: "Realtime DEXKOUS + Realtime DEXJPUS",
    status: "fresh",
  });
});

test("getMarketStripSnapshot keeps other strip items when one provider source fails", async () => {
  const provider = createStaticMarketStripProvider(
    "fred-daily",
    new Map([
      [
        "DEXKOUS",
        [
          { observedAt: new Date("2026-07-06T00:00:00.000Z"), value: 1360 },
          { observedAt: new Date("2026-07-07T00:00:00.000Z"), value: 1370 },
        ],
      ],
      [
        "DEXJPUS",
        [
          { observedAt: new Date("2026-07-06T00:00:00.000Z"), value: 160 },
          { observedAt: new Date("2026-07-07T00:00:00.000Z"), value: 161 },
        ],
      ],
    ]),
    { sourceLabelPrefix: "Realtime", status: "fresh" },
  );

  const snapshot = await getMarketStripSnapshot({
    now: () => new Date("2026-07-08T00:00:00.000Z"),
    providers: [provider],
  });

  expect(snapshot.items[0]).toMatchObject({
    id: "usd-krw",
    formattedValue: "1,370",
    status: "fresh",
  });
  expect(snapshot.items[1]).toMatchObject({
    id: "jpy-krw",
    formattedValue: "850.93",
    status: "fresh",
  });
  expect(snapshot.items[2]).toMatchObject({
    id: "wti",
    formattedValue: "--",
    status: "failed",
    message: "No static source for DCOILWTICO.",
  });
});

test("getMarketStripSnapshot builds the header market strip from FRED CSV series", async () => {
  const csvBySeries = new Map([
    [
      "DEXKOUS",
      [
        "observation_date,DEXKOUS",
        "2026-07-06,1360.00",
        "2026-07-07,1370.00",
      ].join("\n"),
    ],
    [
      "DEXJPUS",
      [
        "observation_date,DEXJPUS",
        "2026-07-06,160.00",
        "2026-07-07,161.00",
      ].join("\n"),
    ],
    [
      "DCOILWTICO",
      [
        "observation_date,DCOILWTICO",
        "2026-07-06,70.00",
        "2026-07-07,71.40",
      ].join("\n"),
    ],
    [
      "NASDAQCOM",
      [
        "observation_date,NASDAQCOM",
        "2026-07-06,26000.00",
        "2026-07-07,26260.00",
      ].join("\n"),
    ],
    [
      "CBBTCUSD",
      [
        "observation_date,CBBTCUSD",
        "2026-07-06,60000.00",
        "2026-07-07,63000.00",
      ].join("\n"),
    ],
  ]);

  const snapshot = await getMarketStripSnapshot({
    now: () => new Date("2026-07-08T00:00:00.000Z"),
    fetchFn: async (input) => {
      const url = String(input);
      const seriesId = new URL(url).searchParams.get("id");
      const body = seriesId === null ? null : csvBySeries.get(seriesId);

      return new Response(body ?? "", { status: body === undefined ? 404 : 200 });
    },
  });

  expect(snapshot.items.map((item) => item.label)).toEqual([
    "USD/KRW",
    "JPY/KRW",
    "WTI",
    "NASDAQ",
    "Gold",
    "BTC/USD",
  ]);
  expect(snapshot.items[0]).toMatchObject({
    formattedValue: "1,370",
    formattedChangePercent: "+0.74%",
    sourceLabel: "FRED DEXKOUS",
    status: "delayed",
  });
  expect(snapshot.items[1]).toMatchObject({
    formattedValue: "850.93",
    formattedChangePercent: "+0.11%",
  });
  expect(snapshot.items[4]).toMatchObject({
    formattedValue: "--",
    formattedChangePercent: "--",
    sourceLabel: "source pending",
    status: "missing",
  });
});

test("getCachedMarketStripSnapshot is read-only and returns missing when cache is empty", async () => {
  const cacheStore = createMemoryMarketStripCacheStore(new Map());
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

  try {
    const snapshot = await getCachedMarketStripSnapshot({
      cacheStore,
      now: () => new Date("2026-07-08T12:01:00.000Z"),
    });

    expect(snapshot.items[0]).toMatchObject({
      formattedValue: "--",
      status: "failed",
      message: "시장 지표를 불러오지 못했습니다.",
    });
    expect(consoleError).toHaveBeenCalledWith(
      "[market-strip] market strip cache is empty; run the warmer before rendering live values",
    );
  } finally {
    consoleError.mockRestore();
  }
});

test("warmMarketStripCache fills the TTL cache and read-only snapshot reuses it", async () => {
  const cacheStore = createMemoryMarketStripCacheStore(new Map());
  let fetchCount = 0;

  const warmed = await warmMarketStripCache({
    cacheStore,
    now: () => new Date("2026-07-08T12:01:00.000Z"),
    fetchFn: async () => {
      fetchCount += 1;

      return Response.json({
        chart: {
          result: [
            {
              meta: {
                chartPreviousClose: 100,
              },
              timestamp: [1783555200],
              indicators: {
                quote: [
                  {
                    close: [101],
                  },
                ],
              },
            },
          ],
        },
      });
    },
  });

  const cached = await getCachedMarketStripSnapshot({
    cacheStore,
    now: () => new Date("2026-07-08T12:02:00.000Z"),
  });

  expect(fetchCount).toBe(6);
  expect(cached).toBe(warmed);
  expect(warmed.items.map((item) => item.label)).toEqual([
    "USD/KRW",
    "JPY/KRW",
    "WTI",
    "NASDAQ",
    "Gold",
    "BTC/USD",
  ]);
  expect(warmed.items[0]).toMatchObject({
    formattedValue: "101",
    formattedChangePercent: "+1.00%",
    sourceLabel: "Yahoo Finance KRW=X",
    status: "fresh",
  });
});

test("getCachedMarketStripSnapshot can read stale cache after the fresh TTL expires", async () => {
  const cacheStore = createMemoryMarketStripCacheStore(new Map(), { staleTtlMs: 30 * 60 * 1000 });

  await warmMarketStripCache({
    cacheStore,
    ttlMs: 60 * 1000,
    now: () => new Date("2026-07-08T12:01:00.000Z"),
    fetchFn: async () =>
      Response.json({
        chart: {
          result: [
            {
              meta: {
                chartPreviousClose: 100,
              },
              timestamp: [1783555200],
              indicators: {
                quote: [
                  {
                    close: [101],
                  },
                ],
              },
            },
          ],
        },
      }),
  });

  const stale = await getCachedMarketStripSnapshot({
    cacheStore,
    now: () => new Date("2026-07-08T12:03:00.000Z"),
  });

  expect(stale.items[0]).toMatchObject({
    formattedValue: "101",
    status: "delayed",
    message: "마지막 정상 cache 값을 표시합니다.",
  });
});
