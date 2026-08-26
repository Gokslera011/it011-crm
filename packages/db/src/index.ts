import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

/**
 * Database paket - jedina tacka pristupa Prisma klijentu.
 *
 * DEC-01: ORM je Prisma + PostgreSQL.
 *
 * PRISMA 7
 * ---------------------------------------------------------------------------
 * Od Prisma 7 klijent se ne konfigurise connection string-om nego driver
 * adapterom. Zbog toga konstrukcija klijenta zivi ovde, a ne u aplikaciji -
 * `apps/api` ne zavisi direktno ni od `@prisma/client` ni od `pg`.
 */
export { Prisma, PrismaClient } from '@prisma/client';

export type {
  ApplicationSetting,
  AuditLog,
  AuthState,
  Company,
  Department,
  Notification,
  Permission,
  Queue,
  QueueMembership,
  Role,
  RolePermission,
  SecurityEvent,
  Session,
  Team,
  TeamMembership,
  User,
  UserRole,
} from '@prisma/client';

export { ROLE_DEFINITIONS, ROLE_PERMISSION_MATRIX } from './role-permission-matrix';

export interface CreatePrismaClientOptions {
  /** PostgreSQL connection string. */
  connectionString: string;
  /** Ukljucuje query log. Ne koristiti u produkciji (08 par. 45). */
  logQueries?: boolean;
}

/**
 * Kreira Prisma klijent povezan kroz `pg` driver adapter.
 *
 * Query log je podrazumevano iskljucen - upiti mogu sadrzati poslovne podatke,
 * a application log nije mesto za njih (08-SECURITY-AND-OPERATIONS.md par. 45).
 */
export function createPrismaClient(options: CreatePrismaClientOptions): PrismaClient {
  const adapter = new PrismaPg({ connectionString: options.connectionString });

  return new PrismaClient({
    adapter,
    log: options.logQueries
      ? [
          { emit: 'stdout', level: 'query' },
          { emit: 'stdout', level: 'warn' },
          { emit: 'stdout', level: 'error' },
        ]
      : [
          { emit: 'stdout', level: 'warn' },
          { emit: 'stdout', level: 'error' },
        ],
  });
}
