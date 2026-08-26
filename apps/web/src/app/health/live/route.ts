import { NextResponse } from 'next/server';

/**
 * Liveness provera web containera.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 48: `live` znaci samo da proces radi
 * i NE proverava zavisnosti.
 *
 * Putanja je `/health/live` — namerno izvan `/api/*`, koji reverse proxy
 * rutira na NestJS (DEC-03).
 */
export const dynamic = 'force-dynamic';

export function GET(): NextResponse {
  return NextResponse.json({
    status: 'ok',
    service: 'web',
    timestamp: new Date().toISOString(),
  });
}
