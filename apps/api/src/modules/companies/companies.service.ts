import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiErrorCode, PERMISSIONS } from '@it011/contracts';
import type { AuthenticatedUser } from '@it011/contracts';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ScopeService } from '../rbac/scope.service';

/**
 * Minimalan read-only pristup firmama.
 *
 * OBIM: ovo NIJE CRM Company modul (on dolazi u M2). Postoji iskljucivo da bi
 * `OWNED_COMPANIES` scope imao stvarnu povrsinu na kojoj se sprovodi i testira:
 *
 *   06-MVP-IMPLEMENTATION-PLAN.md par. 10 - "korisnik bez crm.company.view ne
 *   moze citati Company API";
 *   10-TESTING-AND-ACCEPTANCE.md par. 6b - Company A/B/C scope regression test.
 *
 * Nema create/update/delete operacija.
 */

export interface CompanyListItem {
  id: string;
  legalName: string;
  shortName: string | null;
  status: string;
  accountManagerUserId: string | null;
}

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: ScopeService,
  ) {}

  /**
   * Lista firmi u okviru scope-a korisnika.
   *
   * Scope ulazi u `WHERE` uslov upita - nikada se ne filtrira nakon ucitavanja
   * (03-ROLES-AND-PERMISSIONS.md par. 26). Zbog toga paginacija ne moze da
   * "procuri" red van scope-a.
   */
  async list(user: AuthenticatedUser, take = 50, skip = 0): Promise<CompanyListItem[]> {
    const filter = this.scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW);

    const companies = await this.prisma.client.company.findMany({
      where: filter,
      select: {
        id: true,
        legalName: true,
        shortName: true,
        status: true,
        accountManagerUserId: true,
      },
      orderBy: { legalName: 'asc' },
      take,
      skip,
    });

    return companies;
  }

  /**
   * Jedna firma u okviru scope-a.
   *
   * Scope se primenjuje u istom upitu kao i `id`. Direktan poziv po ID-u zato ne
   * moze da zaobidje scope - firma van scope-a se ponasa kao da ne postoji.
   */
  async findOne(user: AuthenticatedUser, companyId: string): Promise<CompanyListItem> {
    const filter = this.scopes.buildCompanyFilter(user, PERMISSIONS.CRM_COMPANY_VIEW);

    const company = await this.prisma.client.company.findFirst({
      where: { ...filter, id: companyId },
      select: {
        id: true,
        legalName: true,
        shortName: true,
        status: true,
        accountManagerUserId: true,
      },
    });

    if (!company) {
      throw new NotFoundException({
        code: ApiErrorCode.NOT_FOUND,
        message: 'Firma nije pronadjena.',
      });
    }

    return company;
  }
}
