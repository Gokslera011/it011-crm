import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { PermissionGuard } from '../src/modules/rbac/permission.guard';
import { SessionAuthGuard } from '../src/modules/rbac/session-auth.guard';
import { PermissionService } from '../src/modules/rbac/permission.service';
import { SecurityEventService } from '../src/modules/audit/security-event.service';
import { SessionService } from '../src/modules/auth/session/session.service';
import { FakePrisma } from './support/fake-prisma';
import { PERMISSIONS, ROLES, createUser, makeConfig, seedRbac } from './support/fixtures';
import {
  AUTHENTICATED_ONLY_KEY,
  PUBLIC_ROUTE_KEY,
  REQUIRED_PERMISSION_KEY,
} from '../src/modules/rbac/decorators';
import type { AuthenticatedUser } from '@it011/contracts';

/**
 * Autorizacioni guard-ovi - DENY BY DEFAULT.
 *
 * 03-ROLES-AND-PERMISSIONS.md par. 28, 10-TESTING-AND-ACCEPTANCE.md par. 15.
 *
 * Pokriva i zahtev "direktan API poziv ne moze zaobici frontend RBAC" - guard
 * radi na backend-u i ne zna nista o tome sta je frontend prikazao.
 */

interface FakeMetadata {
  [PUBLIC_ROUTE_KEY]?: boolean;
  [AUTHENTICATED_ONLY_KEY]?: boolean;
  [REQUIRED_PERMISSION_KEY]?: string;
}

function makeReflector(metadata: FakeMetadata): Reflector {
  return {
    getAllAndOverride: (key: string) => (metadata as Record<string, unknown>)[key],
  } as unknown as Reflector;
}

function makeContext(user?: AuthenticatedUser, cookies: Record<string, string> = {}): {
  context: ExecutionContext;
  clearedCookies: string[];
} {
  const clearedCookies: string[] = [];

  const request = {
    method: 'GET',
    originalUrl: '/api/test',
    ip: '10.0.0.1',
    cookies,
    authenticatedUser: user,
    get: (): string | undefined => undefined,
  };

  const response = {
    clearCookie: (name: string): void => {
      clearedCookies.push(name);
    },
  };

  const context = {
    getType: () => 'http',
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
  } as unknown as ExecutionContext;

  return { context, clearedCookies };
}

