import { ForbiddenException } from '@nestjs/common';
import { UserRolesService } from '../src/modules/users/user-roles.service';
import { AuditService } from '../src/modules/audit/audit.service';
import { SecurityEventService } from '../src/modules/audit/security-event.service';
import { SessionService } from '../src/modules/auth/session/session.service';
import { FakePrisma } from './support/fake-prisma';
import { ROLES, createUser, makeConfig, seedRbac } from './support/fixtures';

/**
 * Zabrana samododele privilegija - `DEC-17`.
 *
 * Obavezan regression iz 10-TESTING-AND-ACCEPTANCE.md par. 7
 * (03-ROLES-AND-PERMISSIONS.md par. 28a).
 *
 * Ako bi System Administrator mogao sam sebi da doda Finance pravo, segregacija
 * ne postoji - dokument to klasifikuje kao BLOCKER.
 */
describe('DEC-17 zabrana samododele privilegija', () => {
  let prisma: FakePrisma;
  let world: ReturnType<typeof seedRbac>;
  let service: UserRolesService;

  const ADMIN = 'admin-1';
  const OTHER_ADMIN = 'admin-2';
  const TARGET = 'target-1';

  beforeEach(() => {
    prisma = new FakePrisma();
    world = seedRbac(prisma);

    const prismaService = prisma.asPrismaService();
    service = new UserRolesService(
      prismaService,
      new AuditService(prismaService),
      new SecurityEventService(prismaService),
      new SessionService(prismaService, makeConfig()),
    );

    createUser(world, { id: ADMIN, roles: [ROLES.SYSTEM_ADMINISTRATOR] });
    createUser(world, { id: OTHER_ADMIN, roles: [ROLES.SYSTEM_ADMINISTRATOR] });
    createUser(world, { id: TARGET, roles: [] });
    createUser(world, { id: 'manager-1', roles: [ROLES.MANAGEMENT] });
  });

  function financeRoleId(): string {
    const id = world.roleIdByCode.get(ROLES.FINANCE_ACCOUNTING);
    if (!id) {
      throw new Error('Finance rola nije u fixture-u');
    }
    return id;
  }

  function nocRoleId(): string {
    const id = world.roleIdByCode.get(ROLES.NOC_OPERATOR);
    if (!id) {
      throw new Error('NOC rola nije u fixture-u');
    }
    return id;
  }

  describe('pravilo 1 - nema izmene sopstvenih privilegija', () => {
    it('administrator NE moze sam sebi dodeliti Finance rolu', async () => {
      await expect(
        service.grantRole(ADMIN, financeRoleId(), null, { actorUserId: ADMIN }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('administrator NE moze sam sebi dodeliti nijednu rolu', async () => {
      await expect(
        service.grantRole(ADMIN, nocRoleId(), null, { actorUserId: ADMIN }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('administrator NE moze sam sebi oduzeti rolu', async () => {
      await expect(
        service.revokeRole(ADMIN, nocRoleId(), { actorUserId: ADMIN }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('odbijanje ne kreira dodelu role', async () => {
      await expect(
        service.grantRole(ADMIN, financeRoleId(), null, { actorUserId: ADMIN }),
      ).rejects.toThrow();

      const financeAssignments = prisma.store.userRoles.filter(
        (assignment) => assignment.userId === ADMIN && assignment.roleId === financeRoleId(),
      );
      expect(financeAssignments).toHaveLength(0);
    });

    it('pokusaj generise CRITICAL security event', async () => {
      await expect(
        service.grantRole(ADMIN, financeRoleId(), null, { actorUserId: ADMIN }),
      ).rejects.toThrow();

      const events = prisma.store.securityEvents.filter(
        (event) => event.type === 'SELF_PRIVILEGE_ESCALATION_ATTEMPT',
      );
      expect(events).toHaveLength(1);
      expect(events[0]?.severity).toBe('CRITICAL');
      expect(events[0]?.actorUserId).toBe(ADMIN);
    });

    it('pokusaj generise audit zapis sa razlogom odbijanja', async () => {
      await expect(
        service.grantRole(ADMIN, financeRoleId(), null, { actorUserId: ADMIN }),
      ).rejects.toThrow();

      const audits = prisma.store.auditLogs.filter((log) => log.entityType === 'UserRole');
      expect(audits).toHaveLength(1);
      expect(audits[0]?.newValue).toMatchObject({
        denied: true,
        reason: 'SELF_MODIFICATION_FORBIDDEN',
      });
    });
  });

  describe('pozitivan kontrolni test - drugi administrator sme', () => {
    it('drugi administrator uspesno dodeljuje Finance rolu', async () => {
      await service.grantRole(ADMIN, financeRoleId(), null, { actorUserId: OTHER_ADMIN });

      const assignment = prisma.store.userRoles.find(
        (candidate) => candidate.userId === ADMIN && candidate.roleId === financeRoleId(),
      );
      expect(assignment).toBeDefined();
      expect(assignment?.grantedBy).toBe(OTHER_ADMIN);
    });

    it('dodela Finance role generise audit zapis', async () => {
      await service.grantRole(TARGET, financeRoleId(), null, { actorUserId: ADMIN });

      const audits = prisma.store.auditLogs.filter(
        (log) => log.action === 'USER_ROLE_GRANTED' && log.entityId === TARGET,
      );
      expect(audits).toHaveLength(1);
    });

    it('dodela Finance role generise CRITICAL security event', async () => {
      await service.grantRole(TARGET, financeRoleId(), null, { actorUserId: ADMIN });

      const events = prisma.store.securityEvents.filter(
        (event) => event.type === 'PRIVILEGE_GRANTED',
      );
      expect(events).toHaveLength(1);
      expect(events[0]?.severity).toBe('CRITICAL');
    });

    it('dodela Finance role alertuje Management', async () => {
      await service.grantRole(TARGET, financeRoleId(), null, { actorUserId: ADMIN });

      const notifications = prisma.store.notifications.filter(
        (notification) => notification.type === 'PRIVILEGE_GRANTED',
      );
      expect(notifications).toHaveLength(1);
      expect(notifications[0]?.userId).toBe('manager-1');
    });

    it('dodela NE-finansijske role ne alertuje Management', async () => {
      await service.grantRole(TARGET, nocRoleId(), null, { actorUserId: ADMIN });

      expect(prisma.store.notifications).toHaveLength(0);
      expect(
        prisma.store.securityEvents.filter((event) => event.type === 'PRIVILEGE_GRANTED'),
      ).toHaveLength(0);
    });

    it('oduzimanje Finance role takodje alertuje Management', async () => {
      await service.grantRole(TARGET, financeRoleId(), null, { actorUserId: ADMIN });
      prisma.store.notifications.length = 0;

      await service.revokeRole(TARGET, financeRoleId(), { actorUserId: ADMIN });

      const events = prisma.store.securityEvents.filter(
        (event) => event.type === 'PRIVILEGE_REVOKED',
      );
      expect(events).toHaveLength(1);
      expect(prisma.store.notifications).toHaveLength(1);
    });
  });

  describe('deaktivacija korisnika', () => {
    it('menja status i ponistava sve sesije', async () => {
      const sessions = new SessionService(prisma.asPrismaService(), makeConfig());
      await sessions.issue(TARGET);
      await sessions.issue(TARGET);

      const revoked = await service.disableUser(TARGET, { actorUserId: ADMIN });

      expect(revoked).toBe(2);
      expect(prisma.store.users.find((user) => user.id === TARGET)?.status).toBe('DISABLED');
      expect(prisma.store.sessions.every((session) => session.revokedAt !== null)).toBe(true);
    });

    it('deaktivacija se auditira', async () => {
      await service.disableUser(TARGET, { actorUserId: ADMIN });

      const audits = prisma.store.auditLogs.filter(
        (log) => log.action === 'USER_STATUS_CHANGED',
      );
      expect(audits).toHaveLength(1);
      expect(audits[0]?.newValue).toMatchObject({ status: 'DISABLED' });
    });
  });
});
