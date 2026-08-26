import { z } from 'zod';

/**
 * Validacija environment konfiguracije.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 17: sve ulaze validirati na backend-u.
 * 09-DEPLOYMENT-AND-ENVIRONMENTS.md par. 9: podela na non-secret i secret.
 *
 * Aplikacija se NE podize sa nevalidnom konfiguracijom - bolje je pasti
 * odmah pri startu nego raditi sa tihim default-om.
 */

const booleanFromString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

const port = z.coerce.number().int().min(1).max(65535);

export const envSchema = z.object({
  // --- aplikacija -----------------------------------------------------------
  APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().min(1).default('IT011 Portal'),
  APP_VERSION: z.string().min(1).default('0.0.0'),
  APP_URL: z.string().url().default('http://localhost:8080'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  /**
   * Zakljucano: OQ-26. Vrednost se validira, ali se ne menja bez izmene
   * dokumentacije. Prazna ili nevalidna vrednost je greska konfiguracije.
   */
  DEFAULT_TIMEZONE: z.string().min(1).default('Europe/Belgrade'),

  // --- portovi --------------------------------------------------------------
  API_PORT: port.default(3001),
  WORKER_PORT: port.default(3002),

  // --- PostgreSQL (DEC-01) --------------------------------------------------
  DATABASE_URL: z.string().min(1),

  // --- Redis (cache / queue transport; nikada source-of-truth) --------------
  REDIS_URL: z.string().min(1),

  // --- Object storage -------------------------------------------------------
  OBJECT_STORAGE_ENDPOINT: z.string().url(),
  OBJECT_STORAGE_REGION: z.string().min(1).default('us-east-1'),
  OBJECT_STORAGE_BUCKET: z.string().min(1),
  OBJECT_STORAGE_FORCE_PATH_STYLE: booleanFromString.default('true'),
  OBJECT_STORAGE_ACCESS_KEY: z.string().min(1),
  OBJECT_STORAGE_SECRET: z.string().min(1),

  // --- sesije (`DEC-04`, 08 par. 12) ----------------------------------------
  /** Sliding istek - pomera se pri svakom validiranom zahtevu. */
  SESSION_IDLE_TTL_MINUTES: z.coerce.number().int().min(1).default(480),
  /** Apsolutni istek - ne produzava se. */
  SESSION_ABSOLUTE_TTL_MINUTES: z.coerce.number().int().min(1).default(1440),
  /**
   * `Secure` atribut session cookie-ja.
   *
   * Produkcija je HTTPS-only (08 par. 13), pa se u produkciji ova vrednost
   * forsira na `true` bez obzira na konfiguraciju - vidi `parseEnv`.
   */
  COOKIE_SECURE: booleanFromString.default('false'),

  // --- Microsoft Entra ID (08 par. 5, 06 par. 9) ----------------------------
  // Opciono u development/test okruzenju. U produkciji je OBAVEZNO - bez toga
  // se aplikacija ne podize (vidi `parseEnv`).
  ENTRA_TENANT_ID: z.string().min(1).optional(),
  ENTRA_CLIENT_ID: z.string().min(1).optional(),
  ENTRA_CLIENT_SECRET: z.string().min(1).optional(),
  ENTRA_REDIRECT_URI: z.string().url().optional(),

  // --- feature flags (09 par. 11) -------------------------------------------
  // Sve rizicne integracije su iskljucene u Phase 0.
  EMAIL_INGESTION_ENABLED: booleanFromString.default('false'),
  AUTOMATIC_ACKNOWLEDGEMENT_ENABLED: booleanFromString.default('false'),
  SLA_WORKER_ENABLED: booleanFromString.default('false'),
  AUTO_CLOSE_ENABLED: booleanFromString.default('false'),
  TEAMS_NOTIFICATIONS_ENABLED: booleanFromString.default('false'),
  PROVIDER_AUTOMATION_ENABLED: booleanFromString.default('false'),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Parsira i validira environment.
 *
 * Baca gresku sa listom nevalidnih kljuceva. Vrednosti se NIKADA ne ispisuju
 * u poruci greske (08-SECURITY-AND-OPERATIONS.md par. 45).
 */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const keys = result.error.issues
      .map((issue) => issue.path.join('.') || '(root)')
      .filter((value, index, all) => all.indexOf(value) === index)
      .sort();

    throw new Error(
      'Nevalidna environment konfiguracija. Proveriti sledece promenljive: ' + keys.join(', '),
    );
  }

  const env = result.data;

  // Produkcija ne sme raditi bez pravog identity provajdera (08 par. 5).
  if (env.APP_ENV === 'production') {
    const missing = (
      [
        ['ENTRA_TENANT_ID', env.ENTRA_TENANT_ID],
        ['ENTRA_CLIENT_ID', env.ENTRA_CLIENT_ID],
        ['ENTRA_CLIENT_SECRET', env.ENTRA_CLIENT_SECRET],
        ['ENTRA_REDIRECT_URI', env.ENTRA_REDIRECT_URI],
      ] as const
    )
      .filter(([, value]) => !value)
      .map(([key]) => key);

    if (missing.length > 0) {
      throw new Error(
        'Produkcija zahteva kompletnu Entra konfiguraciju. Nedostaje: ' + missing.join(', '),
      );
    }

    // Production session nikada ne sme ici preko HTTP (08 par. 12, par. 13).
    return { ...env, COOKIE_SECURE: true };
  }

  return env;
}
