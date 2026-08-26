import { SessionService } from '../src/modules/auth/session/session.service';
import { FakePrisma } from './support/fake-prisma';
import { makeConfig } from './support/fixtures';

/**
 * Sesije - `DEC-04`, 08-SECURITY-AND-OPERATIONS.md par. 12.
 *
 * Pokriva obavezan regression iz 10-TESTING-AND-ACCEPTANCE.md:
 *   "revoked session -> pristup odmah odbijen".
 */
describe('SessionService', () => {
  let prisma: FakePrisma;
  let sessions: SessionService;

  beforeEach(() => {
    prisma = new FakePrisma();
    prisma.store.users.push({
      id: 'user-1',
      entraObjectId: 'oid-1',
      email: 'u1@it011.test',
      emailNormalized: 'u1@it011.test',
      displayName: 'User One',
      status: 'ACTIVE',
      departmentId: null,
    });
    sessions = new SessionService(prisma.asPrismaService(), makeConfig());
  });

  it('izdaje sesiju i vraca sirovi token', async () => {
    const issued = await sessions.issue('user-1');

    expect(issued.token.length).toBeGreaterThan(30);
    expect(issued.sessionId).toBeTruthy();
    expect(issued.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('u bazi cuva SAMO hash tokena, nikada sirovu vrednost', async () => {
    const issued = await sessions.issue('user-1');
    const stored = prisma.store.sessions[0];

    expect(stored).toBeDefined();
    expect(stored?.tokenHash).not.toBe(issued.token);
    expect(stored?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    // Sirovi token se ne sme naci nigde u zapisu.
    expect(JSON.stringify(stored)).not.toContain(issued.token);
  });

  it('validira aktivnu sesiju', async () => {
    const issued = await sessions.issue('user-1');
    const validated = await sessions.validate(issued.token);

    expect(validated).not.toBeNull();
    expect(validated?.userId).toBe('user-1');
  });

  it('OPOZVANA sesija se odmah odbija', async () => {
    const issued = await sessions.issue('user-1');
    expect(await sessions.validate(issued.token)).not.toBeNull();

    await sessions.revokeByToken(issued.token, 'ADMIN_REVOKE');

    expect(await sessions.validate(issued.token)).toBeNull();
  });

  it('revokeAllForUser ponistava sve aktivne sesije korisnika', async () => {
    const first = await sessions.issue('user-1');
    const second = await sessions.issue('user-1');

    const count = await sessions.revokeAllForUser('user-1', 'USER_DISABLED');

    expect(count).toBe(2);
    expect(await sessions.validate(first.token)).toBeNull();
    expect(await sessions.validate(second.token)).toBeNull();
  });

  it('deaktivacija korisnika obara sesiju i bez eksplicitnog revoke-a', async () => {
    const issued = await sessions.issue('user-1');
    const user = prisma.store.users[0];
    if (user) {
      user.status = 'DISABLED';
    }

    expect(await sessions.validate(issued.token)).toBeNull();
    expect(prisma.store.sessions[0]?.revokeReason).toBe('USER_DISABLED');
  });

  it('apsolutni istek ponistava sesiju', async () => {
    const issued = await sessions.issue('user-1');
    const stored = prisma.store.sessions[0];
    if (stored) {
      stored.expiresAt = new Date(Date.now() - 1000);
    }

    expect(await sessions.validate(issued.token)).toBeNull();
    expect(prisma.store.sessions[0]?.revokeReason).toBe('EXPIRED');
  });

  it('idle istek ponistava sesiju nezavisno od apsolutnog', async () => {
    const issued = await sessions.issue('user-1');
    const stored = prisma.store.sessions[0];
    if (stored) {
      stored.idleExpiresAt = new Date(Date.now() - 1000);
    }

    expect(await sessions.validate(issued.token)).toBeNull();
    expect(prisma.store.sessions[0]?.revokeReason).toBe('IDLE_TIMEOUT');
  });

  it('uspesna validacija pomera sliding istek', async () => {
    const issued = await sessions.issue('user-1');
    const before = prisma.store.sessions[0]?.idleExpiresAt.getTime() ?? 0;

    await new Promise((resolve) => setTimeout(resolve, 5));
    await sessions.validate(issued.token);

    const after = prisma.store.sessions[0]?.idleExpiresAt.getTime() ?? 0;
    expect(after).toBeGreaterThan(before);
  });

  it('rotacija posle login-a ponistava prethodnu sesiju i izdaje NOV token', async () => {
    const first = await sessions.issue('user-1');
    const second = await sessions.rotate('user-1', first.token);

    expect(second.token).not.toBe(first.token);
    expect(await sessions.validate(first.token)).toBeNull();
    expect(await sessions.validate(second.token)).not.toBeNull();
    expect(prisma.store.sessions[0]?.revokeReason).toBe('ROTATED');
  });

  it('nepoznat token se odbija', async () => {
    expect(await sessions.validate('nepostojeci-token')).toBeNull();
  });

  it('safeEquals ne baca na razlicitim duzinama', () => {
    expect(SessionService.safeEquals('abc', 'abcd')).toBe(false);
    expect(SessionService.safeEquals('abc', 'abc')).toBe(true);
  });
});
