import { canViewMargin, isFinancePermission, isHrPermission } from '@it011/contracts';
import { PermissionService } from '../src/modules/rbac/permission.service';
import { FakePrisma } from './support/fake-prisma';
import { PERMISSIONS, ROLES, createUser, seedRbac } from './support/fixtures';

/**
 * Finance segregation - `DEC-13`.
 *
 * Obavezan regression iz 10-TESTING-AND-ACCEPTANCE.md par. 6.
 *
 * Matrica iz dokumenta:
 *   customer | provider | Customer MRC/OTC | Provider MRC/OTC | Marza | Default rola
 *   ne       | ne       | skriveno         | skriveno         | skriveno | NOC, Service, SysAdmin
 *   DA       | ne       | vidljivo         | SKRIVENO         | SKRIVENO | SALES
 *   ne       | DA       | skriveno         | vidljivo         | skriveno | -
 *   da       | da       | vidljivo         | vidljivo         | vidljivo | Management, Finance
 */
describe('Finance segregation (DEC-13)', () => {
  let prisma: FakePrisma;
  let world: ReturnType<typeof seedRbac>;
  let permissions: PermissionService;

  async function codesFor(roleCode: string): Promise<ReadonlySet<string>> {
    const userId = 'u-' + roleCode.toLowerCase();
    createUser(world, { id: userId, roles: [roleCode] });
    const user = await permissions.loadAuthenticatedUser(userId);
    if (!user) {
      throw new Error('Korisnik nije ucitan: ' + userId);
    }
    return PermissionService.permissionCodes(user);
  }

  beforeEach(() => {
    prisma = new FakePrisma();
    world = seedRbac(prisma);
    permissions = new PermissionService(prisma.asPrismaService());
  });

  describe('SALES - samo customer strana', () => {
    it('ima customer view', async () => {
      const codes = await codesFor(ROLES.SALES);
      expect(codes.has(PERMISSIONS.CRM_SERVICE_FINANCE_CUSTOMER_VIEW)).toBe(true);
    });

    it('NEMA provider view po default-u', async () => {
      const codes = await codesFor(ROLES.SALES);
      expect(codes.has(PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW)).toBe(false);
    });

    it('NEMA provider edit po default-u', async () => {
      const codes = await codesFor(ROLES.SALES);
      expect(codes.has(PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_EDIT)).toBe(false);
    });

    it('NE vidi marzu - nedostaje druga strana izracuna', async () => {
      const codes = await codesFor(ROLES.SALES);
      expect(canViewMargin(codes)).toBe(false);
    });
  });

  describe('NOC / Service - bez ijedne finansijske strane', () => {
    it.each([ROLES.NOC_OPERATOR, ROLES.NOC_TEAM_LEAD, ROLES.SERVICE_OPERATOR, ROLES.SERVICE_TEAM_LEAD])(
      '%s nema nijednu finansijsku dozvolu',
      async (roleCode) => {
        const codes = await codesFor(roleCode);
        const financeCodes = [...codes].filter((code) => isFinancePermission(code));
        expect(financeCodes).toEqual([]);
      },
    );

    it('NOC ne vidi marzu', async () => {
      expect(canViewMargin(await codesFor(ROLES.NOC_OPERATOR))).toBe(false);
    });
  });

  describe('System Administrator - bez finansija i HR-a', () => {
    it('nema nijednu finansijsku dozvolu', async () => {
      const codes = await codesFor(ROLES.SYSTEM_ADMINISTRATOR);
      expect([...codes].filter((code) => isFinancePermission(code))).toEqual([]);
    });

    it('nema nijednu HR dozvolu', async () => {
      const codes = await codesFor(ROLES.SYSTEM_ADMINISTRATOR);
      expect([...codes].filter((code) => isHrPermission(code))).toEqual([]);
    });

    it('ne vidi marzu', async () => {
      expect(canViewMargin(await codesFor(ROLES.SYSTEM_ADMINISTRATOR))).toBe(false);
    });
  });

  describe('Management i Finance - obe strane', () => {
    it.each([ROLES.MANAGEMENT, ROLES.FINANCE_ACCOUNTING])(
      '%s ima obe strane i vidi marzu',
      async (roleCode) => {
        const codes = await codesFor(roleCode);
        expect(codes.has(PERMISSIONS.CRM_SERVICE_FINANCE_CUSTOMER_VIEW)).toBe(true);
        expect(codes.has(PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW)).toBe(true);
        expect(canViewMargin(codes)).toBe(true);
      },
    );
  });

  describe('canViewMargin - sve cetiri kombinacije', () => {
    const CUSTOMER = PERMISSIONS.CRM_SERVICE_FINANCE_CUSTOMER_VIEW;
    const PROVIDER = PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW;

    it('ne + ne -> marza skrivena', () => {
      expect(canViewMargin(new Set())).toBe(false);
    });

    it('da + ne -> marza SKRIVENA (default Sales)', () => {
      expect(canViewMargin(new Set([CUSTOMER]))).toBe(false);
    });

    it('ne + da -> marza SKRIVENA', () => {
      expect(canViewMargin(new Set([PROVIDER]))).toBe(false);
    });

    it('da + da -> marza vidljiva', () => {
      expect(canViewMargin(new Set([CUSTOMER, PROVIDER]))).toBe(true);
    });
  });

  describe('klasifikacija privilegija (DEC-17)', () => {
    it('prepoznaje finansijske dozvole', () => {
      expect(isFinancePermission(PERMISSIONS.CRM_SERVICE_FINANCE_CUSTOMER_VIEW)).toBe(true);
      expect(isFinancePermission(PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_EDIT)).toBe(true);
      expect(isFinancePermission(PERMISSIONS.CRM_CONTRACT_FINANCE_VIEW)).toBe(true);
      expect(isFinancePermission(PERMISSIONS.REPORT_FINANCE_VIEW)).toBe(true);
    });

    it('ne prepoznaje ne-finansijske kao finansijske', () => {
      expect(isFinancePermission(PERMISSIONS.CRM_COMPANY_VIEW)).toBe(false);
      expect(isFinancePermission(PERMISSIONS.CRM_SERVICE_TECHNICAL_VIEW)).toBe(false);
      expect(isFinancePermission(PERMISSIONS.TICKET_VIEW)).toBe(false);
    });

    it('prepoznaje HR namespace', () => {
      expect(isHrPermission('hr.employee.view')).toBe(true);
      expect(isHrPermission(PERMISSIONS.CRM_COMPANY_VIEW)).toBe(false);
    });
  });
});
