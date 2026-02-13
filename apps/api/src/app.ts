import Fastify from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import prismaPlugin from './plugins/prisma.js';
import authPlugin from './plugins/auth.js';
import auditPlugin from './plugins/audit.js';
import { healthRoutes } from './routes/health.js';
import { authRoutes } from './routes/auth.js';
import { onboardingRoutes } from './routes/onboarding.js';
import { courseRoutes } from './routes/courses.js';
import { inviteRoutes } from './routes/invites.js';
import { env } from './lib/env.js';

export function buildApp() {
  const app = Fastify({ logger: true });

  app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true
  });
  app.register(sensible);
  app.register(prismaPlugin);
  app.register(authPlugin);
  app.register(auditPlugin);

  app.register(healthRoutes, { prefix: '/v1' });
  app.register(onboardingRoutes, { prefix: '/v1' });
  app.register(authRoutes, { prefix: '/v1' });
  app.register(courseRoutes, { prefix: '/v1' });
  app.register(inviteRoutes, { prefix: '/v1' });

  return app;
}
