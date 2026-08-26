export {
  API_PREFIX,
  DEFAULT_TIMEZONE,
  HEALTH_PATHS,
  METRICS_NAMESPACE,
  METRICS_PATH,
} from './constants';

export { ApiErrorCode, REQUEST_ID_HEADER } from './api-error';
export type { ApiErrorBody, ApiErrorCodeValue } from './api-error';

export type {
  DependencyCheck,
  DependencyState,
  HealthState,
  LivenessResponse,
  ReadinessResponse,
  ServiceInfoResponse,
  ServiceRole,
} from './health';

export {
  ALL_PERMISSIONS,
  PERMISSIONS,
  canViewMargin,
  isFinancePermission,
  isHrPermission,
  isProtectedPrivilege,
} from './permissions';
export type { PermissionCode } from './permissions';

export { PERMISSION_SCOPES, isScope, isUnrestricted, mergeScopes, sortScopes } from './scope';
export type { PermissionScope } from './scope';

export { DEPARTMENTS, QUEUES, ROLES } from './roles';
export type { DepartmentCode, QueueCode, RoleCode } from './roles';

export { SESSION_COOKIE_NAME, SESSION_REVOKE_REASONS, USER_STATUSES } from './auth';
export type {
  AuthenticatedUser,
  CurrentUserResponse,
  GrantedPermission,
  SessionRevokeReason,
  UserStatus,
} from './auth';

export { AUDIT_ACTIONS, SECURITY_EVENT_TYPES, SECURITY_SEVERITIES } from './security';
export type { AuditAction, SecurityEventType, SecuritySeverity } from './security';
