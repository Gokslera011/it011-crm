/**
 * Canonical permission namespace.
 *
 * Izvor: 03-ROLES-AND-PERMISSIONS.md par. 14 (`DEC-15`).
 *
 * Ovo je JEDINI dozvoljeni izvor permission stringova u celom sistemu.
 * Stari alias-i (`contract.view`, `service.finance.view`, `crm.contract.view_limited`,
 * `ticket.comment_internal`, ...) se NE koriste i ne smeju se vratiti.
 *
 * Namespace-i koji se NE uvode:
 *   - `*.export`      -> GAP-07 / DEC-20, export koristi isti read permission
 *   - `document.*`    -> GAP-08, dokument nasledjuje autorizaciju parent entiteta
 */

export const PERMISSIONS = {
  // --- CRM: Company ---------------------------------------------------------
  CRM_COMPANY_VIEW: 'crm.company.view',
  CRM_COMPANY_CREATE: 'crm.company.create',
  CRM_COMPANY_EDIT: 'crm.company.edit',
  CRM_COMPANY_DOCUMENT_VIEW: 'crm.company.document.view',
  CRM_COMPANY_DOCUMENT_UPLOAD: 'crm.company.document.upload',
  CRM_COMPANY_DOCUMENT_DELETE: 'crm.company.document.delete',

  // --- CRM: Contact ---------------------------------------------------------
  CRM_CONTACT_VIEW: 'crm.contact.view',
  CRM_CONTACT_CREATE: 'crm.contact.create',
  CRM_CONTACT_EDIT: 'crm.contact.edit',

  // --- CRM: Location --------------------------------------------------------
  CRM_LOCATION_VIEW: 'crm.location.view',
  CRM_LOCATION_CREATE: 'crm.location.create',
  CRM_LOCATION_EDIT: 'crm.location.edit',

  // --- CRM: Contract --------------------------------------------------------
  CRM_CONTRACT_VIEW: 'crm.contract.view',
  CRM_CONTRACT_CREATE: 'crm.contract.create',
  CRM_CONTRACT_EDIT: 'crm.contract.edit',
  CRM_CONTRACT_DOCUMENT_VIEW: 'crm.contract.document.view',
  CRM_CONTRACT_DOCUMENT_UPLOAD: 'crm.contract.document.upload',
  CRM_CONTRACT_DOCUMENT_DELETE: 'crm.contract.document.delete',
  CRM_CONTRACT_FINANCE_VIEW: 'crm.contract.finance.view',
  CRM_CONTRACT_FINANCE_EDIT: 'crm.contract.finance.edit',

  // --- CRM: Customer Service ------------------------------------------------
  CRM_SERVICE_VIEW: 'crm.service.view',
  CRM_SERVICE_CREATE: 'crm.service.create',
  CRM_SERVICE_EDIT: 'crm.service.edit',
  CRM_SERVICE_DOCUMENT_VIEW: 'crm.service.document.view',
  CRM_SERVICE_DOCUMENT_UPLOAD: 'crm.service.document.upload',
  CRM_SERVICE_DOCUMENT_DELETE: 'crm.service.document.delete',
  CRM_SERVICE_TECHNICAL_VIEW: 'crm.service.technical.view',
  CRM_SERVICE_TECHNICAL_EDIT: 'crm.service.technical.edit',

  /**
   * Finansijske dozvole su podeljene na dve strane izracuna (`DEC-13`).
   * Marza NEMA sopstvenu dozvolu - vidljiva je samo uz OBE strane.
   */
  CRM_SERVICE_FINANCE_CUSTOMER_VIEW: 'crm.service.finance.customer.view',
  CRM_SERVICE_FINANCE_CUSTOMER_EDIT: 'crm.service.finance.customer.edit',
  CRM_SERVICE_FINANCE_PROVIDER_VIEW: 'crm.service.finance.provider.view',
  CRM_SERVICE_FINANCE_PROVIDER_EDIT: 'crm.service.finance.provider.edit',

  // --- CRM: Provider --------------------------------------------------------
  CRM_PROVIDER_VIEW: 'crm.provider.view',
  CRM_PROVIDER_EDIT: 'crm.provider.edit',

  // --- CRM: Asset -----------------------------------------------------------
  CRM_ASSET_VIEW: 'crm.asset.view',
  CRM_ASSET_CREATE: 'crm.asset.create',
  CRM_ASSET_EDIT: 'crm.asset.edit',
  CRM_ASSET_DOCUMENT_VIEW: 'crm.asset.document.view',
  CRM_ASSET_DOCUMENT_UPLOAD: 'crm.asset.document.upload',
  CRM_ASSET_DOCUMENT_DELETE: 'crm.asset.document.delete',

  // --- Ticketing ------------------------------------------------------------
  TICKET_VIEW: 'ticket.view',
  TICKET_CREATE: 'ticket.create',
  TICKET_TAKE: 'ticket.take',
  TICKET_ASSIGN: 'ticket.assign',
  TICKET_REASSIGN: 'ticket.reassign',
  TICKET_MOVE_QUEUE: 'ticket.move_queue',
  TICKET_UPDATE: 'ticket.update',
  TICKET_CHANGE_PRIORITY: 'ticket.change_priority',
  TICKET_REPLY_CUSTOMER: 'ticket.reply_customer',
  TICKET_INTERNAL_NOTE: 'ticket.internal_note',
  TICKET_RESOLVE: 'ticket.resolve',
  TICKET_CLOSE: 'ticket.close',
  TICKET_REOPEN: 'ticket.reopen',
  TICKET_PROVIDER_CASE_EDIT: 'ticket.provider_case.edit',
  TICKET_WATCHERS_MANAGE: 'ticket.watchers.manage',
  TICKET_ATTACHMENT_VIEW: 'ticket.attachment.view',
  TICKET_ATTACHMENT_UPLOAD: 'ticket.attachment.upload',
  TICKET_ATTACHMENT_DELETE: 'ticket.attachment.delete',

  // --- SLA ------------------------------------------------------------------
  SLA_VIEW: 'sla.view',
  SLA_MANAGE: 'sla.manage',

  // --- Reports --------------------------------------------------------------
  REPORT_CRM_VIEW: 'report.crm.view',
  REPORT_TICKET_VIEW: 'report.ticket.view',
  REPORT_FINANCE_VIEW: 'report.finance.view',

  // --- Audit ----------------------------------------------------------------
  AUDIT_VIEW: 'audit.view',

  // --- Administracija -------------------------------------------------------
  ADMIN_USERS_MANAGE: 'admin.users.manage',
  ADMIN_ROLES_MANAGE: 'admin.roles.manage',
  ADMIN_TEAMS_MANAGE: 'admin.teams.manage',
  ADMIN_QUEUES_MANAGE: 'admin.queues.manage',
  ADMIN_SETTINGS_MANAGE: 'admin.settings.manage',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/** Kompletna canonical lista - koristi je seed i validacija. */
export const ALL_PERMISSIONS: readonly PermissionCode[] = Object.freeze(
  Object.values(PERMISSIONS),
);

/**
 * Finansijske dozvole (`DEC-17` par. 3 i 4).
 *
 * Izmena bilo koje od ovih dozvola mora biti auditovana i mora generisati
 * security alert ka Management-u.
 */
export function isFinancePermission(code: string): boolean {
  return (
    code.startsWith('crm.contract.finance.') ||
    code.startsWith('crm.service.finance.') ||
    code === PERMISSIONS.REPORT_FINANCE_VIEW
  );
}

/**
 * HR dozvole (`DEC-17`).
 *
 * `hr.*` je rezervisan namespace (03-ROLES-AND-PERMISSIONS.md par. 14).
 * Konkretne dozvole se definisu kada se HR modul specificira, ali klasifikacija
 * mora postojati vec sada da bi DEC-17 kontrola radila na dodeli.
 */
export function isHrPermission(code: string): boolean {
  return code.startsWith('hr.');
}

/** Dozvole koje `DEC-17` tretira kao privilegovane. */
export function isProtectedPrivilege(code: string): boolean {
  return isFinancePermission(code) || isHrPermission(code);
}

/**
 * Marza nema sopstvenu dozvolu (`DEC-13`).
 *
 * Vidljiva je iskljucivo kada korisnik ima OBE strane izracuna.
 * Ako nedostaje bilo koja, ne sme se vratiti ni marza ni polja iz kojih bi se
 * mogla rekonstruisati.
 */
export function canViewMargin(grantedPermissions: ReadonlySet<string>): boolean {
  return (
    grantedPermissions.has(PERMISSIONS.CRM_SERVICE_FINANCE_CUSTOMER_VIEW) &&
    grantedPermissions.has(PERMISSIONS.CRM_SERVICE_FINANCE_PROVIDER_VIEW)
  );
}
