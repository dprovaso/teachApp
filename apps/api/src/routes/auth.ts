import type { FastifyPluginAsync } from 'fastify';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { hashToken, safeCompare } from '../lib/crypto.js';

const requestMagicLinkSchema = z.object({
  email: z.string().email()
});

const verifyMagicLinkSchema = z.object({
  email: z.string().email(),
  token: z.string().min(12)
});

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/auth/request-magic-link', async (request, reply) => {
    const parsed = requestMagicLinkSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.flatten());
    }

    const { email } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const user = await fastify.prisma.user.upsert({
      where: { email: normalizedEmail },
      update: {},
      create: { email: normalizedEmail }
    });

    const token = nanoid(40);
    const tokenHash = hashToken(token);
    const userAgent = Array.isArray(request.headers['user-agent'])
      ? request.headers['user-agent'].join(', ')
      : request.headers['user-agent'];

    await fastify.prisma.magicLinkToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 1000 * 60 * 15)
      }
    });

    await fastify.writeAuditLog({
      userId: user.id,
      organizationId: user.organizationId ?? undefined,
      action: 'AUTH_MAGIC_LINK_REQUESTED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: request.ip,
      userAgent
    });

    return {
      ok: true,
      devToken: token
    };
  });

  fastify.post('/auth/verify-magic-link', async (request, reply) => {
    const parsed = verifyMagicLinkSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.flatten());
    }

    const { email, token } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const user = await fastify.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return reply.unauthorized('Invalid credentials');
    }

    const tokenHash = hashToken(token);
    const latestToken = await fastify.prisma.magicLinkToken.findFirst({
      where: {
        userId: user.id,
        usedAt: null
      },
      orderBy: { createdAt: 'desc' }
    });

    if (!latestToken || latestToken.expiresAt < new Date() || !safeCompare(latestToken.tokenHash, tokenHash)) {
      return reply.unauthorized('Invalid credentials');
    }

    await fastify.prisma.magicLinkToken.update({
      where: { id: latestToken.id },
      data: { usedAt: new Date() }
    });

    const jwt = await reply.jwtSign({
      sub: user.id,
      email: user.email,
      organizationId: user.organizationId ?? undefined
    });
    const userAgent = Array.isArray(request.headers['user-agent'])
      ? request.headers['user-agent'].join(', ')
      : request.headers['user-agent'];

    await fastify.writeAuditLog({
      userId: user.id,
      organizationId: user.organizationId ?? undefined,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user.id,
      ipAddress: request.ip,
      userAgent
    });

    return {
      accessToken: jwt,
      user: {
        id: user.id,
        email: user.email,
        organizationId: user.organizationId
      }
    };
  });
};
