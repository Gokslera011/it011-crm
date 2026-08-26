import { ForbiddenException, Injectable } from '@nestjs/common';
import { ApiErrorCode, isUnrestricted } from '@it011/contracts';
import type { AuthenticatedUser, PermissionScope } from '@it011/contracts';
import { PermissionService } from './permission.service';

/**
 * Prevodjenje permission scope-a u uslov upita.
 *
 * 03-ROLES-AND-PERMISSIONS.md par. 26:
 *   "scope je filter nad upitom, ne filter nad rezultatom - primenjuje se u
 *    WHERE uslovu, nikada u memoriji nakon ucitavanja."
 *
 * MODEL: UNION PREDICATE-A
 * ---------------------------------------------------------------------------
 * Svaki `role_permission` grant proizvodi SVOJ predicate. Kada vise aktivnih
 * rola daje istu dozvolu, efektivni pristup je UNION (logicki OR) svih
 * dozvoljenih predicate-a.
 *
 * Primer:
 *   Rola A: crm.company.view + DEPARTMENT
 *   Rola B: crm.company.view + OWNED_COMPANIES
 *
 *   WHERE <department predicate> OR <owned companies predicate>
 *
 * Scope-ovi se NE uporedjuju i ne bira se jedan "najsiri" - `DEPARTMENT` i
 * `OWNED_COMPANIES` filtriraju po razlicitim dimenzijama i nisu uporedivi.
 *
 * FAIL-CLOSED
 * ---------------------------------------------------------------------------
 * Scope koji se ne moze primeniti na dati entitet doprinosi PRAZAN skup uniji -
 * niti prosiruje pristup, niti ponistava grantove drugih rola. Ako nijedan grant
 * nije primenljiv, rezultat je prazan skup, nikada cela tabela.
 */

/** Jedan predicate u `OR` uniji za entitete koji pripadaju firmi. */
export interface CompanyScopePredicate {
  accountManagerUserId?: string;
  /** `{ in: [] }` je namerno nemoguc uslov - fail-closed doprinos uniji. */
  id?: { in: string[] };
}

/**
 * WHERE fragment za `companies`.
 *
 * Prazan objekat znaci "bez ogranicenja" (`ALL` grant, par. 26 st. 4).
 * U suprotnom je `OR` unija svih primenljivih predicate-a.
 */
export type CompanyScopeFilter = Record<string, never> | { OR: CompanyScopePredicate[] };

/** Predicate koji ne moze da se poklopi ni sa jednim redom. */
const MATCHES_NOTHING: CompanyScopePredicate = { id: { in: [] } };

@Injectable()
export class ScopeService {
  /**
   * Gradi WHERE fragment za `companies` iz SVIH scope grantova date dozvole.
   *
   * Ponasanje po scope-u:
   *   ALL                  -> unija je neogranicena; vraca se `{}`;
   *   OWNED_COMPANIES      -> firme gde je korisnik account manager;
   *   SELF/TEAM/DEPARTMENT -> firma nema te dimenzije; doprinos je prazan skup.
   */
  buildCompanyFilter(user: AuthenticatedUser, permission: string): CompanyScopeFilter {
    const scopes = PermissionService.scopesFor(user, permission);

    if (scopes.length === 0) {
      // Guard je vec trebalo da odbije zahtev; ovo je druga linija odbrane.
      throw new ForbiddenException({
        code: ApiErrorCode.FORBIDDEN,
        message: 'Nedostaje dozvola: ' + permission,
      });
    }

    // `ALL` bilo kog granta cini celu uniju neogranicenom.
    if (isUnrestricted(scopes)) {
      return {};
    }

    const predicates = scopes.map((scope) => this.companyPredicateFor(scope, user));

    // Svaki grant doprinosi svoj predicate - i onaj koji ne moze nista da vrati.
    // Time nijedan neprimenljiv scope ne moze poništiti grant druge role.
    return { OR: predicates };
  }

  /** Predicate jednog granta. Nepodrzan scope daje fail-closed doprinos. */
  private companyPredicateFor(
    scope: PermissionScope,
    user: AuthenticatedUser,
  ): CompanyScopePredicate {
    switch (scope) {
      case 'OWNED_COMPANIES':
        return { accountManagerUserId: user.userId };
      case 'SELF':
      case 'TEAM':
      case 'DEPARTMENT':
        // Firma nema korisnicku, timsku ni sektorsku dimenziju.
        return MATCHES_NOTHING;
      case 'ALL':
        // Obradjeno ranije kroz `isUnrestricted`; ovde je nedostizno.
        return {};
      default:
        return this.exhaustive(scope);
    }
  }

  /** Kompajler prijavljuje gresku ako se doda nova scope vrednost bez obrade. */
  private exhaustive(scope: never): never {
    throw new Error('Neobradjen permission scope: ' + String(scope));
  }

  /** Da li filter uopste moze da vrati ijedan red. */
  static isEmptyFilter(filter: CompanyScopeFilter): boolean {
    if (!('OR' in filter)) {
      return false;
    }
    return filter.OR.every((predicate) => predicate.id?.in.length === 0);
  }

  static describe(scopes: readonly PermissionScope[]): string {
    return scopes.join(' OR ');
  }
}
