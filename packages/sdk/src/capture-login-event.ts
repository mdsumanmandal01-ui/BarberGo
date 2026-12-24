import { loginEventIngestSchema } from '@barbergo/shared';
import { sanitizeMetadata, stripForbiddenLoginFields } from './sanitization.js';
import type { CaptureLoginEventInput } from './types.js';

export function buildLoginEventPayload(
  input: CaptureLoginEventInput,
  defaults: { environment: string },
) {
  const stripped = stripForbiddenLoginFields(input as unknown as Record<string, unknown>);
  return loginEventIngestSchema.parse({
    ...stripped,
    environment: input.environment ?? defaults.environment,
    metadata: sanitizeMetadata(input.metadata),
    occurredAt: input.occurredAt ?? new Date().toISOString(),
  });
}
