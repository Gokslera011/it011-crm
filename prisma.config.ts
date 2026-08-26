import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

/**
 * Prisma konfiguracija - Prisma 7 (DEC-01).
 *
 * Od Prisma 7 `datasource.url` vise nije dozvoljen u `schema.prisma`;
 * connection URL za Migrate/Studio definise se ovde.
 *
 * Fajl je u korenu repozitorijuma jer se `.env` cita iz korena
 * (09-DEPLOYMENT-AND-ENVIRONMENTS.md par. 10), a migracije su root-level
 * deployment korak, ne deo `api` ili `worker` runtime procesa
 * (08-SECURITY-AND-OPERATIONS.md par. 71).
 *
 * NAPOMENA
 * ---------------------------------------------------------------------------
 * `engine` se namerno NE navodi. Podrazumevani schema engine je `classic`,
 * koji nam i treba, a eksplicitno `engine: 'classic'` ne prolazi typecheck u
 * @prisma/config 7.10.0: tip je `PrismaConfigUnconditional & SchemaEngineConfig`,
 * a grana `{ engine?: never }` u toj uniji odbacuje svaku konkretnu vrednost.
 * Runtime ponasanje je identicno; izostavljanjem kljuca konfiguracija ostaje
 * i tipski ispravna i funkcionalna.
 *
 * Runtime klijent koristi zaseban driver adapter (`@prisma/adapter-pg`),
 * konstruisan u `packages/db`.
 */
export default defineConfig({
  schema: 'packages/db/prisma/schema.prisma',

  migrations: {
    path: 'packages/db/prisma/migrations',
  },

  datasource: {
    url: env('DATABASE_URL'),
  },
});
