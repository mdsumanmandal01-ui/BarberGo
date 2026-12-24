import type { ProjectRole } from '@barbergo/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { EnvConfig } from '../config/env.js';
import { hashApiKey, hashToken } from '../utils/crypto.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

const ROLE_WEIGHT: Record<ProjectRole, number> = {
  viewer: 1,
  member: 2,
  admin: 3,
  owner: 4,
};

export function extractSessionToken(
  request: FastifyRequest,
  cookieName: string,
): string | undefined {
  const cookieToken = request.cookies[cookieName];
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  const authHeader = request.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer.length > 0) {
      return bearer;
    }
  }

  return undefined;
}

export function createRequireSession(env: EnvConfig) {
  return async function requireSession(
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> {
    const rawToken = extractSessionToken(request, env.SESSION_COOKIE_NAME);
    if (!rawToken) {
      throw new UnauthorizedError('Authentication token is missing');
    }

    const tokenHash = hashToken(rawToken, env.SESSION_SECRET);
    const session = await request.server.prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            account: true,
          },
        },
      },
    });

    if (!session || session.expiresAt.getTime() <= Date.now()) {
      if (session) {
        await request.server.prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      }
      throw new UnauthorizedError('Session is invalid or expired');
    }

    request.authUser = {
      userId: session.user.id,
      email: session.user.email,
      name: session.user.name,
      accountId: session.user.accountId,
      accountName: session.user.account.name,
      sessionId: session.id,
    };
  };
}

export function requireProjectAccess(minRole: ProjectRole = 'viewer') {
  return async function checkProjectAccess(
    request: FastifyRequest<{ Params: { projectId: string } }>,
    _reply: FastifyReply,
  ): Promise<void> {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const { projectId } = request.params;
    if (!projectId) {
      throw new ForbiddenError('Project ID is required');
    }

    const membership = await request.server.prisma.projectMembership.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: request.authUser.userId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenError('You do not have access to this project');
    }

    const role = membership.role as ProjectRole;
    const userWeight = ROLE_WEIGHT[role] ?? 0;
    const minWeight = ROLE_WEIGHT[minRole] ?? 1;
    if (userWeight < minWeight) {
      throw new ForbiddenError(`Requires at least "${minRole}" role on this project`);
    }

    request.projectRole = role;
  };
}

export async function requireApiKey(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  const headerKey = request.headers['x-barbergo-key'];
  const authHeader = request.headers.authorization;

  let rawKey: string | undefined;
  if (typeof headerKey === 'string' && headerKey.trim().length > 0) {
    rawKey = headerKey.trim();
  } else if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    rawKey = authHeader.slice('Bearer '.length).trim();
  }

  if (!rawKey) {
    throw new UnauthorizedError('Missing project API key');
  }

  const keyHash = hashApiKey(rawKey);
  const apiKey = await request.server.prisma.apiKey.findUnique({
    where: { keyHash },
    include: { project: true },
  });

  if (!apiKey || apiKey.revokedAt !== null) {
    throw new UnauthorizedError('Invalid or revoked API key');
  }

  if (apiKey.expiresAt && apiKey.expiresAt.getTime() <= Date.now()) {
    throw new UnauthorizedError('API key has expired');
  }

  request.apiKeyProject = {
    apiKeyId: apiKey.id,
    projectId: apiKey.projectId,
    environment: apiKey.project.environment,
  };

  // Best-effort non-blocking lastUsedAt update
  request.server.prisma.apiKey
    .update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {});
}
