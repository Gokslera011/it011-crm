import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../src/modules/auth/auth.service';
import { AuditService } from '../src/modules/audit/audit.service';
import { SecurityEventService } from '../src/modules/audit/security-event.service';
import { SessionService } from '../src/modules/auth/session/session.service';
import { FakeOidcProvider } from '../src/modules/auth/oidc/fake-oidc.provider';
import { FakePrisma } from './support/fake-prisma';
import { ROLES, createUser, makeConfig, seedRbac } from './support/fixtures';

/**
 * Tok prijave.
 *
 * Obavezan regression iz 10-TESTING-AND-ACCEPTANCE.md par. 42 i
 * 08-SECURITY-AND-OPERATIONS.md par. 7:
 *
 *   Valid Entra Identity AND Active Local Application User.
 *
 * Testira se kroz fake OIDC provajder - stvarni Entra login zahteva prave
 * credentials i ostaje environment-dependent integration acceptance.
 */
describe('AuthService', () => {
  let prisma: FakePrisma;
  let world: ReturnType<typeof seedRbac>;
  let auth: AuthService;
  let oidc: FakeOidcProvider;
  let sessions: SessionService;

  beforeEach(() => {
    prisma = new FakePrisma();
    world = seedRbac(prisma);
    const prismaService = prisma.asPrismaService();
    const config = makeConfig();

    oidc = new FakeOidcProvider();
    sessions = new SessionService(prismaService, config);
    auth = new AuthService(
      prismaService,
      config,
      sessions,
      new AuditService(prismaService),
      new SecurityEventService(prismaService),
      oidc,
    );
  });

  async function startAndGetState(redirectPath = '/'): Promise<string> {
    await auth.startLogin(redirectPath);
    const record = prisma.store.authStates.at(-1);
    if (!record) {
      throw new Error('AuthState nije kreiran');
    }
    return record.state;
  }

  describe('startLogin', () => {
    it('kreira jednokratni auth state sa nonce-om i PKCE verifier-om', async () => {
      await auth.startLogin('/dashboard');

      const record = prisma.store.authStates.at(-1);
      expect(record?.nonce).toBeTruthy();
      expect(record?.codeVerifier).toBeTruthy();
      expect(record?.consumedAt).toBeNull();
    });

    it('odbacuje apsolutni URL u redirect-u (open redirect zastita)', async () => {
      await auth.startLogin('https://zlonamerni.example.com/');

      expect(prisma.store.authStates.at(-1)?.redirectPath).toBe('/');
    });

    it('odbacuje protocol-relative URL', async () => {
      await auth.startLogin('//zlonamerni.example.com/');

      expect(prisma.store.authStates.at(-1)?.redirectPath).toBe('/');
    });

    it('zadrzava relativnu putanju', async () => {
      await auth.startLogin('/tickets?queue=NOC');

      expect(prisma.store.authStates.at(-1)?.redirectPath).toBe('/tickets?queue=NOC');
    });
  });

  describe('completeLogin', () => {
    it('ACTIVE korisnik dobija sesiju', async () => {
      createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
      const state = await startAndGetState('/dashboard');
      const code = oidc.registerIdentity({
        objectId: 'oid-noc-1',
        upn: 'noc1@it011.test',
        email: 'noc1@it011.test',
        displayName: 'NOC One',
        tenantId: 'tenant',
      });

      const result = await auth.completeLogin(code, state, null, {});

      expect(result.userId).toBe('noc-1');
      expect(result.redirectPath).toBe('/dashboard');
      expect(await sessions.validate(result.session.token)).not.toBeNull();
    });

    it('DISABLED lokalni korisnik NE moze da se prijavi', async () => {
      createUser(world, { id: 'off-1', roles: [ROLES.NOC_OPERATOR], status: 'DISABLED' });
      const state = await startAndGetState();
      const code = oidc.registerIdentity({
        objectId: 'oid-off-1',
        upn: null,
        email: null,
        displayName: null,
        tenantId: 'tenant',
      });

      await expect(auth.completeLogin(code, state, null, {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(prisma.store.sessions).toHaveLength(0);
      expect(
        prisma.store.securityEvents.some(
          (event) => event.type === 'AUTH_LOGIN_DENIED_INACTIVE_USER',
        ),
      ).toBe(true);
    });

    it('SUSPENDED lokalni korisnik NE moze da se prijavi', async () => {
      createUser(world, { id: 'susp-1', roles: [], status: 'SUSPENDED' });
      const state = await startAndGetState();
      const code = oidc.registerIdentity({
        objectId: 'oid-susp-1',
        upn: null,
        email: null,
        displayName: null,
        tenantId: 'tenant',
      });

      await expect(auth.completeLogin(code, state, null, {})).rejects.toThrow();
      expect(prisma.store.sessions).toHaveLength(0);
    });

    it('validan identitet BEZ lokalnog naloga se odbija i nalog se NE kreira', async () => {
      const state = await startAndGetState();
      const code = oidc.registerIdentity({
        objectId: 'oid-nepoznat',
        upn: 'nepoznat@it011.test',
        email: 'nepoznat@it011.test',
        displayName: 'Nepoznat',
        tenantId: 'tenant',
      });

      await expect(auth.completeLogin(code, state, null, {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      // NEMA AUTO-PROVISIONINGA.
      expect(prisma.store.users).toHaveLength(0);
      expect(
        prisma.store.securityEvents.some(
          (event) => event.type === 'AUTH_LOGIN_DENIED_UNKNOWN_USER',
        ),
      ).toBe(true);
    });

    it('auth state je jednokratan - ponovljeni callback se odbija', async () => {
      createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
      const state = await startAndGetState();
      const firstCode = oidc.registerIdentity({
        objectId: 'oid-noc-1',
        upn: null,
        email: null,
        displayName: null,
        tenantId: 'tenant',
      });

      await auth.completeLogin(firstCode, state, null, {});

      const secondCode = oidc.registerIdentity({
        objectId: 'oid-noc-1',
        upn: null,
        email: null,
        displayName: null,
        tenantId: 'tenant',
      });
      await expect(auth.completeLogin(secondCode, state, null, {})).rejects.toThrow();
    });

    it('nepoznat state se odbija i belezi', async () => {
      await expect(auth.completeLogin('bilo-sta', 'nepoznat-state', null, {})).rejects.toThrow();

      expect(
        prisma.store.securityEvents.some((event) => event.type === 'AUTH_CALLBACK_INVALID'),
      ).toBe(true);
    });

    it('istekao state se odbija', async () => {
      const state = await startAndGetState();
      const record = prisma.store.authStates.at(-1);
      if (record) {
        record.expiresAt = new Date(Date.now() - 1000);
      }

      await expect(auth.completeLogin('bilo-sta', state, null, {})).rejects.toThrow();
    });

    it('neuspesna razmena koda se belezi kao AUTH_CALLBACK_INVALID', async () => {
      createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
      const state = await startAndGetState();

      await expect(auth.completeLogin('nepostojeci-kod', state, null, {})).rejects.toThrow();

      expect(
        prisma.store.securityEvents.some((event) => event.type === 'AUTH_CALLBACK_INVALID'),
      ).toBe(true);
    });

    it('prijava rotira postojecu sesiju (zastita od session fixation-a)', async () => {
      createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
      const preexisting = await sessions.issue('noc-1');

      const state = await startAndGetState();
      const code = oidc.registerIdentity({
        objectId: 'oid-noc-1',
        upn: null,
        email: null,
        displayName: null,
        tenantId: 'tenant',
      });

      const result = await auth.completeLogin(code, state, preexisting.token, {});

      expect(result.session.token).not.toBe(preexisting.token);
      expect(await sessions.validate(preexisting.token)).toBeNull();
    });

    it('uspesna prijava se auditira i belezi kao security event', async () => {
      createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
      const state = await startAndGetState();
      const code = oidc.registerIdentity({
        objectId: 'oid-noc-1',
        upn: null,
        email: null,
        displayName: null,
        tenantId: 'tenant',
      });

      await auth.completeLogin(code, state, null, {});

      expect(
        prisma.store.auditLogs.some((log) => log.action === 'SESSION_CREATED'),
      ).toBe(true);
      expect(
        prisma.store.securityEvents.some((event) => event.type === 'AUTH_LOGIN_SUCCESS'),
      ).toBe(true);
    });

    it('audit i security zapisi ne sadrze session token', async () => {
      createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
      const state = await startAndGetState();
      const code = oidc.registerIdentity({
        objectId: 'oid-noc-1',
        upn: null,
        email: null,
        displayName: null,
        tenantId: 'tenant',
      });

      const result = await auth.completeLogin(code, state, null, {});

      const serialized =
        JSON.stringify(prisma.store.auditLogs) + JSON.stringify(prisma.store.securityEvents);
      expect(serialized).not.toContain(result.session.token);
    });
  });

  describe('logout', () => {
    it('ponistava sesiju i belezi dogadjaj', async () => {
      createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });
      const issued = await sessions.issue('noc-1');

      await auth.logout(issued.token, 'noc-1');

      expect(await sessions.validate(issued.token)).toBeNull();
      expect(
        prisma.store.securityEvents.some((event) => event.type === 'AUTH_LOGOUT'),
      ).toBe(true);
    });

    it('logout bez tokena ne baca', async () => {
      await expect(auth.logout(null, null)).resolves.toBeUndefined();
    });
  });
});
