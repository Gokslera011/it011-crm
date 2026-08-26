/**
 * Role kodovi.
 *
 * Izvor: 03-ROLES-AND-PERMISSIONS.md par. 3.
 *
 * Dodatne role mogu biti uvedene kasnije bez promene osnovnog permission modela.
 */

export const ROLES = {
  SYSTEM_ADMINISTRATOR: 'SYSTEM_ADMINISTRATOR',
  MANAGEMENT: 'MANAGEMENT',
  SALES: 'SALES',
  NOC_OPERATOR: 'NOC_OPERATOR',
  NOC_TEAM_LEAD: 'NOC_TEAM_LEAD',
  SERVICE_OPERATOR: 'SERVICE_OPERATOR',
  SERVICE_TEAM_LEAD: 'SERVICE_TEAM_LEAD',
  HR_ADMINISTRATION: 'HR_ADMINISTRATION',
  FINANCE_ACCOUNTING: 'FINANCE_ACCOUNTING',
  READ_ONLY_AUDITOR: 'READ_ONLY_AUDITOR',
} as const;

export type RoleCode = (typeof ROLES)[keyof typeof ROLES];

/**
 * Sektori.
 *
 * Izvor: 03-ROLES-AND-PERMISSIONS.md par. 31.
 */
export const DEPARTMENTS = {
  NOC: 'NOC',
  SERVICE: 'SERVICE',
  SALES: 'SALES',
  MANAGEMENT: 'MANAGEMENT',
  HR_ADMIN: 'HR_ADMIN',
  FINANCE: 'FINANCE',
} as const;

export type DepartmentCode = (typeof DEPARTMENTS)[keyof typeof DEPARTMENTS];

/**
 * Queue-ovi.
 *
 * Izvor: 05-TICKETING-SPECIFICATION.md par. 18.
 * Queue NIJE isto sto i Department (03-ROLES-AND-PERMISSIONS.md par. 32).
 */
export const QUEUES = {
  NOC: 'NOC',
  SERVICE_DESK: 'SERVICE_DESK',
  INFRASTRUCTURE: 'INFRASTRUCTURE',
} as const;

export type QueueCode = (typeof QUEUES)[keyof typeof QUEUES];
