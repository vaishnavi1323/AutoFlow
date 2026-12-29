const INLINE_DELAY_THRESHOLD_SECONDS = 15;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes a DELAY action step.
 * - For delays <= 15s, waits inline inside the worker.
 * - For delays > 15s, signals the worker to move the BullMQ job to delayed state
 *   so worker concurrency is not blocked.
 */
export async function executeDelay(config) {
  const delaySeconds = Math.min(Math.max(Number(config.delaySeconds) || 1, 1), 300);
  const resolvedInput = { delaySeconds };

  if (delaySeconds <= INLINE_DELAY_THRESHOLD_SECONDS) {
    await sleep(delaySeconds * 1000);
    return {
      resolvedInput,
      output: {
        mode: 'inline',
        delayedSeconds: delaySeconds,
      },
      rescheduled: false,
    };
  }

  return {
    resolvedInput,
    output: {
      mode: 'rescheduled',
      delayedSeconds: delaySeconds,
      resumeAt: new Date(Date.now() + delaySeconds * 1000).toISOString(),
    },
    rescheduled: true,
    delayMs: delaySeconds * 1000,
  };
}
