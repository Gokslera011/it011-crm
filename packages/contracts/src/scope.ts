/**
 * Permission scope.
 *
 * Izvor: 03-ROLES-AND-PERMISSIONS.md par. 26.
 *
 * Scope se kombinuje sa permission-om, ne zamenjuje ga, i primenjuje se kao
 * `WHERE` uslov u upitu - NIKADA kao filtriranje u memoriji nakon ucitavanja.
 *
 * NIJE HIJERARHIJA
 * ---------------------------------------------------------------------------
 * `SELF`, `TEAM`, `DEPARTMENT`, `OWNED_COMPANIES` i `ALL` NISU jedna linearna
 * lestvica. `DEPARTMENT` i `OWNED_COMPANIES` filtriraju po razlicitim dimenzijama
 * i mogu predstavljati razlicite, delimicno preklapajuce skupove - nijedan od njih
 * nije "siri" od drugog.
 *
 * Zbog toga se scope-ovi NIKADA ne uporedjuju i ne bira se jedan "pobednicki".
 * Kada vise aktivnih rola daje istu dozvolu, efektivni pristup je UNION (logicki
 * OR) svih dodeljenih scope predicate-a.
 *
 * Namerno ne postoji funkcija koja poredi dva scope-a po sirini - takva funkcija
 * bi tiho vratila pogresan model.
 */

export const PERMISSION_SCOPES = ['SELF', 'TEAM', 'DEPARTMENT', 'OWNED_COMPANIES', 'ALL'] as const;

export type PermissionScope = (typeof PERMISSION_SCOPES)[number];

export function isScope(value: string): value is PermissionScope {
  return (PERMISSION_SCOPES as readonly string[]).includes(value);
}

/**
 * Objedinjuje scope-ove iste dozvole iz vise grantova.
 *
 * Ne bira i ne odbacuje nijedan - samo uklanja duplikate i daje deterministican
 * redosled. Svaki preostali scope kasnije doprinosi svoj predicate `OR` uniji.
 */
export function mergeScopes(
  existing: readonly PermissionScope[],
  incoming: PermissionScope,
): readonly PermissionScope[] {
  if (existing.includes(incoming)) {
    return existing;
  }
  return sortScopes([...existing, incoming]);
}

/** Deterministican redosled - olaksava poredjenje u testovima i logovima. */
export function sortScopes(scopes: readonly PermissionScope[]): PermissionScope[] {
  const order = new Map<PermissionScope, number>(
    PERMISSION_SCOPES.map((scope, index) => [scope, index]),
  );
  return [...scopes].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

/**
 * `ALL` cini uniju neogranicenom za tu dozvolu.
 *
 * 03-ROLES-AND-PERMISSIONS.md par. 26: rola sa `ALL` scope-om vidi sve.
 */
export function isUnrestricted(scopes: readonly PermissionScope[]): boolean {
  return scopes.includes('ALL');
}
