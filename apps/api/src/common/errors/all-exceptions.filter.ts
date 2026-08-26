import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { type ApiErrorBody, ApiErrorCode, REQUEST_ID_HEADER } from '@it011/contracts';
import type { Request, Response } from 'express';
import { AppConfigService } from '../../core/config/app-config.service';

/**
 * Jedinstven error model API-ja.
 *
 * 06-MVP-IMPLEMENTATION-PLAN.md par. 64:
 *   { "code": "...", "message": "...", "requestId": "..." }
 *   Production korisniku se NE prikazuje stack trace.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 46: odgovor nosi correlation ID.
 */

const STATUS_TO_CODE: ReadonlyMap<number, string> = new Map([
  [HttpStatus.BAD_REQUEST, ApiErrorCode.BAD_REQUEST],
  [HttpStatus.UNAUTHORIZED, ApiErrorCode.UNAUTHORIZED],
  [HttpStatus.FORBIDDEN, ApiErrorCode.FORBIDDEN],
  [HttpStatus.NOT_FOUND, ApiErrorCode.NOT_FOUND],
  [HttpStatus.CONFLICT, ApiErrorCode.CONFLICT],
  [HttpStatus.PAYLOAD_TOO_LARGE, ApiErrorCode.PAYLOAD_TOO_LARGE],
  [HttpStatus.UNPROCESSABLE_ENTITY, ApiErrorCode.UNPROCESSABLE_ENTITY],
  [HttpStatus.TOO_MANY_REQUESTS, ApiErrorCode.TOO_MANY_REQUESTS],
  [HttpStatus.SERVICE_UNAVAILABLE, ApiErrorCode.SERVICE_UNAVAILABLE],
]);

/** Poruka koja se vraca korisniku kada detalji ne smeju napustiti server. */
const GENERIC_MESSAGE = 'Neocekivana greska. Kontaktirajte administratora sa referencom zahteva.';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly config: AppConfigService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const status = this.resolveStatus(exception);
    const requestId = this.resolveRequestId(request, response);
    const body: ApiErrorBody = {
      code: this.resolveCode(exception, status),
      message: this.resolveMessage(exception, status),
      requestId,
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        'Neobradjena greska [' + requestId + ']',
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn('Zahtev odbijen [' + requestId + '] ' + body.code + ': ' + body.message);
    }

    response.status(status).json(body);
  }

  private resolveStatus(exception: unknown): number {
    return exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private resolveCode(exception: unknown, status: number): string {
    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      if (typeof payload === 'object' && payload !== null && 'code' in payload) {
        const code = (payload as { code?: unknown }).code;
        if (typeof code === 'string' && code.length > 0) {
          return code;
        }
      }
    }
    return STATUS_TO_CODE.get(status) ?? ApiErrorCode.INTERNAL_ERROR;
  }

  private resolveMessage(exception: unknown, status: number): string {
    // Interne greske nikada ne otkrivaju detalje korisniku.
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      return this.config.isProduction || this.config.appEnv === 'staging'
        ? GENERIC_MESSAGE
        : exception instanceof Error
          ? exception.message
          : GENERIC_MESSAGE;
    }

    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        return payload;
      }
      if (typeof payload === 'object' && payload !== null && 'message' in payload) {
        const message = (payload as { message?: unknown }).message;
        if (typeof message === 'string') {
          return message;
        }
        if (Array.isArray(message)) {
          return message.map((item) => String(item)).join('; ');
        }
      }
      return exception.message;
    }

    return GENERIC_MESSAGE;
  }

  private resolveRequestId(request: Request, response: Response): string {
    const fromResponse = response.getHeader(REQUEST_ID_HEADER);
    if (typeof fromResponse === 'string' && fromResponse.length > 0) {
      return fromResponse;
    }

    const fromRequest = request.headers[REQUEST_ID_HEADER];
    if (typeof fromRequest === 'string' && fromRequest.length > 0) {
      return fromRequest;
    }

    const generated = (request as Request & { id?: unknown }).id;
    return typeof generated === 'string' ? generated : 'unknown';
  }
}
