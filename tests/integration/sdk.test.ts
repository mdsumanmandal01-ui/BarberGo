import { describe, expect, it, vi } from 'vitest';
import { createBarberGoClient } from '../../packages/sdk/src/index.js';

describe('@barbergo/sdk', () => {
  it('transmits crashes, logs, and login events with sanitization', async () => {
    const calls: Array<{ url: string; body: any; headers: any }> = [];
    const mockFetch: typeof fetch = vi.fn(async (input, init) => {
      calls.push({
        url: String(input),
        body: JSON.parse(String(init?.body)),
        headers: init?.headers,
      });
      return new Response(JSON.stringify({ accepted: true }), {
        status: 202,
        headers: { 'content-type': 'application/json' },
      });
    });

    const client = createBarberGoClient({
      endpoint: 'https://api.barbergo.test',
      apiKey: 'bg_live_test_key_123456',
      environment: 'staging',
      release: '1.2.3',
      service: 'payments',
      fetchImpl: mockFetch,
    });

    const crashRes = await client.captureCrash({
      errorType: 'RangeError',
      message: 'Out of bounds',
      context: { apiKey: 'should-redact', userId: 'u_1' },
    });
    expect(crashRes.ok).toBe(true);
    expect(calls[0]!.url).toBe('https://api.barbergo.test/api/v1/ingest/crashes');
    expect(calls[0]!.body.context.apiKey).toBe('[REDACTED]');
    expect(calls[0]!.body.context.userId).toBe('u_1');

    const logRes = await client.captureLog({
      level: 'warn',
      message: 'Slow query detected',
    });
    expect(logRes.ok).toBe(true);
    expect(calls[1]!.body.service).toBe('payments');

    const loginRes = await client.captureLoginEvent({
      outcome: 'success',
      actorIdentifier: 'alice@example.com',
      // @ts-expect-error testing runtime stripping of forbidden credential fields
      password: 'do-not-send-password',
    });
    expect(loginRes.ok).toBe(true);
    expect(calls[2]!.body.password).toBeUndefined();
  });

  it('retries on 503 and does not retry on 400', async () => {
    let attempt503 = 0;
    const retryFetch: typeof fetch = vi.fn(async () => {
      attempt503++;
      if (attempt503 < 3) {
        return new Response('Service Unavailable', { status: 503 });
      }
      return new Response(JSON.stringify({ accepted: true }), {
        status: 202,
        headers: { 'content-type': 'application/json' },
      });
    });

    const client = createBarberGoClient({
      endpoint: 'https://api.barbergo.test',
      apiKey: 'bg_live_test_key_123456',
      maxRetries: 2,
      retryBaseDelayMs: 5,
      fetchImpl: retryFetch,
    });

    const res = await client.captureLog({ level: 'info', message: 'retry test' });
    expect(res.ok).toBe(true);
    expect(res.attempts).toBe(3);

    const badReqFetch: typeof fetch = vi.fn(async () => {
      return new Response(JSON.stringify({ error: { message: 'Bad request' } }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    });

    const clientNoRetry = createBarberGoClient({
      endpoint: 'https://api.barbergo.test',
      apiKey: 'bg_live_test_key_123456',
      maxRetries: 2,
      retryBaseDelayMs: 5,
      fetchImpl: badReqFetch,
    });

    const badRes = await clientNoRetry.captureLog({ level: 'info', message: '400 test' });
    expect(badRes.ok).toBe(false);
    expect(badRes.attempts).toBe(1);
  });
});
