import { koIntegerFormatter } from "./number.ts";

const KST_TIME_ZONE = "Asia/Seoul";
const MILLISECONDS_PER_DAY = 86_400_000;

const kstDatePartsFormatter = new Intl.DateTimeFormat("en-CA", {
  day: "2-digit",
  month: "2-digit",
  timeZone: KST_TIME_ZONE,
  year: "numeric",
});

const kstDateTitleFormatter = new Intl.DateTimeFormat("ko-KR", {
  day: "2-digit",
  month: "long",
  timeZone: KST_TIME_ZONE,
  year: "numeric",
});

const kstMonthDayFormatter = new Intl.DateTimeFormat("ko-KR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: KST_TIME_ZONE,
});

const kstDateTimeFormatter = new Intl.DateTimeFormat("ko-KR", {
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  month: "2-digit",
  timeZone: KST_TIME_ZONE,
});

export function formatKstDate(value: Date): string {
  return kstDateTitleFormatter.format(value);
}

export function formatKstDateTime(value: Date): string {
  return kstDateTimeFormatter.format(value);
}

export function formatKstMonthDay(value: Date): string {
  return kstMonthDayFormatter.format(value);
}

export function relativeKstDate(value: Date, base: Date): string {
  const days = daysBetweenKstDates(value, base);

  if (days <= 0) {
    return "오늘";
  }

  if (days >= 365) {
    return `${Math.floor(days / 365)}년 전`;
  }

  return `${koIntegerFormatter.format(days)}일 전`;
}

function daysBetweenKstDates(value: Date, base: Date): number {
  const start = kstDayNumber(value);
  const end = kstDayNumber(base);
  return Math.max(0, end - start);
}

function kstDayNumber(value: Date): number {
  const parts = kstDatePartsFormatter.formatToParts(value);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  return Math.floor(Date.UTC(year, month - 1, day) / MILLISECONDS_PER_DAY);
}
