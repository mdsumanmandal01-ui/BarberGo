import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@barbergo/shared';
import type { FastifyInstance } from 'fastify';
import type { EnvConfig } from '../../config/env.js';
import { createRequireSession, extractSessionToken } from '../../middleware/auth.js';
import {
  generateSessionToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../../utils/crypto.js';
import { ConflictError, UnauthorizedError } from '../../utils/errors.js';

export function registerAuthRoutes(app: FastifyInstance, env: EnvConfig): void {
  const requireSession = createRequireSession(env);

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
    path: '/',
    maxAge: env.SESSION_TTL_HOURS * 3600,
  };

  app.post(
    '/auth/register',
    {
      config: {
        rateLimit: {
          max: env.RATE_LIMIT_AUTH_MAX,
          timeWindow: env.RATE_LIMIT_AUTH_WINDOW_MS,
        },
      },
    },
    async (request, reply) => {
      const input = registerSchema.parse(request.body);

      const existing = await app.prisma.user.findUnique({
        where: { email: input.email },
      });
      if (existing) {
        throw new ConflictError('An account with this email already exists');
      }

      const passwordHash = hashPassword(input.password);
      const accountName = input.accountName ?? `${input.name}'s Workspace`;

      const { user, account } = await app.prisma.$transaction(async (tx) => {
        const createdAccount = await tx.account.create({
          data: { name: accountName },
        });
        const createdUser = await tx.user.create({
          data: {
            accountId: createdAccount.id,
            email: input.email,
            name: input.name,
            passwordHash,
          },
        });
        return { user: createdUser, account: createdAccount };
      });

      const rawToken = generateSessionToken();
      const tokenHash = hashToken(rawToken, env.SESSION_SECRET);
      const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 3600 * 1000);

      await app.prisma.session.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      reply.setCookie(env.SESSION_COOKIE_NAME, rawToken, cookieOptions);

      const isMobileClient = request.headers['x-client-type'] === 'mobile';

      return reply.status(201).send({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          accountId: account.id,
          accountName: account.name,
          createdAt: user.createdAt.toISOString(),
        },
        ...(isMobileClient
          ? {
              sessionToken: rawToken,
              expiresAt: expiresAt.toISOString(),
            }
          : {}),
      });
    },
  );

  app.post(
    '/auth/login',
    {
      config: {
        rateLimit: {
          max: env.RATE_LIMIT_AUTH_MAX,
          timeWindow: env.RATE_LIMIT_AUTH_WINDOW_MS,
        },
      },
    },
    async (request, reply) => {
      const input = loginSchema.parse(request.body);

      const user = await app.prisma.user.findUnique({
        where: { email: input.email },
        include: { account: true },
      });

      if (!user || !verifyPassword(input.password, user.passwordHash)) {
        throw new UnauthorizedError('Invalid email or password');
      }

      const rawToken = generateSessionToken();
      const tokenHash = hashToken(rawToken, env.SESSION_SECRET);
      const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 3600 * 1000);

      await app.prisma.session.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      reply.setCookie(env.SESSION_COOKIE_NAME, rawToken, cookieOptions);

      const isMobileClient = request.headers['x-client-type'] === 'mobile';

      return reply.send({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          accountId: user.accountId,
          accountName: user.account.name,
          createdAt: user.createdAt.toISOString(),
        },
        ...(isMobileClient
          ? {
              sessionToken: rawToken,
              expiresAt: expiresAt.toISOString(),
            }
          : {}),
      });
    },
  );

  app.post('/auth/logout', async (request, reply) => {
    const rawToken = extractSessionToken(request, env.SESSION_COOKIE_NAME);
    if (rawToken) {
      const tokenHash = hashToken(rawToken, env.SESSION_SECRET);
      await app.prisma.session.deleteMany({ where: { tokenHash } });
    }
    reply.clearCookie(env.SESSION_COOKIE_NAME, { path: '/' });
    return reply.send({ success: true });
  });

  app.get('/auth/me', { preHandler: [requireSession] }, async (request) => {
    const u = request.authUser!;
    const user = await app.prisma.user.findUnique({
      where: { id: u.userId },
      include: { account: true },
    });
    if (!user) {
      throw new UnauthorizedError();
    }
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        accountId: user.accountId,
        accountName: user.account.name,
        createdAt: user.createdAt.toISOString(),
      },
    };
  });

  app.patch('/auth/profile', { preHandler: [requireSession] }, async (request) => {
    const input = updateProfileSchema.parse(request.body);
    const updated = await app.prisma.user.update({
      where: { id: request.authUser!.userId },
      data: { name: input.name },
      include: { account: true },
    });
    return {
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        accountId: updated.accountId,
        accountName: updated.account.name,
        createdAt: updated.createdAt.toISOString(),
      },
    };
  });

  app.post('/auth/password', { preHandler: [requireSession] }, async (request) => {
    const input = changePasswordSchema.parse(request.body);
    const user = await app.prisma.user.findUnique({
      where: { id: request.authUser!.userId },
    });
    if (!user || !verifyPassword(input.currentPassword, user.passwordHash)) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    await app.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(input.newPassword) },
    });

    // Revoke all other sessions
    await app.prisma.session.deleteMany({
      where: {
        userId: user.id,
        id: { not: request.authUser!.sessionId },
      },
    });

    return { success: true };
  });
}
