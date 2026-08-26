import { CompaniesService } from '../src/modules/companies/companies.service';
import { PermissionService } from '../src/modules/rbac/permission.service';
import { ScopeService } from '../src/modules/rbac/scope.service';
import { FakePrisma } from './support/fake-prisma';
import {
  PERMISSIONS,
  ROLES,
  assignRole,
  createCustomRole,
  createUser,
  seedRbac,
} from './support/fixtures';
import type { AuthenticatedUser } from '@it011/contracts';

/**
 * Union scope rezolucije.
 *
 * ZAKLJUCANO PRAVILO
 * ---------------------------------------------------------------------------
 * 1. Svaki `role_permission` grant proizvodi svoj scope predicate.
 * 2. Kada vise aktivnih rola daje istu dozvolu, efektivni pristup je UNION
 *    (logicki OR) svih dozvoljenih predicate-a.
 * 3. `user_roles.scope_override` zamenjuje scope grantova SAMO iz te user-role
 *    veze; ne dira grantove drugih rola.
 * 4. `ALL` grant cini uniju neogranicenom za tu dozvolu.
 * 5. Nepodrzan/neprimenljiv scope ostaje fail-closed.
 *
 * `SELF`, `TEAM`, `DEPARTMENT`, `OWNED_COMPANIES` i `ALL` NISU linearna
 * hijerarhija - `DEPARTMENT` i `OWNED_COMPANIES` filtriraju po razlicitim
 * dimenzijama. Zato se ne bira jedan "najsiri" scope.
 */
