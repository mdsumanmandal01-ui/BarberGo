import { crashIngestSchema } from '@barbergo/shared';
import { sanitizeMetadata } from './sanitization.js';
import type { CaptureCrashInput } from './types.js';

export function buildCrashPayload(
  input: CaptureCrashInput | Error,
  defaults: { environment: string; release?: string },
) {
  if (input instanceof Error) {
    return crashIngestSchema.parse({
      errorType: input.name || 'Error',
      message: input.message || 'Unknown error',
      stackTrace: input.stack,
      severity: 'error',
      release: defaults.release,
      environment: defaults.environment,
      context: {},
      occurredAt: new Date().toISOString(),
    });
  }

  return crashIngestSchema.parse({
    ...input,
    environment: input.environment ?? defaults.environment,
    release: input.release ?? defaults.release,
    context: sanitizeMetadata(input.context),
    occurredAt: input.occurredAt ?? new Date().toISOString(),
  });
}
