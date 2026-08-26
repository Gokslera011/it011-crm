import { PermissionService } from '../src/modules/rbac/permission.service';
import { FakePrisma } from './support/fake-prisma';
import { PERMISSIONS, ROLES, createUser, seedRbac } from './support/fixtures';

/**
 * Efektivne dozvole - 03-ROLES-AND-PERMISSIONS.md par. 2, par. 26.
 */
describe('PermissionService', () => {
  let prisma: FakePrisma;
  let service: PermissionService;
  let world: ReturnType<typeof seedRbac>;

  beforeEach(() => {
    prisma = new FakePrisma();
    world = seedRbac(prisma);
    service = new PermissionService(prisma.asPrismaService());
  });

  it('ucitava dozvole iz dodeljenih rola', async () => {
    createUser(world, { id: 'noc-1', roles: [ROLES.NOC_OPERATOR] });

    const user = await service.loadAuthenticatedUser('noc-1');

    expect(user).not.toBeNull();
    expect(PermissionService.hasPermission(user!, PERMISSIONS.TICKET_VIEW)).toBe(true);
    expect(user!.roleCodes).toContain(ROLES.NOC_OPERATOR);
  });

  it('vraca null za DISABLED korisnika - i identitet i ACTIVE nalog su obavezni', async () => {
    createUser(world, { id: 'off-1', roles: [ROLES.NOC_OPERATOR], status: 'DISABLED' });

    expect(await service.loadAuthenticatedUser('off-1')).toBeNull();
  });

  it('vraca null za SUSPENDED korisnika', async () => {
    createUser(world, { id: 'susp-1', roles: [ROLES.NOC_OPERATOR], status: 'SUSPENDED' });

    expect(await service.loadAuthenticatedUser('susp-1')).toBeNull();
  });

  it('vraca null za nepostojeceg korisnika', async () => {
    expect(await service.loadAuthenticatedUser('ne-postoji')).toBeNull();
  });

  it('deny by default: korisnik bez rola nema nijednu dozvolu', async () => {
    createUser(world, { id: 'bez-role', roles: [] });

    const user = await service.loadAuthenticatedUser('bez-role');

    expect(user?.permissions).toHaveLength(0);
    expect(PermissionService.hasPermission(user!, PERMISSIONS.CRM_COMPANY_VIEW)).toBe(false);
  });

  it('vise rola je aditivno - SVI scope-ovi se cuvaju, nijedan se ne odbacuje', async () => {
    // Sales daje ticket.view @ OWNED_COMPANIES, Management @ ALL.
    createUser(world, { id: 'dual', roles: [ROLES.SALES, ROLES.MANAGEMENT] });

    const user = await service.loadAuthenticatedUser('dual');

    expect([...PermissionService.scopesFor(user!, PERMISSIONS.TICKET_VIEW)].sort()).toEqual(
      ['ALL', 'OWNED_COMPANIES'],
    );
  });

  it('scopesFor vraca prazan niz kada dozvola ne postoji', async () => {
    createUser(world, { id: 'noc-2', roles: [ROLES.NOC_OPERATOR] });

    const user = await service.loadAuthenticatedUser('noc-2');

    expect(PermissionService.scopesFor(user!, PERMISSIONS.ADMIN_ROLES_MANAGE)).toEqual([]);
  });

  it('scopeOverride sa dodele zamenjuje scope role', async () => {
    createUser(world, {
      id: 'sales-scoped',
      roles: [ROLES.SALES],
      scopeOverride: 'OWNED_COMPANIES',
    });

    const user = await service.loadAuthenticatedUser('sales-scoped');

    // Sales inace ima crm.company.view @ ALL; override ga suzava.
    expect(PermissionService.scopesFor(user!, PERMISSIONS.CRM_COMPANY_VIEW)).toEqual([
      'OWNED_COMPANIES',
    ]);
  });

  it('neaktivna rola se ignorise', async () => {
    createUser(world, { id: 'inactive-role', roles: [ROLES.NOC_OPERATOR] });
    const role = prisma.store.roles.find((candidate) => candidate.code === ROLES.NOC_OPERATOR);
    if (role) {
      role.isActive = false;
    }

    const user = await service.loadAuthenticatedUser('inactive-role');

    expect(user?.permissions).toHaveLength(0);
  });

  it('permissionCodes vraca skup kodova', async () => {
    createUser(world, { id: 'mgmt-1', roles: [ROLES.MANAGEMENT] });
    const user = await service.loadAuthenticatedUser('mgmt-1');

    const codes = PermissionService.permissionCodes(user!);
    expect(codes.has(PERMISSIONS.CRM_SERVICE_FINANCE_CUSTOMER_VIEW)).toBe(true);
  });
});
