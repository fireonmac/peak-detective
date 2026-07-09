import { expect, test } from "vitest";
import {
  formatKstDateTime,
  nextInvestorFlowScheduledRun,
} from "../src/job-handlers/investor-flows/investor-flow-scheduler.js";

const defaultConfig = {
  runAtKst: {
    hour: 18,
    minute: 30,
  },
  skipWeekends: true,
};

test("schedules the same KST day before the configured run time", () => {
  const nextRun = nextInvestorFlowScheduledRun(
    new Date("2026-07-09T08:00:00.000Z"),
    defaultConfig,
  );

  expect(nextRun.toISOString()).toBe("2026-07-09T09:30:00.000Z");
  expect(formatKstDateTime(nextRun)).toBe("2026-07-09 18:30 KST");
});

test("schedules the next weekday after the configured run time", () => {
  const nextRun = nextInvestorFlowScheduledRun(
    new Date("2026-07-10T10:00:00.000Z"),
    defaultConfig,
  );

  expect(nextRun.toISOString()).toBe("2026-07-13T09:30:00.000Z");
  expect(formatKstDateTime(nextRun)).toBe("2026-07-13 18:30 KST");
});