describe('PermissionGuard - deny by default', () => {
  let prisma: FakePrisma;
  let world: ReturnType<typeof seedRbac>;
  let permissions: PermissionService;
  let securityEvents: SecurityEventService;

  async function loadUser(userId: string): Promise<AuthenticatedUser> {
    const user = await permissions.loadAuthenticatedUser(userId);
    if (!user) {
      throw new Error('Korisnik nije ucitan: ' + userId);
    }
    return user;
  }

  beforeEach(() => {
    prisma = new FakePrisma();
    world = seedRbac(prisma);
    permissions = new PermissionService(prisma.asPrismaService());
    securityEvents = new SecurityEventService(prisma.asPrismaService());
    createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
    createUser(world, { id: 'sales-1', roles: [ROLES.SALES] });
  });

  it('ruta BEZ ijednog dekoratora se ODBIJA (deny by default)', async () => {
    const guard = new PermissionGuard(makeReflector({}), securityEvents);
    const { context } = makeContext(await loadUser('noc-1'));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('nedeklarisana ruta generise security event', async () => {
    const guard = new PermissionGuard(makeReflector({}), securityEvents);
    const { context } = makeContext(await loadUser('noc-1'));

    await expect(guard.canActivate(context)).rejects.toThrow();

    expect(
      prisma.store.securityEvents.some((event) => event.type === 'PERMISSION_DENIED'),
    ).toBe(true);
  });

  it('@Public() ruta prolazi i bez korisnika', async () => {
    const guard = new PermissionGuard(makeReflector({ [PUBLIC_ROUTE_KEY]: true }), securityEvents);
    const { context } = makeContext(undefined);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('@AuthenticatedOnly() prolazi uz validnog korisnika', async () => {
    const guard = new PermissionGuard(
      makeReflector({ [AUTHENTICATED_ONLY_KEY]: true }),
      securityEvents,
    );
    const { context } = makeContext(await loadUser('noc-1'));

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('dozvoljava kada korisnik ima trazenu dozvolu', async () => {
    const guard = new PermissionGuard(
      makeReflector({ [REQUIRED_PERMISSION_KEY]: PERMISSIONS.TICKET_VIEW }),
      securityEvents,
    );
    const { context } = makeContext(await loadUser('noc-1'));

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('vraca 403 kada korisnik NEMA trazenu dozvolu', async () => {
    const guard = new PermissionGuard(
      makeReflector({ [REQUIRED_PERMISSION_KEY]: PERMISSIONS.ADMIN_ROLES_MANAGE }),
      securityEvents,
    );
    const { context } = makeContext(await loadUser('noc-1'));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('NOC ne moze do provider finance dozvole ni direktnim pozivom', async () => {
    const guard = new PermissionGuard(
      makeReflector({
        [REQUIRED_PERMISSION_KEY]: PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW,
      }),
      securityEvents,
    );
    const { context } = makeContext(await loadUser('noc-1'));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('Sales ne moze do provider finance dozvole ni direktnim pozivom', async () => {
    const guard = new PermissionGuard(
      makeReflector({
        [REQUIRED_PERMISSION_KEY]: PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW,
      }),
      securityEvents,
    );
    const { context } = makeContext(await loadUser('sales-1'));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('odbijanje zbog nedostatka dozvole se belezi', async () => {
    const guard = new PermissionGuard(
      makeReflector({ [REQUIRED_PERMISSION_KEY]: PERMISSIONS.ADMIN_ROLES_MANAGE }),
      securityEvents,
    );
    const { context } = makeContext(await loadUser('noc-1'));

    await expect(guard.canActivate(context)).rejects.toThrow();

    const denied = prisma.store.securityEvents.find(
      (event) => event.type === 'PERMISSION_DENIED',
    );
    expect(denied?.actorUserId).toBe('noc-1');
  });

  it('bez autentikovanog korisnika odbija cak i uz deklarisanu dozvolu', async () => {
    const guard = new PermissionGuard(
      makeReflector({ [REQUIRED_PERMISSION_KEY]: PERMISSIONS.TICKET_VIEW }),
      securityEvents,
    );
    const { context } = makeContext(undefined);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('SessionAuthGuard', () => {
  let prisma: FakePrisma;
  let world: ReturnType<typeof seedRbac>;
  let guard: SessionAuthGuard;
  let sessions: SessionService;

  beforeEach(() => {
    prisma = new FakePrisma();
    world = seedRbac(prisma);
    const prismaService = prisma.asPrismaService();
    const config = makeConfig();
    sessions = new SessionService(prismaService, config);

    guard = new SessionAuthGuard(
      makeReflector({}),
      sessions,
      new PermissionService(prismaService),
      new SecurityEventService(prismaService),
      config,
    );

    createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
  });

  it('odbija zahtev bez session cookie-ja', async () => {
    const { context } = makeContext(undefined, {});

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('propusta zahtev sa validnom sesijom', async () => {
    const issued = await sessions.issue('noc-1');
    const { context } = makeContext(undefined, { it011_sid: issued.token });

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('OPOZVANA sesija se odmah odbija i cookie se brise', async () => {
    const issued = await sessions.issue('noc-1');
    await sessions.revokeByToken(issued.token, 'ADMIN_REVOKE');

    const { context, clearedCookies } = makeContext(undefined, { it011_sid: issued.token });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(clearedCookies).toContain('it011_sid');
  });

  it('DEAKTIVIRAN korisnik gubi pristup i sa validnim tokenom', async () => {
    const issued = await sessions.issue('noc-1');
    const user = prisma.store.users.find((candidate) => candidate.id === 'noc-1');
    if (user) {
      user.status = 'DISABLED';
    }

    const { context } = makeContext(undefined, { it011_sid: issued.token });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('nevazeca sesija generise security event', async () => {
    const { context } = makeContext(undefined, { it011_sid: 'nepostojeci' });

    await expect(guard.canActivate(context)).rejects.toThrow();

    expect(
      prisma.store.securityEvents.some((event) => event.type === 'SESSION_INVALID'),
    ).toBe(true);
  });

  it('@Public() ruta prolazi bez sesije', async () => {
    const publicGuard = new SessionAuthGuard(
      makeReflector({ [PUBLIC_ROUTE_KEY]: true }),
      sessions,
      new PermissionService(prisma.asPrismaService()),
      new SecurityEventService(prisma.asPrismaService()),
      makeConfig(),
    );
    const { context } = makeContext(undefined, {});

    await expect(publicGuard.canActivate(context)).resolves.toBe(true);
  });
});
