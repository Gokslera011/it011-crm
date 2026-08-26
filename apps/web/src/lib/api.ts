import type { ReadinessResponse } from '@it011/contracts';
import { getInternalApiUrl } from './env';

/**
 * Server-side provera stanja API-ja.
 *
 * Koristi interni URL (Docker mreza), ne prolazi kroz reverse proxy.
 * Nikada ne baca - stranica mora da se renderuje i kada je API nedostupan
 * (07-UI-UX-SPECIFICATION.md par. 52: error state, ne prazna bela strana).
 */
export async function fetchApiReadiness(): Promise<ReadinessResponse | null> {
  try {
    const response = await fetch(getInternalApiUrl() + '/api/health/ready', {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });

    return (await response.json()) as ReadinessResponse;
  } catch {
    return null;
  }
}
