import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { FastifyReply, FastifyRequest } from 'fastify';

@Catch()
export class SentryExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const req = ctx.getRequest<FastifyRequest>();

    const timestamp = new Date().toISOString();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let payload: any = { message: 'Internal server error' };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resp = exception.getResponse();
      payload = typeof resp === 'string' ? { message: resp } : resp;
    }

    // ✅ Console error print
    console.error('================ EXCEPTION START ================');
    console.error('Time:', timestamp);
    console.error('Method:', req.method);
    console.error('URL:', req.url);
    console.error('Status:', status);
    console.error('Payload:', payload);

    if (exception instanceof Error) {
      console.error('Error Name:', exception.name);
      console.error('Error Message:', exception.message);
      console.error('Error Stack:', exception.stack);
    } else {
      console.error('Raw Exception:', exception);
    }

    console.error('================= EXCEPTION END =================');

    // ✅ Only report 5xx errors to Sentry
    if (status >= 500) {
      Sentry.withScope((scope) => {
        scope.setTag('method', req.method);
        scope.setTag('url', req.url);
        Sentry.captureException(exception);
      });
    }

    // ✅ Preserve payload + add your wrapper fields
    return reply.status(status).send({
      ...payload,
      statusCode: status,
      path: req.url,
      timestamp,
    });
  }
}
