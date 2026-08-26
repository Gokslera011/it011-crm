import { CompaniesService } from '../src/modules/companies/companies.service';
import { PermissionService } from '../src/modules/rbac/permission.service';
import { ScopeService } from '../src/modules/rbac/scope.service';
import { FakePrisma } from './support/fake-prisma';
import { PERMISSIONS, ROLES, createUser, seedRbac } from './support/fixtures';
import type { AuthenticatedUser } from '@it011/contracts';

/**
 * Scope OWNED_COMPANIES.
 *
 * Obavezan regression iz 10-TESTING-AND-ACCEPTANCE.md par. 6b
 * (`GAP-06` / `OQ-28`, 03-ROLES-AND-PERMISSIONS.md par. 26).
 *
 * Postavka iz dokumenta:
 *   Company A -> account_manager_user_id = Sales1
 *   Company B -> account_manager_user_id = Sales2
 *   Company C -> account_manager_user_id = NULL
 */
describe('OWNED_COMPANIES scope', () => {
  let prisma: FakePrisma;
  let world: ReturnType<typeof seedRbac>;
  let permissions: PermissionService;
  let companies: CompaniesService;

  async function loadUser(userId: string): Promise<AuthenticatedUser> {
    const user = await permissions.loadAuthenticatedUser(userId);
    if (!user) {
      throw new Error('Fixture korisnik nije ucitan: ' + userId);
    }
    return user;
  }

  beforeEach(() => {
    prisma = new FakePrisma();
    world = seedRbac(prisma);
    permissions = new PermissionService(prisma.asPrismaService());
    companies = new CompaniesService(prisma.asPrismaService(), new ScopeService());

    createUser(world, {
      id: 'sales1',
      roles: [ROLES.SALES],
      scopeOverride: 'OWNED_COMPANIES',
    });
    createUser(world, {
      id: 'sales2',
      roles: [ROLES.SALES],
      scopeOverride: 'OWNED_COMPANIES',
    });
    createUser(world, { id: 'manager', roles: [ROLES.MANAGEMENT] });

    prisma.store.companies.push(
      {
        id: 'aaaaaaaa-0000-4000-8000-00000000000a',
        legalName: 'Company A',
        shortName: 'A',
        status: 'ACTIVE',
        accountManagerUserId: 'sales1',
      },
      {
        id: 'bbbbbbbb-0000-4000-8000-00000000000b',
        legalName: 'Company B',
        shortName: 'B',
        status: 'ACTIVE',
        accountManagerUserId: 'sales2',
      },
      {
        id: 'cccccccc-0000-4000-8000-00000000000c',
        legalName: 'Company C',
        shortName: 'C',
        status: 'ACTIVE',
        accountManagerUserId: null,
      },
    );
  });

  it('Sales1 vidi svoju firmu', async () => {
    const list = await companies.list(await loadUser('sales1'));

    expect(list.map((company) => company.legalName)).toEqual(['Company A']);
  });

  it('Sales1 NE vidi firmu drugog account manager-a kroz listu', async () => {
    const list = await companies.list(await loadUser('sales1'));

    expect(list.map((company) => company.legalName)).not.toContain('Company B');
  });

  it('Sales1 NE vidi firmu bez account manager-a', async () => {
    const list = await companies.list(await loadUser('sales1'));

    expect(list.map((company) => company.legalName)).not.toContain('Company C');
  });

  it('direktan poziv po ID-u ne moze zaobici scope', async () => {
    const user = await loadUser('sales1');

    await expect(
      companies.findOne(user, 'bbbbbbbb-0000-4000-8000-00000000000b'),
    ).rejects.toThrow();
    await expect(
      companies.findOne(user, 'cccccccc-0000-4000-8000-00000000000c'),
    ).rejects.toThrow();
  });

  it('Management sa ALL scope-om vidi sve tri firme', async () => {
    const list = await companies.list(await loadUser('manager'));

    expect(list.map((company) => company.legalName).sort()).toEqual([
      'Company A',
      'Company B',
      'Company C',
    ]);
  });

  it('promena account manager-a odmah menja vidljivost', async () => {
    const companyB = prisma.store.companies.find((company) => company.legalName === 'Company B');
    if (companyB) {
      companyB.accountManagerUserId = 'sales1';
    }

    const list = await companies.list(await loadUser('sales1'));

    expect(list.map((company) => company.legalName).sort()).toEqual(['Company A', 'Company B']);
  });

  it('deaktiviran account manager ne ruši upit - firma ostaje, samo nije vidljiva', async () => {
    const sales2 = prisma.store.users.find((user) => user.id === 'sales2');
    if (sales2) {
      sales2.status = 'DISABLED';
    }

    // Firma i dalje postoji u bazi.
    expect(prisma.store.companies).toHaveLength(3);

    // Deaktivirani korisnik vise ne moze ni da se autentikuje.
    expect(await permissions.loadAuthenticatedUser('sales2')).toBeNull();

    // Sales1 i dalje vidi samo svoju.
    const list = await companies.list(await loadUser('sales1'));
    expect(list.map((company) => company.legalName)).toEqual(['Company A']);
  });

  it('scope ulazi u upit - paginacija ne otkriva redove van scope-a', async () => {
    // Velika `take` vrednost ne sme prosiriti rezultat van scope-a.
    const list = await companies.list(await loadUser('sales1'), 1000, 0);

    expect(list).toHaveLength(1);
    expect(list[0]?.legalName).toBe('Company A');
  });

  it('ScopeService gradi WHERE fragment, ne filtrira rezultat', async () => {
    const scopes = new ScopeService();
    const user = await loadUser('sales1');

    const filter = scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW);

    // Jedan grant -> unija sa jednim predicate-om.
    expect(filter).toEqual({ OR: [{ accountManagerUserId: 'sales1' }] });
  });

  it('ALL scope daje prazan filter (bez ogranicenja)', async () => {
    const scopes = new ScopeService();
    const user = await loadUser('manager');

    expect(scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual({});
  });

  it('scope koji se ne odnosi na firmu vraca PRAZAN skup, ne celu tabelu', async () => {
    createUser(world, {
      id: 'team-scoped',
      roles: [ROLES.SALES],
      scopeOverride: 'TEAM',
    });

    const list = await companies.list(await loadUser('team-scoped'));

    expect(list).toHaveLength(0);
  });

  it('bez crm.company.view scope resolver odbija zahtev', async () => {
    createUser(world, { id: 'hr-1', roles: [ROLES.HR_ADMINISTRATION] });
    const scopes = new ScopeService();
    const user = await loadUser('hr-1');

    // HR ima crm.company.view, pa koristimo dozvolu koju sigurno nema.
    expect(() =>
      scopes.buildCompanyFilter(user, PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW),
    ).toThrow();
  });
});
