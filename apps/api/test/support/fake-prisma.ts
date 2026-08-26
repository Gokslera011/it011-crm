import type { PrismaService } from '../../src/core/prisma/prisma.service';

/**
 * In-memory test double za Prisma klijent.
 *
 * NAMENA I GRANICE
 * ---------------------------------------------------------------------------
 * Ovo NIJE Prisma emulator. Implementira tacno one pozive i tacno one oblike
 * `select`/`where` koje M1 kod koristi, i nista vise.
 *
 * Postoji jer u ovom okruzenju nema dostupne PostgreSQL instance (nema Docker-a),
 * pa se poslovna pravila - session revoke, deny-by-default, scope filter,
 * `DEC-17` - moraju moci proveriti bez baze.
 *
 * Sto se NE moze dokazati ovim double-om, i zahteva pravi Postgres:
 *   - da li Prisma generise ocekivani SQL;
 *   - ponasanje FK/unique constraint-a i transakcija;
 *   - da li migracija stvarno prolazi.
 * To ostaje integration acceptance sa bazom.
 */

export interface FakeUser {
  id: string;
  entraObjectId: string;
  entraUpn?: string | null;
  email: string;
  emailNormalized: string;
  displayName: string;
  status: 'ACTIVE' | 'DISABLED' | 'SUSPENDED';
  departmentId: string | null;
  lastLoginAt?: Date | null;
}

export interface FakeRole {
  id: string;
  code: string;
  isActive: boolean;
}

export interface FakePermission {
  id: string;
  code: string;
}

export interface FakeRolePermission {
  id: string;
  roleId: string;
  permissionId: string;
  scope: 'SELF' | 'TEAM' | 'DEPARTMENT' | 'OWNED_COMPANIES' | 'ALL';
}

export interface FakeUserRole {
  id: string;
  userId: string;
  roleId: string;
  scopeOverride: FakeRolePermission['scope'] | null;
  grantedBy: string | null;
  grantedAt: Date;
}

export interface FakeSession {
  id: string;
  tokenHash: string;
  userId: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  idleExpiresAt: Date;
  revokedAt: Date | null;
  revokeReason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface FakeAuthState {
  id: string;
  state: string;
  nonce: string;
  codeVerifier: string;
  redirectPath: string;
  expiresAt: Date;
  consumedAt: Date | null;
}

export interface CompanyPredicate {
  accountManagerUserId?: string;
  id?: string | { in: string[] };
}

export interface CompanyWhere extends CompanyPredicate {
  OR?: CompanyPredicate[];
}

export interface FakeCompany {
  id: string;
  legalName: string;
  shortName: string | null;
  status: string;
  accountManagerUserId: string | null;
}

export interface FakeAuditLog {
  id: string;
  actorUserId: string | null;
  entityType: string;
  entityId: string | null;
  action: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface FakeSecurityEvent {
  id: string;
  type: string;
  severity: string;
  message: string;
  actorUserId: string | null;
  targetUserId: string | null;
  metadata: unknown;
}

export interface FakeNotification {
  id: string;
  userId: string;
  type: string;
  severity: string;
  title: string;
  body: string;
}

export interface FakeTeamMembership {
  teamId: string;
  userId: string;
}

export interface FakeQueueMembership {
  queueId: string;
  userId: string;
}

export interface FakeDepartment {
  id: string;
  code: string;
  name: string;
}

interface Store {
  users: FakeUser[];
  roles: FakeRole[];
  permissions: FakePermission[];
  rolePermissions: FakeRolePermission[];
  userRoles: FakeUserRole[];
  sessions: FakeSession[];
  authStates: FakeAuthState[];
  companies: FakeCompany[];
  auditLogs: FakeAuditLog[];
  securityEvents: FakeSecurityEvent[];
  notifications: FakeNotification[];
  teamMemberships: FakeTeamMembership[];
  queueMemberships: FakeQueueMembership[];
  departments: FakeDepartment[];
}

let sequence = 0;
function nextId(prefix: string): string {
  sequence += 1;
  return prefix + '-' + String(sequence).padStart(6, '0');
}

export class FakePrisma {
  readonly store: Store = {
    users: [],
    roles: [],
    permissions: [],
    rolePermissions: [],
    userRoles: [],
    sessions: [],
    authStates: [],
    companies: [],
    auditLogs: [],
    securityEvents: [],
    notifications: [],
    teamMemberships: [],
    queueMemberships: [],
    departments: [],
  };

