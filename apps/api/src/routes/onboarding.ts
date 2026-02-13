import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const createOrganizationSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/),
  ownerEmail: z.string().email()
});

export const onboardingRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/onboarding/organization', async (request, reply) => {
    const parsed = createOrganizationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.flatten());
    }

    const data = parsed.data;
    const ownerEmail = data.ownerEmail.toLowerCase();
    const userAgent = Array.isArray(request.headers['user-agent'])
      ? request.headers['user-agent'].join(', ')
      : request.headers['user-agent'];

    const owner = await fastify.prisma.user.upsert({
      where: { email: ownerEmail },
      update: {},
      create: { email: ownerEmail }
    });

    const org = await fastify.prisma.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        users: {
          connect: { id: owner.id }
        }
      }
    });

    await fastify.prisma.user.update({
      where: { id: owner.id },
      data: { organizationId: org.id }
    });

    await fastify.writeAuditLog({
      organizationId: org.id,
      userId: owner.id,
      action: 'ORG_CREATED',
      entityType: 'Organization',
      entityId: org.id,
      ipAddress: request.ip,
      userAgent
    });

    return { organization: org, ownerUserId: owner.id };
  });
};
