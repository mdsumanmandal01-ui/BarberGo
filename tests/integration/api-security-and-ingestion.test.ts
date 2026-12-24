import { beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../apps/api/src/app.js';
import { loadEnv } from '../../apps/api/src/config/env.js';
import { hashToken } from '../../apps/api/src/utils/crypto.js';
import { createInMemoryPrisma } from '../fixtures/in-memory-prisma.js';

function extractCookie(setCookieHeader: string | string[] | undefined): string {
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  if (!raw) throw new Error('Expected Set-Cookie header');
  return raw.split(';')[0]!;
}

describe('BarberGo API Security, Isolation & Ingestion', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let prisma: ReturnType<typeof createInMemoryPrisma>;
  const sessionSecret = 'test-session-secret-at-least-32-chars-long';

  beforeEach(async () => {
    prisma = createInMemoryPrisma();
    const env = loadEnv({
      NODE_ENV: 'test',
      SESSION_SECRET: sessionSecret,
      RATE_LIMIT_AUTH_MAX: '5',
      RATE_LIMIT_INGEST_MAX: '50',
      RATE_LIMIT_API_MAX: '200',
    });
    app = await buildApp({ env, prisma, logger: false });
  });

  it('registers, logs in, returns profile, and logs out', async () => {
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'alice@barbergo.test',
        password: 'StrongPassword!2026',
        name: 'Alice',
        accountName: 'Alice Org',
      },
    });
    expect(reg.statusCode).toBe(201);
    const cookie = extractCookie(reg.headers['set-cookie']);

    const me = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.email).toBe('alice@barbergo.test');

    const logout = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { cookie },
    });
    expect(logout.statusCode).toBe(200);

    const meAfterLogout = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie },
    });
    expect(meAfterLogout.statusCode).toBe(401);
  });

  it('enforces project data isolation between different owners', async () => {
    const regA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'owner-a@barbergo.test',
        password: 'StrongPassword!2026',
        name: 'Owner A',
      },
    });
    const cookieA = extractCookie(regA.headers['set-cookie']);

    const regB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'owner-b@barbergo.test',
        password: 'StrongPassword!2026',
        name: 'Owner B',
      },
    });
    const cookieB = extractCookie(regB.headers['set-cookie']);

    const projA = await app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      headers: { cookie: cookieA },
      payload: { name: 'Service Alpha', environment: 'production' },
    });
    expect(projA.statusCode).toBe(201);
    const projectAId = projA.json().project.id;

    // Owner B must not be able to view Project A or its crashes
    const forbiddenGet = await app.inject({
      method: 'GET',
      url: `/api/v1/projects/${projectAId}/crashes`,
      headers: { cookie: cookieB },
    });
    expect(forbiddenGet.statusCode).toBe(403);
  });

  it('validates API keys, rotates/revokes them, and ingests crashes, logs, and login events with redaction', async () => {
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'dev@barbergo.test',
        password: 'StrongPassword!2026',
        name: 'Dev User',
      },
    });
    const cookie = extractCookie(reg.headers['set-cookie']);

    const projRes = await app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      headers: { cookie },
      payload: { name: 'Auth Gateway', environment: 'production' },
    });
    const projectId = projRes.json().project.id;

    const keyRes = await app.inject({
      method: 'POST',
      url: `/api/v1/projects/${projectId}/api-keys`,
      headers: { cookie },
      payload: { name: 'Primary Key' },
    });
    expect(keyRes.statusCode).toBe(201);
    const { apiKey, rawKey } = keyRes.json();
    expect(rawKey).toMatch(/^bg_live_/);

    // Reject missing or invalid API key
    const noKey = await app.inject({
      method: 'POST',
      url: '/api/v1/ingest/logs',
      payload: { level: 'info', message: 'hello' },
    });
    expect(noKey.statusCode).toBe(401);

    // Ingest crash twice with same stack/message -> grouped
    const crashPayload = {
      errorType: 'TypeError',
      message: 'Cannot read id of undefined',
      stackTrace: 'TypeError: Cannot read id\n    at handler (src/index.ts:10:5)',
      severity: 'fatal',
      context: {
        authorization: 'Bearer secret-jwt-token',
        route: '/checkout',
      },
    };
    const c1 = await app.inject({
      method: 'POST',
      url: '/api/v1/ingest/crashes',
      headers: { 'x-barbergo-key': rawKey },
      payload: crashPayload,
    });
    expect(c1.statusCode).toBe(202);

    const c2 = await app.inject({
      method: 'POST',
      url: '/api/v1/ingest/crashes',
      headers: { 'x-barbergo-key': rawKey },
      payload: crashPayload,
    });
    expect(c2.statusCode).toBe(202);
    expect(c2.json().crashId).toBe(c1.json().crashId);

    const crashesList = await app.inject({
      method: 'GET',
      url: `/api/v1/projects/${projectId}/crashes`,
      headers: { cookie },
    });
    expect(crashesList.statusCode).toBe(200);
    expect(crashesList.json().items[0].occurrenceCount).toBe(2);
    expect(crashesList.json().items[0].context.authorization).toBe('[REDACTED]');

    // Reject login event containing raw password
    const badLoginEvent = await app.inject({
      method: 'POST',
      url: '/api/v1/ingest/login-events',
      headers: { 'x-barbergo-key': rawKey },
      payload: {
        outcome: 'failure',
        actorIdentifier: 'user@example.com',
        password: 'plaintext-password',
      },
    });
    expect(badLoginEvent.statusCode).toBe(400);

    // Valid login event
    const okLoginEvent = await app.inject({
      method: 'POST',
      url: '/api/v1/ingest/login-events',
      headers: { 'x-barbergo-key': rawKey },
      payload: {
        outcome: 'failure',
        actorIdentifier: 'user@example.com',
        authMethod: 'password',
        failureReason: 'invalid_credentials',
      },
    });
    expect(okLoginEvent.statusCode).toBe(202);

    // Rotate key -> old key is revoked
    const rotRes = await app.inject({
      method: 'POST',
      url: `/api/v1/projects/${projectId}/api-keys/${apiKey.id}/rotate`,
      headers: { cookie },
    });
    expect(rotRes.statusCode).toBe(200);
    const rotatedRawKey = rotRes.json().rawKey;

    const oldKeyAttempt = await app.inject({
      method: 'POST',
      url: '/api/v1/ingest/logs',
      headers: { 'x-barbergo-key': rawKey },
      payload: { level: 'info', message: 'should fail' },
    });
    expect(oldKeyAttempt.statusCode).toBe(401);

    const newKeyAttempt = await app.inject({
      method: 'POST',
      url: '/api/v1/ingest/logs',
      headers: { 'x-barbergo-key': rotatedRawKey },
      payload: { level: 'info', message: 'should succeed', service: 'gateway', traceId: 'tr-1' },
    });
    expect(newKeyAttempt.statusCode).toBe(202);

    // Query and delete log via logs routes module
    const logsList = await app.inject({
      method: 'GET',
      url: `/api/v1/projects/${projectId}/logs?level=info&service=gateway&search=succeed`,
      headers: { cookie },
    });
    expect(logsList.statusCode).toBe(200);
    expect(logsList.json().items).toHaveLength(1);
    expect(logsList.json().items[0].traceId).toBe('tr-1');

    const logId = logsList.json().items[0].id;
    const delLog = await app.inject({
      method: 'DELETE',
      url: `/api/v1/projects/${projectId}/logs/${logId}`,
      headers: { cookie },
    });
    expect(delLog.statusCode).toBe(200);
  });

  it('enforces rate limiting on authentication endpoints', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'nobody@barbergo.test', password: 'wrongpassword' },
      });
      expect(res.statusCode).toBe(401);
    }

    const rateLimited = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'nobody@barbergo.test', password: 'wrongpassword' },
    });
    expect(rateLimited.statusCode).toBe(429);
  });

  it('supports mobile bearer-token auth, rejects invalid/expired/revoked tokens, and keeps web JSON free of tokens', async () => {
    // 1. Web registration does NOT include sessionToken in JSON
    const webReg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'web-user@barbergo.test',
        password: 'StrongPassword!2026',
        name: 'Web User',
      },
    });
    expect(webReg.statusCode).toBe(201);
    expect(webReg.json().sessionToken).toBeUndefined();

    // 2. Mobile registration returns sessionToken + expiresAt
    const mobileReg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      headers: { 'x-client-type': 'mobile' },
      payload: {
        email: 'mobile-user@barbergo.test',
        password: 'StrongPassword!2026',
        name: 'Mobile User',
      },
    });
    expect(mobileReg.statusCode).toBe(201);
    const { sessionToken, expiresAt, user } = mobileReg.json();
    expect(typeof sessionToken).toBe('string');
    expect(sessionToken.length).toBeGreaterThanOrEqual(32);
    expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());

    // 3. Valid Bearer token works for /auth/me and /projects
    const meRes = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${sessionToken}` },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().user.email).toBe('mobile-user@barbergo.test');

    // 4. Invalid Bearer token is rejected
    const invalidRes = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: 'Bearer invalid-token-value' },
    });
    expect(invalidRes.statusCode).toBe(401);

    // 5. Logout with Bearer token revokes the session
    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { authorization: `Bearer ${sessionToken}` },
    });
    expect(logoutRes.statusCode).toBe(200);

    const revokedRes = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${sessionToken}` },
    });
    expect(revokedRes.statusCode).toBe(401);

    // 6. Expired Bearer token is rejected
    const expiredRawToken = 'expired-mobile-session-token-123456';
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(expiredRawToken, sessionSecret),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    const expiredRes = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${expiredRawToken}` },
    });
    expect(expiredRes.statusCode).toBe(401);
  });
});