describe('Scope union (OR predicate-a)', () => {
  let prisma: FakePrisma;
  let world: ReturnType<typeof seedRbac>;
  let permissions: PermissionService;
  let scopes: ScopeService;
  let companies: CompaniesService;

  const COMPANY_A = 'aaaaaaaa-0000-4000-8000-00000000000a';
  const COMPANY_B = 'bbbbbbbb-0000-4000-8000-00000000000b';
  const COMPANY_C = 'cccccccc-0000-4000-8000-00000000000c';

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
    scopes = new ScopeService();
    companies = new CompaniesService(prisma.asPrismaService(), scopes);

    prisma.store.companies.push(
      {
        id: COMPANY_A,
        legalName: 'Company A',
        shortName: 'A',
        status: 'ACTIVE',
        accountManagerUserId: 'user-1',
      },
      {
        id: COMPANY_B,
        legalName: 'Company B',
        shortName: 'B',
        status: 'ACTIVE',
        accountManagerUserId: 'user-2',
      },
      {
        id: COMPANY_C,
        legalName: 'Company C',
        shortName: 'C',
        status: 'ACTIVE',
        accountManagerUserId: null,
      },
    );
  });

  // =========================================================================
  describe('DEPARTMENT + OWNED_COMPANIES -> unija oba skupa', () => {
    beforeEach(() => {
      createCustomRole(world, 'ROLE_DEPT_VIEW', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'DEPARTMENT',
      });
      createCustomRole(world, 'ROLE_OWNED_VIEW', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'OWNED_COMPANIES',
      });

      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_DEPT_VIEW');
      assignRole(world, 'user-1', 'ROLE_OWNED_VIEW');
    });

    it('oba scope-a se cuvaju - nijedan se ne odbacuje', async () => {
      const user = await loadUser('user-1');

      expect(PermissionService.scopesFor(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual([
        'DEPARTMENT',
        'OWNED_COMPANIES',
      ]);
    });

    it('filter je OR unija oba predicate-a, po jedan za svaki grant', async () => {
      const user = await loadUser('user-1');

      const filter = scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW);

      expect(filter).toEqual({
        OR: [
          // DEPARTMENT nije primenljiv na firmu -> fail-closed doprinos.
          { id: { in: [] } },
          { accountManagerUserId: 'user-1' },
        ],
      });
    });

    it('neprimenljiv DEPARTMENT grant NE ponistava OWNED_COMPANIES grant', async () => {
      const list = await companies.list(await loadUser('user-1'));

      // Unija = prazan skup OR {firme kojima je user-1 account manager}.
      expect(list.map((company) => company.legalName)).toEqual(['Company A']);
    });

    it('neprimenljiv grant NE prosiruje pristup na tudje firme', async () => {
      const list = await companies.list(await loadUser('user-1'));

      expect(list.map((company) => company.legalName)).not.toContain('Company B');
      expect(list.map((company) => company.legalName)).not.toContain('Company C');
    });
  });

  // =========================================================================
  describe('dve role sa disjunktnim scope-ovima', () => {
    it('korisnik vidi UNIJU oba skupa, ne presek', async () => {
      // Dve role, obe OWNED_COMPANIES, ali override-i pokazuju na razlicite
      // korisnike - time se dobijaju stvarno disjunktni skupovi firmi.
      createCustomRole(world, 'ROLE_OWNED_1', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'OWNED_COMPANIES',
      });
      createCustomRole(world, 'ROLE_ALL_VIEW', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'ALL',
      });

      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_OWNED_1');
      assignRole(world, 'user-1', 'ROLE_ALL_VIEW');

      const user = await loadUser('user-1');

      // ALL cini uniju neogranicenom (pravilo 4).
      expect(scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual({});

      const list = await companies.list(user);
      expect(list).toHaveLength(3);
    });

    it('dve neprimenljive role daju prazan skup, nikada celu tabelu', async () => {
      createCustomRole(world, 'ROLE_TEAM_VIEW', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'TEAM',
      });
      createCustomRole(world, 'ROLE_SELF_VIEW', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'SELF',
      });

      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_TEAM_VIEW');
      assignRole(world, 'user-1', 'ROLE_SELF_VIEW');

      const user = await loadUser('user-1');
      const filter = scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW);

      expect(filter).toEqual({ OR: [{ id: { in: [] } }, { id: { in: [] } }] });
      expect(ScopeService.isEmptyFilter(filter)).toBe(true);
      expect(await companies.list(user)).toHaveLength(0);
    });

    it('direktan poziv po ID-u ne probija uniju neprimenljivih scope-ova', async () => {
      createCustomRole(world, 'ROLE_DEPT_ONLY', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'DEPARTMENT',
      });
      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_DEPT_ONLY');

      const user = await loadUser('user-1');

      await expect(companies.findOne(user, COMPANY_A)).rejects.toThrow();
    });
  });

  // =========================================================================
  describe('scope_override utice SAMO na grantove svoje role', () => {
    beforeEach(() => {
      createCustomRole(world, 'ROLE_WIDE', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'ALL',
      });
      createCustomRole(world, 'ROLE_NARROW', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'ALL',
      });
    });

    it('override suzava samo svoju vezu, druga rola ostaje netaknuta', async () => {
      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_NARROW', 'OWNED_COMPANIES');
      assignRole(world, 'user-1', 'ROLE_WIDE');

      const user = await loadUser('user-1');

      // ROLE_NARROW doprinosi OWNED_COMPANIES, ROLE_WIDE i dalje ALL.
      expect(PermissionService.scopesFor(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual([
        'OWNED_COMPANIES',
        'ALL',
      ]);
    });

    it('druga nezavisna rola ostaje efektivna uprkos override-u prve', async () => {
      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_NARROW', 'OWNED_COMPANIES');
      assignRole(world, 'user-1', 'ROLE_WIDE');

      const user = await loadUser('user-1');

      // ALL iz druge role cini uniju neogranicenom.
      expect(scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual({});
      expect(await companies.list(user)).toHaveLength(3);
    });

    it('override NE moze poništiti grant druge role', async () => {
      // Override na neprimenljiv scope ne sme ukinuti pristup iz druge role.
      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_NARROW', 'TEAM');
      assignRole(world, 'user-1', 'ROLE_WIDE');

      const user = await loadUser('user-1');

      expect(scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual({});
      expect(await companies.list(user)).toHaveLength(3);
    });

    it('override na jednoj roli ne dira dozvole koje ta rola ne daje', async () => {
      createCustomRole(world, 'ROLE_TICKETS', {
        [PERMISSIONS.TICKET_VIEW]: 'DEPARTMENT',
      });

      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_NARROW', 'OWNED_COMPANIES');
      assignRole(world, 'user-1', 'ROLE_TICKETS');

      const user = await loadUser('user-1');

      expect(PermissionService.scopesFor(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual([
        'OWNED_COMPANIES',
      ]);
      expect(PermissionService.scopesFor(user, PERMISSIONS.TICKET_VIEW)).toEqual([
        'DEPARTMENT',
      ]);
    });

    it('override se primenjuje na SVE dozvole svoje role', async () => {
      createCustomRole(world, 'ROLE_MULTI', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'ALL',
        [PERMISSIONS.CRM_CONTACT_VIEW]: 'ALL',
      });

      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_MULTI', 'OWNED_COMPANIES');

      const user = await loadUser('user-1');

      expect(PermissionService.scopesFor(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual([
        'OWNED_COMPANIES',
      ]);
      expect(PermissionService.scopesFor(user, PERMISSIONS.CRM_CONTACT_VIEW)).toEqual([
        'OWNED_COMPANIES',
      ]);
    });
  });

  // =========================================================================
  describe('fail-closed za nepodrzan/neprimenljiv scope', () => {
    it('sam neprimenljiv scope ne vraca nijedan red', async () => {
      createCustomRole(world, 'ROLE_SELF_ONLY', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'SELF',
      });
      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_SELF_ONLY');

      expect(await companies.list(await loadUser('user-1'))).toHaveLength(0);
    });

    it('neprimenljiv scope ne postaje "bez ogranicenja"', async () => {
      createCustomRole(world, 'ROLE_DEPT_ONLY_2', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'DEPARTMENT',
      });
      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_DEPT_ONLY_2');

      const filter = scopes.buildCompanyFilter(
        await loadUser('user-1'),
        PERMISSIONS.CRM_COMPANY_VIEW,
      );

      // Kljucna razlika: `{}` bi znacilo "sve".
      expect(filter).not.toEqual({});
      expect(ScopeService.isEmptyFilter(filter)).toBe(true);
    });

    it('bez ijednog granta zahtev se odbija, ne prolazi kao neogranicen', async () => {
      createUser(world, { id: 'user-1', roles: [ROLES.NOC_OPERATOR] });
      const user = await loadUser('user-1');

      expect(() =>
        scopes.buildCompanyFilter(user, PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW),
      ).toThrow();
    });

    it('deaktivirana rola ne doprinosi uniji', async () => {
      createCustomRole(world, 'ROLE_OWNED_X', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'OWNED_COMPANIES',
      });
      createCustomRole(world, 'ROLE_ALL_X', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'ALL',
      });

      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_OWNED_X');
      assignRole(world, 'user-1', 'ROLE_ALL_X');

      const allRole = prisma.store.roles.find((role) => role.code === 'ROLE_ALL_X');
      if (allRole) {
        allRole.isActive = false;
      }

      const user = await loadUser('user-1');

      // Ostaje samo OWNED_COMPANIES - `ALL` iz neaktivne role ne vazi.
      expect(PermissionService.scopesFor(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual([
        'OWNED_COMPANIES',
      ]);
      expect(await companies.list(user)).toHaveLength(1);
    });
  });

  // =========================================================================
  describe('duplikati i determinizam', () => {
    it('isti scope iz dve role se ne duplira u uniji', async () => {
      createCustomRole(world, 'ROLE_OWNED_P', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'OWNED_COMPANIES',
      });
      createCustomRole(world, 'ROLE_OWNED_Q', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'OWNED_COMPANIES',
      });

      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_OWNED_P');
      assignRole(world, 'user-1', 'ROLE_OWNED_Q');

      const user = await loadUser('user-1');

      expect(PermissionService.scopesFor(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual([
        'OWNED_COMPANIES',
      ]);
      expect(scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual({
        OR: [{ accountManagerUserId: 'user-1' }],
      });
    });

    it('redosled scope-ova je deterministican bez obzira na redosled dodela', async () => {
      createCustomRole(world, 'ROLE_X_OWNED', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'OWNED_COMPANIES',
      });
      createCustomRole(world, 'ROLE_X_DEPT', {
        [PERMISSIONS.CRM_COMPANY_VIEW]: 'DEPARTMENT',
      });

      createUser(world, { id: 'user-1', roles: [] });
      assignRole(world, 'user-1', 'ROLE_X_OWNED');
      assignRole(world, 'user-1', 'ROLE_X_DEPT');

      const user = await loadUser('user-1');

      // Redosled prati canonical PERMISSION_SCOPES, ne redosled dodele.
      expect(PermissionService.scopesFor(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual([
        'DEPARTMENT',
        'OWNED_COMPANIES',
      ]);
    });
  });
});
