process.env.TZ = 'UTC';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import compression from '@fastify/compress';
import fastifyCsrf from '@fastify/csrf-protection';
import helmet from '@fastify/helmet';

import * as Sentry from '@sentry/node';
import { SentryExceptionFilter } from './core_global_utils/sentry_utils/sentry-exception.filter';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { RpmService } from './core/core_health/rpm/rpm.service';

async function bootstrap() {
  process.env.TZ = 'UTC';
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: 'production',
    tracesSampleRate: 0.2,
    sendDefaultPii: false,
    beforeSend(event) {
      if (event.request) {
        delete event.request.headers;
        delete event.request.cookies;
        delete event.request.data;
      }
      return event;
    },
  });

  // ✅ Global Sentry Exception Filter
  app.useGlobalFilters(new SentryExceptionFilter());

  const rpmService = app.get(RpmService);
  const fastify = app.getHttpAdapter().getInstance();
  fastify.addHook('onRequest', async () => {
    rpmService.increment();
  });

  const config = new DocumentBuilder()
    .setTitle('NEST INFRA CONNECT API')
    .setDescription('API documentation generated from Zod schemas')
    .setVersion('1.0')
    .addSecurity('X-API-KEY', {
      type: 'apiKey',
      in: 'header',
      name: 'X-API-KEY',
    })
    .addSecurity('X-USER-TYPE', {
      type: 'apiKey',
      in: 'header',
      name: 'X-USER-TYPE',
    })
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'Authorization', // 👈 name
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('swagger', app, document, {
    swaggerOptions: {
      plugins: [
        {
          afterScan: (document) => {
            return document;
          },
        },
      ],
    },
  });

  // ✅ Security Headers
  await app.register(helmet, { contentSecurityPolicy: false });

  app.enableCors({
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });
  await app.register(compression);
  await app.register(fastifyCsrf);

  await app.listen(process.env.PORT, '0.0.0.0');
}
bootstrap();
