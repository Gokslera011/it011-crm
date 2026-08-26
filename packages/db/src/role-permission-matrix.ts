import { PERMISSIONS, ROLES } from '@it011/contracts';
import type { PermissionCode, PermissionScope, RoleCode } from '@it011/contracts';

/**
 * Role -> permission -> scope mapa.
 *
 * IZVOR ISTINE: 03-ROLES-AND-PERMISSIONS.md
 *   par. 4-13   opisi pojedinacnih rola
 *   par. 14     canonical permission namespace (`DEC-15`)
 *   par. 15     podela finansijskih dozvola (`DEC-13`)
 *   par. 26     scope model
 *   par. 27     default access matrix
 *
 * Ova mapa se NE menja bez izmene dokumentacije.
 *
 * NAPOMENE O SCOPE-U
 * ---------------------------------------------------------------------------
 * Ticket scope: 03 par. 18 kaze da vidljivost tiketa zavisi od queue-a,
 * assigned user-a, sektora, permissions i scope-a. Queue logika je deo M6
 * (Ticketing). U M1 se seed-uje scope dimenzija koja se moze izraziti kroz
 * canonical scope model: operateri rade na nivou sektora (`DEPARTMENT`),
 * Management i System Administrator vide sve (`ALL`), a Prodaja vidi tikete
 * svojih klijenata (`OWNED_COMPANIES`, 03 par. 18).
 *
 * "Ograniceno" iz matrice (HR/Admin) nije scope nego field-level ogranicenje.
 * Scope model ima pet vrednosti i ne moze ga izraziti, pa se HR/Admin seed-uje
 * sa `ALL` na uskoj listi view dozvola - ogranicenje po poljima je stvar
 * serialization sloja u kasnijim fazama.
 */

type RolePermissionSpec = Readonly<Record<PermissionCode, PermissionScope>>;

function scoped(
  scope: PermissionScope,
  ...permissions: PermissionCode[]
): Record<string, PermissionScope> {
  const result: Record<string, PermissionScope> = {};
  for (const permission of permissions) {
    result[permission] = scope;
  }
  return result;
}

const P = PERMISSIONS;

/**
 * System Administrator - 03 par. 4, par. 27.
 *
 * Administrira platformu. NE dobija finance ni HR prava (par. 4, par. 34), i
 * ne moze sam sebi da ih doda (`DEC-17`, par. 28a).
 */
const SYSTEM_ADMINISTRATOR: Record<string, PermissionScope> = {
  ...scoped(
    'ALL',
    P.ADMIN_USERS_MANAGE,
    P.ADMIN_ROLES_MANAGE,
    P.ADMIN_TEAMS_MANAGE,
    P.ADMIN_QUEUES_MANAGE,
    P.ADMIN_SETTINGS_MANAGE,
    P.AUDIT_VIEW,
  ),
  // Tehnicka podrska: pregled operativnih podataka, bez finansija.
  ...scoped(
    'ALL',
    P.CRM_COMPANY_VIEW,
    P.CRM_CONTACT_VIEW,
    P.CRM_LOCATION_VIEW,
    P.CRM_CONTRACT_VIEW,
    P.CRM_SERVICE_VIEW,
    P.CRM_SERVICE_TECHNICAL_VIEW,
    P.CRM_PROVIDER_VIEW,
    P.CRM_ASSET_VIEW,
    P.TICKET_VIEW,
    P.SLA_VIEW,
  ),
};

/**
 * Management - 03 par. 5, par. 27.
 *
 * Sirok poslovni pregled, obe finansijske strane (pa time i marza).
 * Bez administracije korisnika i permission sistema.
 */