  // ---------------------------------------------------------------- user
  readonly user = {
    findUnique: async (args: {
      where: { id?: string; entraObjectId?: string };
    }): Promise<Record<string, unknown> | null> => {
      const found = this.store.users.find(
        (user) =>
          (args.where.id !== undefined && user.id === args.where.id) ||
          (args.where.entraObjectId !== undefined &&
            user.entraObjectId === args.where.entraObjectId),
      );
      return found ? this.hydrateUser(found) : null;
    },

    findMany: async (args: {
      where?: { status?: string; userRoles?: { some: { role: { code: string } } } };
    }): Promise<Record<string, unknown>[]> => {
      let users = [...this.store.users];

      if (args.where?.status) {
        users = users.filter((user) => user.status === args.where?.status);
      }

      const requiredRole = args.where?.userRoles?.some.role.code;
      if (requiredRole) {
        users = users.filter((user) =>
          this.store.userRoles.some(
            (assignment) =>
              assignment.userId === user.id &&
              this.store.roles.find((role) => role.id === assignment.roleId)?.code ===
                requiredRole,
          ),
        );
      }

      return users.map((user) => this.hydrateUser(user));
    },

    update: async (args: {
      where: { id: string };
      data: Record<string, unknown>;
    }): Promise<Record<string, unknown>> => {
      const user = this.store.users.find((candidate) => candidate.id === args.where.id);
      if (!user) {
        throw new Error('FakePrisma: user.update - korisnik ne postoji');
      }
      for (const [key, value] of Object.entries(args.data)) {
        if (value !== undefined) {
          (user as unknown as Record<string, unknown>)[key] = value;
        }
      }
      return this.hydrateUser(user);
    },
  };

  private hydrateUser(user: FakeUser): Record<string, unknown> {
    const assignments = this.store.userRoles
      .filter((assignment) => assignment.userId === user.id)
      .map((assignment) => {
        const role = this.store.roles.find((candidate) => candidate.id === assignment.roleId);
        const rolePermissions = this.store.rolePermissions
          .filter((rolePermission) => rolePermission.roleId === assignment.roleId)
          .map((rolePermission) => ({
            scope: rolePermission.scope,
            permission: {
              code:
                this.store.permissions.find(
                  (permission) => permission.id === rolePermission.permissionId,
                )?.code ?? '',
            },
          }));

        return {
          scopeOverride: assignment.scopeOverride,
          role: { code: role?.code ?? '', isActive: role?.isActive ?? false, rolePermissions },
        };
      });

    return {
      ...user,
      teamMemberships: this.store.teamMemberships
        .filter((membership) => membership.userId === user.id)
        .map((membership) => ({ teamId: membership.teamId })),
      queueMemberships: this.store.queueMemberships
        .filter((membership) => membership.userId === user.id)
        .map((membership) => ({ queueId: membership.queueId })),
      userRoles: assignments,
    };
  }

