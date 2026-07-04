export type FreeSisGridTextKind = "stock-funds" | "credit-balance";

const columnsByKind = {
  "stock-funds": 7,
  "credit-balance": 9,
} as const satisfies Record<FreeSisGridTextKind, number>;

export function parseFreeSisGridText(value: string, kind: FreeSisGridTextKind): string[][] {
  const columnCount = columnsByKind[kind];
  const lines = value
    .replace(/\r/g, "\n")
    .split("\n")
    .flatMap((line) => line.split("\t"))
    .map((line) => line.trim())
    .filter(Boolean);

  const rows: string[][] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const date = lines[index];

    if (!isFreeSisDate(date)) {
      continue;
    }

    const cells = [date];

    for (let offset = 1; offset < columnCount; offset += 1) {
      const cell = lines[index + offset];

      if (!isFreeSisNumberCell(cell)) {
        break;
      }

      cells.push(cell);
    }

    if (cells.length === columnCount) {
      rows.push(cells);
      index += columnCount - 1;
    }
  }

  return dedupeRowsByDate(rows);
}

function isFreeSisDate(value: string | undefined): value is string {
  return typeof value === "string" && /^\d{4}\/\d{2}\/\d{2}$/.test(value);
}

function isFreeSisNumberCell(value: string | undefined): value is string {
  if (typeof value !== "string") {
    return false;
  }

  if (value === "-") {
    return true;
  }

  return /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(value);
}

function dedupeRowsByDate(rows: readonly string[][]): string[][] {
  const byDate = new Map<string, string[]>();

  for (const row of rows) {
    const [date] = row;

    if (date !== undefined) {
      byDate.set(date, row);
    }
  }

  return [...byDate.values()].sort((a, b) => a[0].localeCompare(b[0]));
}
