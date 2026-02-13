import type { FastifyPluginAsync } from 'fastify';
import { InviteStatus, MembershipRole } from '@prisma/client';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { hashToken, safeCompare } from '../lib/crypto.js';

const createInviteSchema = z.object({
  organizationId: z.string().cuid(),
  courseId: z.string().cuid().optional(),
  email: z.string().email(),
  role: z.nativeEnum(MembershipRole),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7)
});

const acceptInviteSchema = z.object({
  email: z.string().email(),
  token: z.string().min(12)
});

export const inviteRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/invites/accept', async (request, reply) => {
    const parsed = acceptInviteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.flatten());
    }

    const email = parsed.data.email.toLowerCase();
    const tokenHash = hashToken(parsed.data.token);
    const userAgent = Array.isArray(request.headers['user-agent'])
      ? request.headers['user-agent'].join(', ')
      : request.headers['user-agent'];

    const invite = await fastify.prisma.invite.findFirst({
      where: {
        email,
        status: InviteStatus.PENDING
      },
      orderBy: { createdAt: 'desc' }
    });

    if (!invite || invite.expiresAt < new Date() || !safeCompare(invite.tokenHash, tokenHash)) {
      return reply.unauthorized('Invalid invite');
    }

    const user = await fastify.prisma.user.upsert({
      where: { email },
      update: {
        organizationId: invite.organizationId
      },
      create: {
        email,
        organizationId: invite.organizationId
      }
    });

    await fastify.prisma.$transaction(async (tx) => {
      await tx.invite.update({
        where: { id: invite.id },
        data: {
          status: InviteStatus.ACCEPTED,
          acceptedAt: new Date()
        }
      });

      if (invite.courseId) {
        await tx.courseMembership.upsert({
          where: {
            courseId_userId: {
              courseId: invite.courseId,
              userId: user.id
            }
          },
          create: {
            courseId: invite.courseId,
            userId: user.id,
            role: invite.role
          },
          update: {
            role: invite.role
          }
        });
      }
    });

    await fastify.writeAuditLog({
      organizationId: invite.organizationId,
      userId: user.id,
      action: 'INVITE_ACCEPTED',
      entityType: 'Invite',
      entityId: invite.id,
      ipAddress: request.ip,
      userAgent
    });

    return { ok: true, inviteId: invite.id };
  });

  fastify.register(async (secured) => {
    secured.addHook('preHandler', secured.authenticate);

    secured.post('/invites', async (request, reply) => {
      const parsed = createInviteSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.badRequest(parsed.error.flatten());
      }

      const { organizationId, courseId, role, expiresInDays } = parsed.data;
      const email = parsed.data.email.toLowerCase();
      const userAgent = Array.isArray(request.headers['user-agent'])
        ? request.headers['user-agent'].join(', ')
        : request.headers['user-agent'];

      if (request.user.organizationId && request.user.organizationId !== organizationId) {
        return reply.forbidden('Organization mismatch');
      }

      if (courseId) {
        const membership = await secured.prisma.courseMembership.findFirst({
          where: {
            courseId,
            userId: request.user.sub,
            role: {
              in: [MembershipRole.INSTRUCTOR, MembershipRole.COURSE_ADMIN]
            }
          }
        });

        if (!membership) {
          return reply.forbidden('Only course instructors/admins can invite to this course');
        }
      }

      const token = nanoid(40);
      const invite = await secured.prisma.invite.create({
        data: {
          organizationId,
          courseId,
          email,
          role,
          tokenHash: hashToken(token),
          createdByUserId: request.user.sub,
          expiresAt: new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
        }
      });

      await secured.writeAuditLog({
        organizationId,
        userId: request.user.sub,
        action: 'INVITE_CREATED',
        entityType: 'Invite',
        entityId: invite.id,
        metadata: { role, courseId, email },
        ipAddress: request.ip,
        userAgent
      });

      return {
        inviteId: invite.id,
        inviteToken: token,
        expiresAt: invite.expiresAt
      };
    });
  });
};
