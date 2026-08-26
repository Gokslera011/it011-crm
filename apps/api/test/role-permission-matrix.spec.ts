import { ALL_PERMISSIONS, PERMISSIONS, PERMISSION_SCOPES, ROLES } from '@it011/contracts';
import { ROLE_DEFINITIONS, ROLE_PERMISSION_MATRIX } from '@it011/db';

/**
 * Validacija seed matrice.
 *
 * Ovi testovi cuvaju `DEC-15` (canonical namespace) i `DEC-13` (podela finansija)
 * od tihe regresije: matrica je isti izvor koji koristi seed, pa greska ovde
 * znaci pogresna prava u bazi.
 */
describe('ROLE_PERMISSION_MATRIX', () => {
  const ALL_PERMISSION_SET = new Set<string>(ALL_PERMISSIONS);

  it('definisane su sve role iz 03 par. 3', () => {
    expect(Object.keys(ROLE_PERMISSION_MATRIX).sort()).toEqual(Object.values(ROLES).sort());
  });

  it('svaka rola ima opis', () => {
    expect(ROLE_DEFINITIONS.map((role) => role.code).sort()).toEqual(
      Object.values(ROLES).sort(),
    );
    for (const role of ROLE_DEFINITIONS) {
      expect(role.description.length).toBeGreaterThan(10);
    }
  });

  it('SVAKA dozvola u matrici postoji u canonical listi', () => {
    const unknown: string[] = [];

    for (const [roleCode, permissionMap] of Object.entries(ROLE_PERMISSION_MATRIX)) {
      for (const permissionCode of Object.keys(permissionMap)) {
        if (!ALL_PERMISSION_SET.has(permissionCode)) {
          unknown.push(roleCode + ' -> ' + permissionCode);
        }
      }
    }

    expect(unknown).toEqual([]);
  });

  it('nijedna dozvola ne koristi ukinuti alias oblik', () => {
    // `DEC-15`: stari oblici bez `crm.` prefiksa se ne vracaju.
    const forbiddenPrefixes = ['contract.', 'service.', 'provider.', 'asset.'];
    const offenders: string[] = [];

    for (const permissionMap of Object.values(ROLE_PERMISSION_MATRIX)) {
      for (const permissionCode of Object.keys(permissionMap)) {
        if (forbiddenPrefixes.some((prefix) => permissionCode.startsWith(prefix))) {
          offenders.push(permissionCode);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('ne postoji nijedna `*.export` dozvola (GAP-07)', () => {
    expect(ALL_PERMISSIONS.filter((code) => code.includes('.export'))).toEqual([]);
  });

  it('ne postoji globalni `document.*` namespace (GAP-08)', () => {
    const globalDocument = ALL_PERMISSIONS.filter((code) => code.startsWith('document.'));
    expect(globalDocument).toEqual([]);
  });

  it('document dozvole su vezane za parent entitet (GAP-08)', () => {
    for (const code of [
      PERMISSIONS.CRM_COMPANY_DOCUMENT_VIEW,
      PERMISSIONS.CRM_CONTRACT_DOCUMENT_VIEW,
      PERMISSIONS.CRM_SERVICE_DOCUMENT_VIEW,
      PERMISSIONS.CRM_ASSET_DOCUMENT_VIEW,
      PERMISSIONS.TICKET_ATTACHMENT_VIEW,
    ]) {
      expect(ALL_PERMISSION_SET.has(code)).toBe(true);
    }
  });

  it('stara objedinjena finansijska dozvola vise ne postoji (DEC-13)', () => {
    expect(ALL_PERMISSION_SET.has('crm.service.finance.view')).toBe(false);
    expect(ALL_PERMISSION_SET.has('crm.service.finance.edit')).toBe(false);
  });

  it('svaki scope u matrici je validna canonical vrednost', () => {
    const validScopes = new Set<string>(PERMISSION_SCOPES);

    for (const permissionMap of Object.values(ROLE_PERMISSION_MATRIX)) {
      for (const scope of Object.values(permissionMap)) {
        expect(validScopes.has(scope)).toBe(true);
      }
    }
  });

  it('SALES ima customer finance, ali NEMA provider finance', () => {
    const sales = ROLE_PERMISSION_MATRIX[ROLES.SALES];

    expect(sales[PERMISSIONS.CRM_SERVICE_FINANCE_CUSTOMER_VIEW]).toBeDefined();
    expect(sales[PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW]).toBeUndefined();
    expect(sales[PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_EDIT]).toBeUndefined();
  });

  it('SALES vidi tikete kroz OWNED_COMPANIES scope (03 par. 18)', () => {
    expect(ROLE_PERMISSION_MATRIX[ROLES.SALES][PERMISSIONS.TICKET_VIEW]).toBe(
      'OWNED_COMPANIES',
    );
  });

  it('SYSTEM_ADMINISTRATOR nema nijednu finansijsku dozvolu (03 par. 4)', () => {
    const admin = ROLE_PERMISSION_MATRIX[ROLES.SYSTEM_ADMINISTRATOR];
    const finance = Object.keys(admin).filter((code) => code.includes('.finance.'));

    expect(finance).toEqual([]);
  });

  it('SYSTEM_ADMINISTRATOR ima administraciju rola', () => {
    expect(
      ROLE_PERMISSION_MATRIX[ROLES.SYSTEM_ADMINISTRATOR][PERMISSIONS.ADMIN_ROLES_MANAGE],
    ).toBe('ALL');
  });

  it('nijedna operativna rola nema admin.roles.manage', () => {
    for (const roleCode of [
      ROLES.MANAGEMENT,
      ROLES.SALES,
      ROLES.NOC_OPERATOR,
      ROLES.NOC_TEAM_LEAD,
      ROLES.SERVICE_OPERATOR,
      ROLES.SERVICE_TEAM_LEAD,
      ROLES.FINANCE_ACCOUNTING,
      ROLES.HR_ADMINISTRATION,
      ROLES.READ_ONLY_AUDITOR,
    ]) {
      expect(ROLE_PERMISSION_MATRIX[roleCode][PERMISSIONS.ADMIN_ROLES_MANAGE]).toBeUndefined();
    }
  });

  it('READ_ONLY_AUDITOR nema nijednu create/edit dozvolu', () => {
    const mutating = Object.keys(ROLE_PERMISSION_MATRIX[ROLES.READ_ONLY_AUDITOR]).filter(
      (code) => code.endsWith('.create') || code.endsWith('.edit') || code.endsWith('.manage'),
    );

    expect(mutating).toEqual([]);
  });

  it('canonical lista nema duplikata', () => {
    expect(new Set(ALL_PERMISSIONS).size).toBe(ALL_PERMISSIONS.length);
  });
});