  // ---------------------------------------------------------------- session
  readonly session = {
    create: async (args: {
      data: Omit<FakeSession, 'id' | 'createdAt' | 'lastSeenAt' | 'revokedAt' | 'revokeReason'>;
    }): Promise<{ id: string }> => {
      const now = new Date();
      const session: FakeSession = {
        id: nextId('session'),
        createdAt: now,
        lastSeenAt: now,
        revokedAt: null,
        revokeReason: null,
        ipAddress: args.data.ipAddress ?? null,
        userAgent: args.data.userAgent ?? null,
        tokenHash: args.data.tokenHash,
        userId: args.data.userId,
        expiresAt: args.data.expiresAt,
        idleExpiresAt: args.data.idleExpiresAt,
      };
      this.store.sessions.push(session);
      return { id: session.id };
    },

    findUnique: async (args: {
      where: { tokenHash: string };
    }): Promise<(FakeSession & { user: { status: string } }) | null> => {
      const session = this.store.sessions.find(
        (candidate) => candidate.tokenHash === args.where.tokenHash,
      );
      if (!session) {
        return null;
      }
      const user = this.store.users.find((candidate) => candidate.id === session.userId);
      return { ...session, user: { status: user?.status ?? 'DISABLED' } };
    },

    update: async (args: {
      where: { id: string };
      data: Partial<FakeSession>;
    }): Promise<void> => {
      const session = this.store.sessions.find((candidate) => candidate.id === args.where.id);
      if (session) {
        Object.assign(session, args.data);
      }
    },

    updateMany: async (args: {
      where: { id?: string; tokenHash?: string; userId?: string; revokedAt?: null };
      data: { revokedAt: Date; revokeReason: string };
    }): Promise<{ count: number }> => {
      const matches = this.store.sessions.filter((session) => {
        if (args.where.id !== undefined && session.id !== args.where.id) return false;
        if (args.where.tokenHash !== undefined && session.tokenHash !== args.where.tokenHash)
          return false;
        if (args.where.userId !== undefined && session.userId !== args.where.userId) return false;
        if (args.where.revokedAt === null && session.revokedAt !== null) return false;
        return true;
      });

      for (const session of matches) {
        session.revokedAt = args.data.revokedAt;
        session.revokeReason = args.data.revokeReason;
      }

      return { count: matches.length };
    },
  };

  // ---------------------------------------------------------------- authState
  readonly authState = {
    create: async (args: {
      data: Omit<FakeAuthState, 'id' | 'consumedAt'>;
    }): Promise<FakeAuthState> => {
      const record: FakeAuthState = { id: nextId('authstate'), consumedAt: null, ...args.data };
      this.store.authStates.push(record);
      return record;
    },
    findUnique: async (args: { where: { state: string } }): Promise<FakeAuthState | null> =>
      this.store.authStates.find((record) => record.state === args.where.state) ?? null,
    update: async (args: {
      where: { id: string };
      data: { consumedAt: Date };
    }): Promise<void> => {
      const record = this.store.authStates.find((candidate) => candidate.id === args.where.id);
      if (record) {
        record.consumedAt = args.data.consumedAt;
      }
    },
  };

  // ---------------------------------------------------------------- company
  readonly company = {
    findMany: async (args: {
      where?: CompanyWhere;
      take?: number;
      skip?: number;
    }): Promise<FakeCompany[]> => {
      const companies = this.store.companies
        .filter((company) => this.matchesWhere(company, args.where))
        .sort((a, b) => a.legalName.localeCompare(b.legalName));

      const skip = args.skip ?? 0;
      const take = args.take ?? companies.length;
      return companies.slice(skip, skip + take);
    },

    findFirst: async (args: { where?: CompanyWhere }): Promise<FakeCompany | null> =>
      this.store.companies.find((company) => this.matchesWhere(company, args.where)) ?? null,
  };

  /**
   * Prisma `where` semantika koja nam treba:
   *   - polja na vrhu se kombinuju kao AND;
   *   - `OR` je unija predicate-a i mora biti zadovoljena;
   *   - prazan `OR` niz ne propusta nista.
   */
  private matchesWhere(company: FakeCompany, where?: CompanyWhere): boolean {
    if (!where) {
      return true;
    }

    const { OR, ...rest } = where;

    if (!this.matchesPredicate(company, rest)) {
      return false;
    }

    if (OR !== undefined) {
      if (OR.length === 0) {
        return false;
      }
      if (!OR.some((predicate) => this.matchesPredicate(company, predicate))) {
        return false;
      }
    }

    return true;
  }

