import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { PERMISSIONS } from '@it011/contracts';
import type { AuthenticatedUser } from '@it011/contracts';
import { CurrentUser, RequirePermission } from '../rbac/decorators';
import { CompaniesService } from './companies.service';
import type { CompanyListItem } from './companies.service';

/**
 * Read-only Company endpoint-i.
 *
 * Minimalna povrsina potrebna da se `OWNED_COMPANIES` scope sprovede i testira
 * (vidi `CompaniesService`). Pun CRM Company modul dolazi u M2.
 */
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get()
  @RequirePermission(PERMISSIONS.CRM_COMPANY_VIEW)
  async list(@CurrentUser() user: AuthenticatedUser): Promise<CompanyListItem[]> {
    return this.companies.list(user);
  }

  @Get(':id')
  @RequirePermission(PERMISSIONS.CRM_COMPANY_VIEW)
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CompanyListItem> {
    return this.companies.findOne(user, id);
  }
}
