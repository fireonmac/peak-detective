export function changePercent(value: number, compareValue: number | null): number | null {
  if (compareValue === null || compareValue === 0) {
    return null;
  }

  return (value - compareValue) / compareValue * 100;
}

export function formatKrw(value: number): string {
  return value.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}

export function formatUsd(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function formatIndex(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function formatChangePercent(value: number | null): string {
  if (value === null) {
    return "--";
  }

  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}
