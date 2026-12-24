import type { TransportResult } from './types.js';

export interface TransportOptions {
  endpoint: string;
  apiKey: string;
  timeoutMs: number;
  maxRetries: number;
  retryBaseDelayMs: number;
  fetchImpl: typeof fetch;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

export async function sendEvent(
  options: TransportOptions,
  path: string,
  payload: unknown,
): Promise<TransportResult> {
  const base = options.endpoint.replace(/\/+$/, '');
  const url = `${base}${path}`;
  let attempts = 0;

  while (attempts <= options.maxRetries) {
    attempts += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);

    try {
      const response = await options.fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-barbergo-key': options.apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timer);

      let data: unknown;
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        data = await response.json().catch(() => undefined);
      }

      if (response.ok) {
        return { ok: true, status: response.status, attempts, data };
      }

      if (!isRetryableStatus(response.status) || attempts > options.maxRetries) {
        return {
          ok: false,
          status: response.status,
          attempts,
          data,
          error: `BarberGo ingestion failed with status ${response.status}`,
        };
      }
    } catch (err) {
      clearTimeout(timer);
      if (attempts > options.maxRetries) {
        return {
          ok: false,
          status: 0,
          attempts,
          error: err instanceof Error ? err.message : 'Network error',
        };
      }
    }

    const delay = options.retryBaseDelayMs * Math.pow(2, attempts - 1);
    await sleep(delay);
  }

  return { ok: false, status: 0, attempts, error: 'Max retries exceeded' };
}