  private matchesPredicate(company: FakeCompany, predicate: CompanyPredicate): boolean {
    if (
      predicate.accountManagerUserId !== undefined &&
      company.accountManagerUserId !== predicate.accountManagerUserId
    ) {
      return false;
    }

    if (predicate.id !== undefined) {
      if (typeof predicate.id === 'string') {
        return company.id === predicate.id;
      }
      return predicate.id.in.includes(company.id);
    }

    return true;
  }

  // ---------------------------------------------------------------- rbac
  readonly role = {
    findUnique: async (args: { where: { id?: string; code?: string } }): Promise<FakeRole | null> =>
      this.store.roles.find(
        (role) =>
          (args.where.id !== undefined && role.id === args.where.id) ||
          (args.where.code !== undefined && role.code === args.where.code),
      ) ?? null,
  };

  readonly rolePermission = {
    findMany: async (args: {
      where: { roleId: string };
    }): Promise<{ permission: { code: string } }[]> =>
      this.store.rolePermissions
        .filter((rolePermission) => rolePermission.roleId === args.where.roleId)
        .map((rolePermission) => ({
          permission: {
            code:
              this.store.permissions.find(
                (permission) => permission.id === rolePermission.permissionId,
              )?.code ?? '',
          },
        })),
  };

  readonly userRole = {
    findUnique: async (args: {
      where: { userId_roleId: { userId: string; roleId: string } };
    }): Promise<(FakeUserRole & { role: { code: string } }) | null> => {
      const assignment = this.store.userRoles.find(
        (candidate) =>
          candidate.userId === args.where.userId_roleId.userId &&
          candidate.roleId === args.where.userId_roleId.roleId,
      );
      if (!assignment) {
        return null;
      }
      const role = this.store.roles.find((candidate) => candidate.id === assignment.roleId);
      return { ...assignment, role: { code: role?.code ?? '' } };
    },

    upsert: async (args: {
      where: { userId_roleId: { userId: string; roleId: string } };
      update: Partial<FakeUserRole>;
      create: Omit<FakeUserRole, 'id' | 'grantedAt'>;
    }): Promise<void> => {
      const existing = this.store.userRoles.find(
        (candidate) =>
          candidate.userId === args.where.userId_roleId.userId &&
          candidate.roleId === args.where.userId_roleId.roleId,
      );

      if (existing) {
        Object.assign(existing, args.update);
        return;
      }

      this.store.userRoles.push({
        id: nextId('userrole'),
        grantedAt: new Date(),
        scopeOverride: args.create.scopeOverride ?? null,
        grantedBy: args.create.grantedBy ?? null,
        userId: args.create.userId,
        roleId: args.create.roleId,
      });
    },

    delete: async (args: { where: { id: string } }): Promise<void> => {
      const index = this.store.userRoles.findIndex(
        (assignment) => assignment.id === args.where.id,
      );
      if (index >= 0) {
        this.store.userRoles.splice(index, 1);
      }
    },
  };

  readonly department = {
    findUnique: async (args: {
      where: { id: string };
    }): Promise<FakeDepartment | null> =>
      this.store.departments.find((department) => department.id === args.where.id) ?? null,
  };

  // ---------------------------------------------------------------- audit
  readonly auditLog = {
    create: async (args: { data: Omit<FakeAuditLog, 'id'> }): Promise<void> => {
      this.store.auditLogs.push({ id: nextId('audit'), ...args.data });
    },
  };

  readonly securityEvent = {
    create: async (args: { data: Omit<FakeSecurityEvent, 'id'> }): Promise<void> => {
      this.store.securityEvents.push({ id: nextId('secevent'), ...args.data });
    },
  };

  readonly notification = {
    createMany: async (args: { data: Omit<FakeNotification, 'id'>[] }): Promise<void> => {
      for (const notification of args.data) {
        this.store.notifications.push({ id: nextId('notif'), ...notification });
      }
    },
  };

  /** Prilagodjava double u oblik koji servisi ocekuju (`prisma.client.*`). */
  asPrismaService(): PrismaService {
    return { client: this } as unknown as PrismaService;
  }
}
