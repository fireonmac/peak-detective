export interface SequentialTaskRunnerOptions<TItem, TValue> {
  items: readonly TItem[];
  execute: (item: TItem, context: SequentialTaskContext) => Promise<TValue>;
  delayMs?: number;
  timeoutMs?: number;
  maxItemsPerRun?: number;
  now?: () => Date;
}

export interface SequentialTaskContext {
  signal: AbortSignal;
}

export interface SequentialTaskRun<TItem, TValue> {
  attemptedCount: number;
  successCount: number;
  failureCount: number;
  results: SequentialTaskResult<TItem, TValue>[];
}

export type SequentialTaskResult<TItem, TValue> =
  | {
      ok: true;
      item: TItem;
      value: TValue;
      durationMs: number;
    }
  | {
      ok: false;
      item: TItem;
      error: Error;
      durationMs: number;
    };

export async function runSequentialTasks<TItem, TValue>(
  options: SequentialTaskRunnerOptions<TItem, TValue>,
): Promise<SequentialTaskRun<TItem, TValue>> {
  const delayMs = options.delayMs ?? 0;
  const items = options.maxItemsPerRun === undefined
    ? options.items
    : options.items.slice(0, options.maxItemsPerRun);
  const results: SequentialTaskResult<TItem, TValue>[] = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]!;
    const startedAt = options.now?.() ?? new Date();
    const controller = new AbortController();

    try {
      const value = await withTimeout(
        options.execute(item, { signal: controller.signal }),
        options.timeoutMs,
        controller,
      );
      results.push({
        ok: true,
        item,
        value,
        durationMs: durationMs(startedAt, options.now?.() ?? new Date()),
      });
    } catch (error) {
      results.push({
        ok: false,
        item,
        error: toError(error),
        durationMs: durationMs(startedAt, options.now?.() ?? new Date()),
      });
    }

    if (index < items.length - 1 && delayMs > 0) {
      await delay(delayMs);
    }
  }

  return {
    attemptedCount: results.length,
    successCount: results.filter((result) => result.ok).length,
    failureCount: results.filter((result) => !result.ok).length,
    results,
  };
}

async function withTimeout<TValue>(
  promise: Promise<TValue>,
  timeoutMs: number | undefined,
  controller: AbortController,
): Promise<TValue> {
  if (timeoutMs === undefined || timeoutMs <= 0) {
    return promise;
  }

  let timeout: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => {
      controller.abort();
      reject(new Error(`Task timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timeout!);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function durationMs(startedAt: Date, finishedAt: Date): number {
  return Math.max(0, finishedAt.getTime() - startedAt.getTime());
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
