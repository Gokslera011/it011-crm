import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { configureApp, registerProcessGuards } from './bootstrap';
import { AppConfigService } from './core/config/app-config.service';
import { WorkerAppModule } from './worker/worker.module';

/**
 * Background worker entrypoint.
 *
 * DEC-02: isti codebase i isti Docker image kao API; odvojen runtime servis.
 *
 * Worker sluzi mali HTTP sloj (health + metrics) na sopstvenom portu, koji
 * NIJE izlozen kroz reverse proxy. To je jedini nacin da Docker healthcheck
 * i Prometheus vide stanje worker procesa
 * (08-SECURITY-AND-OPERATIONS.md par. 47, par. 50).
 *
 * PHASE 0: worker jos nema poslove. Redovi (email ingestion, SLA, notifikacije,
 * outbox dispatcher) dodaju se u fazama koje ih uvode.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(WorkerAppModule, {
    bufferLogs: true,
  });

  configureApp(app);
  registerProcessGuards(app);

  const config = app.get(AppConfigService);
  const logger = app.get(Logger);

  await app.listen(config.workerPort, '0.0.0.0');

  logger.log(
    'IT011 Worker pokrenut | port=' +
      config.workerPort +
      ' env=' +
      config.appEnv +
      ' tz=' +
      config.defaultTimezone,
  );
}

void bootstrap();
