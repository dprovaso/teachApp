import fp from 'fastify-plugin';

type AuditInput = {
  organizationId?: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
};

declare module 'fastify' {
  interface FastifyInstance {
    writeAuditLog: (input: AuditInput) => Promise<void>;
  }
}

export default fp(async (fastify) => {
  fastify.decorate('writeAuditLog', async (input: AuditInput) => {
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: input.organizationId,
        userId: input.userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: input.metadata,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }
    });
  });
});
