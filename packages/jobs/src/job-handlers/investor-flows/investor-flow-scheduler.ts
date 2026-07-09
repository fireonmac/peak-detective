import {
  formatKstDateTime,
  kstDate,
  nextDailyKstScheduledRun,
  type DailyKstScheduleConfig,
} from "../../scheduler/daily-kst-schedule.js";

export type InvestorFlowScheduleClockConfig = DailyKstScheduleConfig;

export function nextInvestorFlowScheduledRun(
  now: Date,
  config: InvestorFlowScheduleClockConfig,
): Date {
  return nextDailyKstScheduledRun(now, config);
}

export { formatKstDateTime, kstDate };
