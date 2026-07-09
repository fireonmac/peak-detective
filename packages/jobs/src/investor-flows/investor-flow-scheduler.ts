export interface InvestorFlowScheduleClockConfig {
  runAtKst: {
    hour: number;
    minute: number;
  };
  skipWeekends: boolean;
}

const kstOffsetMs = 9 * 60 * 60 * 1000;

export function nextInvestorFlowScheduledRun(
  now: Date,
  config: InvestorFlowScheduleClockConfig,
): Date {
  const today = kstDateParts(now);
  let candidate = utcDateFromKstParts({
    year: today.year,
    month: today.month,
    day: today.day,
    hour: config.runAtKst.hour,
    minute: config.runAtKst.minute,
  });

  if (candidate <= now) {
    candidate = addKstDays(candidate, 1);
  }

  while (config.skipWeekends && isWeekendKst(candidate)) {
    candidate = addKstDays(candidate, 1);
  }

  return candidate;
}

export function kstDate(date: Date): string {
  const parts = kstDateParts(date);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function formatKstDateTime(date: Date): string {
  const parts = kstDateParts(date);
  const kst = new Date(date.getTime() + kstOffsetMs);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)} ${pad2(kst.getUTCHours())}:${pad2(kst.getUTCMinutes())} KST`;
}

function kstDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
} {
  const kst = new Date(date.getTime() + kstOffsetMs);

  return {
    year: kst.getUTCFullYear(),
    month: kst.getUTCMonth() + 1,
    day: kst.getUTCDate(),
    dayOfWeek: kst.getUTCDay(),
  };
}

function utcDateFromKstParts(parts: {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}): Date {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour - 9, parts.minute));
}

function addKstDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function isWeekendKst(date: Date): boolean {
  const day = kstDateParts(date).dayOfWeek;
  return day === 0 || day === 6;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}