const MANAGEMENT: Record<string, PermissionScope> = {
  ...scoped(
    'ALL',
    P.CRM_COMPANY_VIEW,
    P.CRM_COMPANY_DOCUMENT_VIEW,
    P.CRM_CONTACT_VIEW,
    P.CRM_LOCATION_VIEW,
    P.CRM_CONTRACT_VIEW,
    P.CRM_CONTRACT_DOCUMENT_VIEW,
    P.CRM_CONTRACT_FINANCE_VIEW,
    P.CRM_SERVICE_VIEW,
    P.CRM_SERVICE_DOCUMENT_VIEW,
    P.CRM_SERVICE_TECHNICAL_VIEW,
    // Obe strane -> marza vidljiva (`DEC-13`).
    P.CRM_SERVICE_FINANCE_CUSTOMER_VIEW,
    P.CRM_SERVICE_FINANCE_PROVIDER_VIEW,
    P.CRM_PROVIDER_VIEW,
    P.CRM_ASSET_VIEW,
    P.CRM_ASSET_DOCUMENT_VIEW,
    P.TICKET_VIEW,
    P.TICKET_ATTACHMENT_VIEW,
    P.SLA_VIEW,
    P.REPORT_CRM_VIEW,
    P.REPORT_TICKET_VIEW,
    P.REPORT_FINANCE_VIEW,
    P.AUDIT_VIEW,
  ),
};

/**
 * Sales / Prodaja - 03 par. 6, par. 27.
 *
 * ZAKLJUCANO: Prodaja po default-u ima SAMO customer stranu finansijskog
 * izracuna. Provider strana i marza NISU deo default Sales role i mogu biti
 * dodeljene samo eksplicitno (03 par. 6, par. 27).
 *
 * Tiketi: "tikete svojih klijenata" -> `OWNED_COMPANIES` (03 par. 18).
 */
const SALES: Record<string, PermissionScope> = {
  ...scoped(
    'ALL',
    P.CRM_COMPANY_VIEW,
    P.CRM_COMPANY_CREATE,
    P.CRM_COMPANY_EDIT,
    P.CRM_COMPANY_DOCUMENT_VIEW,
    P.CRM_COMPANY_DOCUMENT_UPLOAD,
    P.CRM_CONTACT_VIEW,
    P.CRM_CONTACT_CREATE,
    P.CRM_CONTACT_EDIT,
    P.CRM_LOCATION_VIEW,
    P.CRM_LOCATION_CREATE,
    P.CRM_LOCATION_EDIT,
    P.CRM_CONTRACT_VIEW,
    P.CRM_CONTRACT_CREATE,
    P.CRM_CONTRACT_EDIT,
    P.CRM_CONTRACT_DOCUMENT_VIEW,
    P.CRM_CONTRACT_DOCUMENT_UPLOAD,
    P.CRM_CONTRACT_FINANCE_VIEW,
    P.CRM_CONTRACT_FINANCE_EDIT,
    P.CRM_SERVICE_VIEW,
    P.CRM_SERVICE_CREATE,
    P.CRM_SERVICE_EDIT,
    P.CRM_SERVICE_DOCUMENT_VIEW,
    P.CRM_SERVICE_DOCUMENT_UPLOAD,
    // Samo customer strana. Provider strana NAMERNO izostavljena.
    P.CRM_SERVICE_FINANCE_CUSTOMER_VIEW,
    P.CRM_SERVICE_FINANCE_CUSTOMER_EDIT,
    // "Basic" tehnicki pregled bez prava izmene (par. 27).
    P.CRM_SERVICE_TECHNICAL_VIEW,
    P.CRM_PROVIDER_VIEW,
    P.CRM_ASSET_VIEW,
    P.SLA_VIEW,
    P.REPORT_CRM_VIEW,
  ),
  ...scoped('OWNED_COMPANIES', P.TICKET_VIEW, P.TICKET_ATTACHMENT_VIEW),
};

/** Zajednicke operativne dozvole NOC i Service operatera - 03 par. 7, par. 9. */
const OPERATOR_BASE: Record<string, PermissionScope> = {
  ...scoped(
    'ALL',
    P.CRM_COMPANY_VIEW,
    P.CRM_CONTACT_VIEW,
    P.CRM_LOCATION_VIEW,
    P.CRM_CONTRACT_VIEW,
    P.CRM_SERVICE_VIEW,
    P.CRM_SERVICE_TECHNICAL_VIEW,
    P.CRM_PROVIDER_VIEW,
    P.CRM_ASSET_VIEW,
    P.CRM_ASSET_DOCUMENT_VIEW,
    P.SLA_VIEW,
  ),
  ...scoped(
    'DEPARTMENT',
    P.TICKET_VIEW,
    P.TICKET_CREATE,
    P.TICKET_TAKE,
    P.TICKET_UPDATE,
    P.TICKET_REPLY_CUSTOMER,
    P.TICKET_INTERNAL_NOTE,
    P.TICKET_RESOLVE,
    P.TICKET_PROVIDER_CASE_EDIT,
    P.TICKET_WATCHERS_MANAGE,
    P.TICKET_ATTACHMENT_VIEW,
    P.TICKET_ATTACHMENT_UPLOAD,
  ),
};

