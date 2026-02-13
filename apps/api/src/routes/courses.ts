import type { FastifyPluginAsync } from 'fastify';
import { MembershipRole } from '@prisma/client';
import { z } from 'zod';

const createCourseSchema = z.object({
  organizationId: z.string().cuid(),
  code: z.string().min(2).max(20),
  title: z.string().min(2),
  term: z.string().max(40).optional()
});

export const courseRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.post('/courses', async (request, reply) => {
    const parsed = createCourseSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.flatten());
    }

    const userId = request.user.sub;
    const data = parsed.data;
    const userAgent = Array.isArray(request.headers['user-agent'])
      ? request.headers['user-agent'].join(', ')
      : request.headers['user-agent'];

    if (request.user.organizationId && request.user.organizationId !== data.organizationId) {
      return reply.forbidden('Organization mismatch');
    }

    const course = await fastify.prisma.course.create({
      data: {
        organizationId: data.organizationId,
        code: data.code,
        title: data.title,
        term: data.term,
        createdByUserId: userId,
        memberships: {
          create: {
            userId,
            role: MembershipRole.INSTRUCTOR
          }
        }
      }
    });

    if (!request.user.organizationId) {
      await fastify.prisma.user.update({
        where: { id: userId },
        data: { organizationId: data.organizationId }
      });
    }

    await fastify.writeAuditLog({
      organizationId: data.organizationId,
      userId,
      action: 'COURSE_CREATED',
      entityType: 'Course',
      entityId: course.id,
      metadata: { code: data.code },
      ipAddress: request.ip,
      userAgent
    });

    return { course };
  });

  fastify.get('/courses', async (request) => {
    const userId = request.user.sub;

    const memberships = await fastify.prisma.courseMembership.findMany({
      where: { userId },
      include: {
        course: true
      }
    });

    return {
      courses: memberships.map((membership) => ({
        membershipId: membership.id,
        role: membership.role,
        course: membership.course
      }))
    };
  });
};
