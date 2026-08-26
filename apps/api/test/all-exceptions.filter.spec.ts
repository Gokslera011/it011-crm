import {
  type ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ApiErrorCode, REQUEST_ID_HEADER } from '@it011/contracts';
import { AllExceptionsFilter } from '../src/common/errors/all-exceptions.filter';
import { AppConfigService } from '../src/core/config/app-config.service';
import { parseEnv } from '../src/core/config/env.schema';

const BASE_ENV = {
  DATABASE_URL: 'postgresql://user:pass@postgres:5432/it011_crm?schema=public',
  REDIS_URL: 'redis://:pass@redis:6379',
  OBJECT_STORAGE_ENDPOINT: 'http://minio:9000',
  OBJECT_STORAGE_BUCKET: 'it011-crm-dev',
  OBJECT_STORAGE_ACCESS_KEY: 'access-key',
  OBJECT_STORAGE_SECRET: 'secret-key',
} satisfies NodeJS.ProcessEnv;

interface CapturedResponse {
  statusCode: number;
  body: unknown;
}

function makeHost(requestId: string): { host: ArgumentsHost; captured: CapturedResponse } {
  const captured: CapturedResponse = { statusCode: 0, body: undefined };

  const response = {
    status(code: number) {
      captured.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      captured.body = payload;
      return this;
    },
    getHeader(name: string) {
      return name === REQUEST_ID_HEADER ? requestId : undefined;
    },
  };

  const request = { headers: {}, method: 'GET', url: '/api/test' };

  const host = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  return { host, captured };
}

/**
 * Produkcija zahteva kompletnu Entra konfiguraciju (08 par. 5), pa je test
 * mora obezbediti kada proverava production ponasanje filtera.
 */
const PRODUCTION_ENTRA = {
  ENTRA_TENANT_ID: 'tenant-id',
  ENTRA_CLIENT_ID: 'client-id',
  ENTRA_CLIENT_SECRET: 'client-secret',
  ENTRA_REDIRECT_URI: 'https://portal.it011.com/api/auth/callback',
} satisfies NodeJS.ProcessEnv;

function makeFilter(appEnv: string): AllExceptionsFilter {
  const extra = appEnv === 'production' ? PRODUCTION_ENTRA : {};
  return new AllExceptionsFilter(
    new AppConfigService(parseEnv({ ...BASE_ENV, ...extra, APP_ENV: appEnv })),
  );
}

describe('AllExceptionsFilter', () => {
  it('mapira NotFoundException na 404 i NOT_FOUND kod', () => {
    const { host, captured } = makeHost('req-1');
    makeFilter('development').catch(new NotFoundException('Nema ga'), host);

    expect(captured.statusCode).toBe(404);
    expect(captured.body).toEqual({
      code: ApiErrorCode.NOT_FOUND,
      message: 'Nema ga',
      requestId: 'req-1',
    });
  });

  it('mapira ForbiddenException na 403', () => {
    const { host, captured } = makeHost('req-2');
    makeFilter('development').catch(new ForbiddenException(), host);

    expect(captured.statusCode).toBe(403);
    expect((captured.body as { code: string }).code).toBe(ApiErrorCode.FORBIDDEN);
  });

  it('postuje eksplicitan kod iz payload-a', () => {
    const { host, captured } = makeHost('req-3');
    makeFilter('development').catch(
      new BadRequestException({ code: 'CUSTOM_CODE', message: 'poruka' }),
      host,
    );

    expect((captured.body as { code: string }).code).toBe('CUSTOM_CODE');
    expect((captured.body as { message: string }).message).toBe('poruka');
  });

  it('nepoznata greska postaje 500 INTERNAL_ERROR', () => {
    const { host, captured } = makeHost('req-4');
    makeFilter('development').catch(new Error('detalj implementacije'), host);

    expect(captured.statusCode).toBe(500);
    expect((captured.body as { code: string }).code).toBe(ApiErrorCode.INTERNAL_ERROR);
  });

  it('u produkciji ne otkriva internu poruku greske', () => {
    const { host, captured } = makeHost('req-5');
    makeFilter('production').catch(new Error('connect ECONNREFUSED 10.0.0.5:5432'), host);

    const body = captured.body as { message: string };
    expect(body.message).not.toContain('ECONNREFUSED');
    expect(body.message).not.toContain('10.0.0.5');
  });

  it('odgovor uvek nosi requestId', () => {
    const { host, captured } = makeHost('korelacija-123');
    makeFilter('production').catch(new Error('bilo sta'), host);

    expect((captured.body as { requestId: string }).requestId).toBe('korelacija-123');
  });

  it('telo greske nikada ne sadrzi stack trace', () => {
    const { host, captured } = makeHost('req-6');
    makeFilter('development').catch(new Error('sa stack-om'), host);

    expect(Object.keys(captured.body as object).sort()).toEqual([
      'code',
      'message',
      'requestId',
    ]);
  });
});