/** Dodatna prava Team Lead-a - 03 par. 8, par. 10. */
const TEAM_LEAD_EXTRA: Record<string, PermissionScope> = {
  ...scoped(
    'DEPARTMENT',
    P.TICKET_ASSIGN,
    P.TICKET_REASSIGN,
    P.TICKET_MOVE_QUEUE,
    P.TICKET_CHANGE_PRIORITY,
    P.TICKET_CLOSE,
    P.TICKET_REOPEN,
    P.TICKET_ATTACHMENT_DELETE,
  ),
  ...scoped('DEPARTMENT', P.REPORT_TICKET_VIEW),
};

/** NOC Operator - 03 par. 7. Bez finansija (par. 27). */
const NOC_OPERATOR: Record<string, PermissionScope> = { ...OPERATOR_BASE };

/** NOC Team Lead - 03 par. 8. I dalje bez finansijskih prava. */
const NOC_TEAM_LEAD: Record<string, PermissionScope> = {
  ...OPERATOR_BASE,
  ...TEAM_LEAD_EXTRA,
};

/** Service Operator - 03 par. 9. Bez finansija. */
const SERVICE_OPERATOR: Record<string, PermissionScope> = {
  ...OPERATOR_BASE,
  ...scoped('ALL', P.CRM_ASSET_CREATE, P.CRM_ASSET_EDIT),
};

/** Service Team Lead - 03 par. 10. */
const SERVICE_TEAM_LEAD: Record<string, PermissionScope> = {
  ...SERVICE_OPERATOR,
  ...TEAM_LEAD_EXTRA,
};

/**
 * HR / Administration - 03 par. 11, par. 27.
 *
 * CRM pristup je "Ograniceno" - uzak skup view dozvola. Bez finansija, bez
 * tehnickih podataka, bez tiketa.
 *
 * `hr.*` je rezervisan namespace (03 par. 14) i jos nema konkretnih dozvola;
 * dodaju se kada se HR modul specificira.
 */
const HR_ADMINISTRATION: Record<string, PermissionScope> = {
  ...scoped('ALL', P.CRM_COMPANY_VIEW, P.CRM_CONTACT_VIEW, P.CRM_LOCATION_VIEW),
};

/**
 * Finance / Accounting - 03 par. 12, par. 27.
 *
 * Obe finansijske strane -> marza vidljiva. Bez tehnickih konfiguracija,
 * bez internih NOC napomena, bez HR podataka.
 */
const FINANCE_ACCOUNTING: Record<string, PermissionScope> = {
  ...scoped(
    'ALL',
    P.CRM_COMPANY_VIEW,
    P.CRM_CONTACT_VIEW,
    P.CRM_LOCATION_VIEW,
    P.CRM_CONTRACT_VIEW,
    P.CRM_CONTRACT_DOCUMENT_VIEW,
    P.CRM_CONTRACT_FINANCE_VIEW,
    P.CRM_CONTRACT_FINANCE_EDIT,
    P.CRM_SERVICE_VIEW,
    P.CRM_SERVICE_FINANCE_CUSTOMER_VIEW,
    P.CRM_SERVICE_FINANCE_CUSTOMER_EDIT,
    P.CRM_SERVICE_FINANCE_PROVIDER_VIEW,
    P.CRM_SERVICE_FINANCE_PROVIDER_EDIT,
    P.CRM_PROVIDER_VIEW,
    P.REPORT_CRM_VIEW,
    P.REPORT_FINANCE_VIEW,
  ),
};

