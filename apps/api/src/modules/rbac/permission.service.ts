import { Injectable } from '@nestjs/common';
import { mergeScopes, sortScopes } from '@it011/contracts';
import type { AuthenticatedUser, GrantedPermission, PermissionScope } from '@it011/contracts';
import { PrismaService } from '../../core/prisma/prisma.service';

/**
 * Razresavanje efektivnih dozvola korisnika.
 *
 * 03-ROLES-AND-PERMISSIONS.md par. 2, par. 26.
 *
 * Model: USER -> DEPARTMENT -> TEAM/QUEUE -> ROLE -> PERMISSIONS + SCOPE.
 *
 * RBAC je aditivan (par. 2 - korisnik moze imati dodatne role). Kada vise rola
 * daje istu dozvolu, SVAKI grant zadrzava svoj scope, a efektivni pristup je
 * UNION (logicki OR) njihovih predicate-a.
 *
 * Scope-ovi se NE uporedjuju i ne svode na jedan "najsiri" - `DEPARTMENT` i
 * `OWNED_COMPANIES` filtriraju po razlicitim dimenzijama i nisu uporedivi.
 * Detaljno obrazlozenje u `@it011/contracts` -> `scope.ts`.
 *
 * `user_roles.scope_override`, kada je postavljen, zamenjuje scope grantova koji
 * dolaze iz TE konkretne user-role veze (06 par. 8). Ne dira grantove koje
 * korisnik dobija kroz druge role.
 */
@Injectable()
export class PermissionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Ucitava korisnika sa svim podacima potrebnim za autorizaciju.
   *
   * Vraca `null` kada korisnik ne postoji ili nije `ACTIVE` - 08 par. 7 trazi
   * i validan identitet i ACTIVE lokalni nalog.
   */
  async loadAuthenticatedUser(userId: string): Promise<AuthenticatedUser | null> {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        entraObjectId: true,
        email: true,
        displayName: true,
        status: true,
        departmentId: true,
        teamMemberships: { select: { teamId: true } },
        queueMemberships: { select: { queueId: true } },
        userRoles: {
          select: {
            scopeOverride: true,
            role: {
              select: {
                code: true,
                isActive: true,
                rolePermissions: {
                  select: { scope: true, permission: { select: { code: true } } },
                },
              },
            },
          },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      return null;
    }

    const effective = new Map<string, readonly PermissionScope[]>();
    const roleCodes: string[] = [];

    for (const assignment of user.userRoles) {
      if (!assignment.role.isActive) {
        continue;
      }
      roleCodes.push(assignment.role.code);

      for (const rolePermission of assignment.role.rolePermissions) {
        const code = rolePermission.permission.code;

        // Override vazi samo za grantove OVE user-role veze.
        const scope = assignment.scopeOverride ?? rolePermission.scope;

        // Akumulacija, ne izbor: svi scope-ovi ostaju i ulaze u OR uniju.
        effective.set(code, mergeScopes(effective.get(code) ?? [], scope));
      }
    }

    const permissions: GrantedPermission[] = [...effective.entries()]
      .map(([permission, scopes]) => ({ permission, scopes: sortScopes(scopes) }))
      .sort((a, b) => a.permission.localeCompare(b.permission));

    return {
      userId: user.id,
      entraObjectId: user.entraObjectId,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      departmentId: user.departmentId,
      teamIds: user.teamMemberships.map((membership) => membership.teamId),
      queueIds: user.queueMemberships.map((membership) => membership.queueId),
      roleCodes: [...new Set(roleCodes)].sort(),
      permissions,
    };
  }

  /** Deny-by-default: odsustvo dozvole je odbijanje. */
  static hasPermission(user: AuthenticatedUser, permission: string): boolean {
    return user.permissions.some((granted) => granted.permission === permission);
  }

  /**
   * Svi scope-ovi dodeljeni jednoj dozvoli.
   *
   * Prazan niz znaci da korisnik nema tu dozvolu. Vise vrednosti znaci da je
   * dozvolu dalo vise rola i da se njihovi predicate-i spajaju kroz OR.
   */
  static scopesFor(user: AuthenticatedUser, permission: string): readonly PermissionScope[] {
    return user.permissions.find((granted) => granted.permission === permission)?.scopes ?? [];
  }

  /** Skup kodova - koristi ga `canViewMargin` i field projection sloj. */
  static permissionCodes(user: AuthenticatedUser): ReadonlySet<string> {
    return new Set(user.permissions.map((granted) => granted.permission));
  }
}
