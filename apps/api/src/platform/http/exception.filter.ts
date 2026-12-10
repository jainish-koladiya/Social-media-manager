import { type ApiError, ERROR_CODES, type ErrorCode } from '@acs/contracts';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { ZodError } from 'zod';

import { AppError } from './errors';

const STATUS_TO_CODE: Record<number, ErrorCode> = {
  400: ERROR_CODES.VALIDATION_FAILED,
  401: ERROR_CODES.UNAUTHENTICATED,
  403: ERROR_CODES.FORBIDDEN,
  404: ERROR_CODES.NOT_FOUND,
  409: ERROR_CODES.CONFLICT,
  429: ERROR_CODES.RATE_LIMITED,
};

interface Normalized {
  status: number;
  code: ErrorCode;
  message: string;
  details?: unknown;
}

function normalize(exception: unknown): Normalized {
  if (exception instanceof AppError) {
    return {
      status: exception.status,
      code: exception.code,
      message: exception.message,
      details: exception.details,
    };
  }

  if (exception instanceof ZodError) {
    return {
      status: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.VALIDATION_FAILED,
      message: 'Some fields are invalid.',
      details: exception.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    };
  }

  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    if (exception.code === 'P2002') {
      return { status: 409, code: ERROR_CODES.CONFLICT, message: 'This already exists.' };
    }
    if (exception.code === 'P2025') {
      return { status: 404, code: ERROR_CODES.NOT_FOUND, message: 'Not found.' };
    }
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
    const message =
      typeof response === 'string'
        ? response
        : typeof response === 'object' && response && 'message' in response
          ? String((response as { message: unknown }).message)
          : exception.message;
    return { status, code: STATUS_TO_CODE[status] ?? ERROR_CODES.INTERNAL, message };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    code: ERROR_CODES.INTERNAL,
    message: 'Something went wrong on our side.',
  };
}

/** Every error leaves the API in the same envelope, with the request id. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception;

    const http = host.switchToHttp();
    const request = http.getRequest<Request & { id?: string }>();
    const response = http.getResponse<Response>();
    const normalized = normalize(exception);

    if (normalized.status >= 500) {
      this.logger.error(
        { err: exception, path: request.url, requestId: request.id },
        'Unhandled error',
      );
    }

    if (response.headersSent) return;

    if (normalized.code === ERROR_CODES.RATE_LIMITED) {
      const retry = (normalized.details as { retryAfterSeconds?: number } | undefined)
        ?.retryAfterSeconds;
      if (retry) response.setHeader('Retry-After', String(retry));
    }

    const body: ApiError = {
      error: {
        code: normalized.code,
        message: normalized.message,
        requestId: request.id ? String(request.id) : undefined,
        details: normalized.details,
      },
    };
    response.status(normalized.status).json(body);
  }
}