/**
 * Read Only / Auditor - 03 par. 13.
 *
 * Nema pravo izmene. Bez finansija po default-u - par. 13 kaze da se pristup
 * "dodatno definise po domenima" (CRM Read Only, Finance Read Only, ...), pa
 * bazna rola ne nosi finansijske dozvole.
 */
const READ_ONLY_AUDITOR: Record<string, PermissionScope> = {
  ...scoped(
    'ALL',
    P.CRM_COMPANY_VIEW,
    P.CRM_CONTACT_VIEW,
    P.CRM_LOCATION_VIEW,
    P.CRM_CONTRACT_VIEW,
    P.CRM_SERVICE_VIEW,
    P.CRM_PROVIDER_VIEW,
    P.CRM_ASSET_VIEW,
    P.TICKET_VIEW,
    P.SLA_VIEW,
    P.AUDIT_VIEW,
  ),
};

export const ROLE_PERMISSION_MATRIX: Readonly<
  Record<RoleCode, Readonly<Record<string, PermissionScope>>>
> = Object.freeze({
  [ROLES.SYSTEM_ADMINISTRATOR]: Object.freeze(SYSTEM_ADMINISTRATOR),
  [ROLES.MANAGEMENT]: Object.freeze(MANAGEMENT),
  [ROLES.SALES]: Object.freeze(SALES),
  [ROLES.NOC_OPERATOR]: Object.freeze(NOC_OPERATOR),
  [ROLES.NOC_TEAM_LEAD]: Object.freeze(NOC_TEAM_LEAD),
  [ROLES.SERVICE_OPERATOR]: Object.freeze(SERVICE_OPERATOR),
  [ROLES.SERVICE_TEAM_LEAD]: Object.freeze(SERVICE_TEAM_LEAD),
  [ROLES.HR_ADMINISTRATION]: Object.freeze(HR_ADMINISTRATION),
  [ROLES.FINANCE_ACCOUNTING]: Object.freeze(FINANCE_ACCOUNTING),
  [ROLES.READ_ONLY_AUDITOR]: Object.freeze(READ_ONLY_AUDITOR),
});

export const ROLE_DEFINITIONS: readonly {
  code: RoleCode;
  name: string;
  description: string;
}[] = Object.freeze([
  {
    code: ROLES.SYSTEM_ADMINISTRATOR,
    name: 'System Administrator',
    description: 'Tehnicka administracija platforme. Bez finance i HR prava (03 par. 4).',
  },
  {
    code: ROLES.MANAGEMENT,
    name: 'Management',
    description: 'Sirok poslovni pregled, obe finansijske strane (03 par. 5).',
  },
  {
    code: ROLES.SALES,
    name: 'Sales / Prodaja',
    description: 'CRM i komercijalni podaci. Samo customer strana finansija (03 par. 6).',
  },
  {
    code: ROLES.NOC_OPERATOR,
    name: 'NOC Operator',
    description: 'Tehnicki i operativni podaci za NOC. Bez finansija (03 par. 7).',
  },
  {
    code: ROLES.NOC_TEAM_LEAD,
    name: 'NOC Team Lead',
    description: 'NOC Operator + assignment i queue upravljanje (03 par. 8).',
  },
  {
    code: ROLES.SERVICE_OPERATOR,
    name: 'Service Operator',
    description: 'Tehnicki podaci za Servis. Bez finansija (03 par. 9).',
  },
  {
    code: ROLES.SERVICE_TEAM_LEAD,
    name: 'Service Team Lead',
    description: 'Service Operator + assignment i queue upravljanje (03 par. 10).',
  },
  {
    code: ROLES.HR_ADMINISTRATION,
    name: 'HR / Administration',
    description: 'Ogranicen CRM pregled. Bez finansija i tehnickih podataka (03 par. 11).',
  },
  {
    code: ROLES.FINANCE_ACCOUNTING,
    name: 'Finance / Accounting',
    description: 'Finansijski podaci, obe strane izracuna (03 par. 12).',
  },
  {
    code: ROLES.READ_ONLY_AUDITOR,
    name: 'Read Only / Auditor',
    description: 'Pregled bez prava izmene. Bez finansija po default-u (03 par. 13).',
  },
]);

export type { RolePermissionSpec };
