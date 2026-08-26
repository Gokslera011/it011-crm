import { PERMISSIONS, ROLES } from '@it011/contracts';
import type { PermissionScope } from '@it011/contracts';
import { ROLE_PERMISSION_MATRIX } from '@it011/db';
import { AppConfigService } from '../../src/core/config/app-config.service';
import { parseEnv } from '../../src/core/config/env.schema';
import { FakePrisma } from './fake-prisma';
import type { FakeUser } from './fake-prisma';

/**
 * Zajednicke test fixture-e.
 *
 * Role i njihove dozvole dolaze iz `ROLE_PERMISSION_MATRIX` - ISTOG izvora koji
 * koristi seed. Testovi zato proveravaju stvarnu konfiguraciju, a ne sopstvenu
 * kopiju koja bi mogla da se raziđe sa produkcijom.
 */

const BASE_ENV: NodeJS.ProcessEnv = {
  DATABASE_URL: 'postgresql://user:pass@postgres:5432/it011_crm?schema=public',
  REDIS_URL: 'redis://:pass@redis:6379',
  OBJECT_STORAGE_ENDPOINT: 'http://minio:9000',
  OBJECT_STORAGE_BUCKET: 'it011-crm-test',
  OBJECT_STORAGE_ACCESS_KEY: 'access-key',
  OBJECT_STORAGE_SECRET: 'secret-key',
};

export function makeConfig(overrides: NodeJS.ProcessEnv = {}): AppConfigService {
  return new AppConfigService(parseEnv({ ...BASE_ENV, ...overrides }));
}

export interface SeededWorld {
  prisma: FakePrisma;
  roleIdByCode: Map<string, string>;
  permissionIdByCode: Map<string, string>;
}

/** Ubacuje canonical permissions, role i mapiranja iz stvarne matrice. */
export function seedRbac(prisma: FakePrisma): SeededWorld {
  const permissionIdByCode = new Map<string, string>();
  const roleIdByCode = new Map<string, string>();

  for (const [roleCode, permissionMap] of Object.entries(ROLE_PERMISSION_MATRIX)) {
    const roleId = 'role-' + roleCode;
    roleIdByCode.set(roleCode, roleId);
    prisma.store.roles.push({ id: roleId, code: roleCode, isActive: true });

    for (const [permissionCode, scope] of Object.entries(permissionMap)) {
      let permissionId = permissionIdByCode.get(permissionCode);
      if (!permissionId) {
        permissionId = 'perm-' + permissionCode;
        permissionIdByCode.set(permissionCode, permissionId);
        prisma.store.permissions.push({ id: permissionId, code: permissionCode });
      }

      prisma.store.rolePermissions.push({
        id: 'rp-' + roleCode + '-' + permissionCode,
        roleId,
        permissionId,
        scope: scope as PermissionScope,
      });
    }
  }

  return { prisma, roleIdByCode, permissionIdByCode };
}

/**
 * Kreira sinteticku rolu sa tacno zadatim dozvolama i scope-ovima.
 *
 * Potrebna je za testove unije: stvarne role iz matrice ne pokrivaju svaku
 * kombinaciju scope-ova koju model mora ispravno da spoji.
 */
export function createCustomRole(
  world: SeededWorld,
  roleCode: string,
  permissionMap: Record<string, PermissionScope>,
): string {
  const roleId = 'role-' + roleCode;
  world.roleIdByCode.set(roleCode, roleId);
  world.prisma.store.roles.push({ id: roleId, code: roleCode, isActive: true });

  for (const [permissionCode, scope] of Object.entries(permissionMap)) {
    let permissionId = world.permissionIdByCode.get(permissionCode);
    if (!permissionId) {
      permissionId = 'perm-' + permissionCode;
      world.permissionIdByCode.set(permissionCode, permissionId);
      world.prisma.store.permissions.push({ id: permissionId, code: permissionCode });
    }

    world.prisma.store.rolePermissions.push({
      id: 'rp-' + roleCode + '-' + permissionCode,
      roleId,
      permissionId,
      scope,
    });
  }

  return roleId;
}

/** Dodaje postojecu rolu korisniku, sa opcionim scope override-om te veze. */
export function assignRole(
  world: SeededWorld,
  userId: string,
  roleCode: string,
  scopeOverride: PermissionScope | null = null,
): void {
  const roleId = world.roleIdByCode.get(roleCode);
  if (!roleId) {
    throw new Error('Nepoznata rola: ' + roleCode);
  }

  world.prisma.store.userRoles.push({
    id: 'ur-' + userId + '-' + roleCode,
    userId,
    roleId,
    scopeOverride,
    grantedBy: null,
    grantedAt: new Date(),
  });
}

export interface CreateUserOptions {
  id: string;
  status?: FakeUser['status'];
  roles?: string[];
  scopeOverride?: PermissionScope | null;
  departmentId?: string | null;
}

export function createUser(world: SeededWorld, options: CreateUserOptions): FakeUser {
  const user: FakeUser = {
    id: options.id,
    entraObjectId: 'oid-' + options.id,
    entraUpn: options.id + '@it011.test',
    email: options.id + '@it011.test',
    emailNormalized: options.id + '@it011.test',
    displayName: 'Test ' + options.id,
    status: options.status ?? 'ACTIVE',
    departmentId: options.departmentId ?? null,
    lastLoginAt: null,
  };

  world.prisma.store.users.push(user);

  for (const roleCode of options.roles ?? []) {
    const roleId = world.roleIdByCode.get(roleCode);
    if (!roleId) {
      throw new Error('Nepoznata rola u fixture-u: ' + roleCode);
    }
    world.prisma.store.userRoles.push({
      id: 'ur-' + options.id + '-' + roleCode,
      userId: options.id,
      roleId,
      scopeOverride: options.scopeOverride ?? null,
      grantedBy: null,
      grantedAt: new Date(),
    });
  }

  return user;
}

export { PERMISSIONS, ROLES };
