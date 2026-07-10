import { expect, test } from "vitest";
import { runSequentialTasks } from "../src/index.ts";

test("runSequentialTasks executes items sequentially and records partial failures", async () => {
  const calls: number[] = [];
  const run = await runSequentialTasks({
    items: [1, 2, 3],
    execute: async (item) => {
      calls.push(item);
      if (item === 2) {
        throw new Error("middle failed");
      }

      return item * 10;
    },
  });

  expect(calls).toEqual([1, 2, 3]);
  expect(run).toMatchObject({
    attemptedCount: 3,
    successCount: 2,
    failureCount: 1,
  });
  expect(run.results.map((result) => result.ok)).toEqual([true, false, true]);
});

test("runSequentialTasks aborts timed out tasks", async () => {
  let aborted = false;
  const run = await runSequentialTasks({
    items: ["slow"],
    timeoutMs: 1,
    execute: async (_item, context) =>
      new Promise<string>((_, reject) => {
        context.signal.addEventListener("abort", () => {
          aborted = true;
          reject(new Error("aborted"));
        });
      }),
  });

  expect(aborted).toBe(true);
  expect(run).toMatchObject({
    attemptedCount: 1,
    successCount: 0,
    failureCount: 1,
  });
  expect(run.results[0]).toMatchObject({
    ok: false,
    item: "slow",
  });
});

test("runSequentialTasks limits items per run", async () => {
  const run = await runSequentialTasks({
    items: ["a", "b", "c"],
    maxItemsPerRun: 2,
    execute: async (item) => item.toUpperCase(),
  });

  expect(run.attemptedCount).toBe(2);
  expect(run.results.map((result) => result.item)).toEqual(["a", "b"]);
});
