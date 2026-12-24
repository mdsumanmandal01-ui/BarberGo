import { logIngestSchema } from '@barbergo/shared';
import { sanitizeMetadata } from './sanitization.js';
import type { CaptureLogInput } from './types.js';

export function buildLogPayload(
  input: CaptureLogInput,
  defaults: { environment: string; service?: string },
) {
  return logIngestSchema.parse({
    ...input,
    environment: input.environment ?? defaults.environment,
    service: input.service ?? defaults.service,
    context: sanitizeMetadata(input.context),
    timestamp: input.timestamp ?? new Date().toISOString(),
  });
}
