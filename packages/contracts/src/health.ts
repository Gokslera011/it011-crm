/**
 * Health check ugovor.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 48:
 *   live  - proces radi
 *   ready - aplikacija moze da sluzi zahtev i kriticne zavisnosti rade
 */

export type ServiceRole = 'api' | 'worker' | 'web';

export type DependencyState = 'up' | 'down' | 'disabled';

export type HealthState = 'ok' | 'degraded';

export interface LivenessResponse {
  status: 'ok';
  service: ServiceRole;
  uptimeSeconds: number;
  timestamp: string;
}

export interface DependencyCheck {
  state: DependencyState;
  latencyMs?: number;
  message?: string;
}

export interface ReadinessResponse {
  status: HealthState;
  service: ServiceRole;
  timestamp: string;
  checks: Record<string, DependencyCheck>;
}

export interface ServiceInfoResponse {
  name: string;
  service: ServiceRole;
  version: string;
  environment: string;
  timezone: string;
}
