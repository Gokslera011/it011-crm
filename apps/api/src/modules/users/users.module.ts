import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersController } from './users.controller';
import { UserRolesService } from './user-roles.service';

@Module({
  imports: [AuthModule],
  controllers: [UsersController],
  providers: [UserRolesService],
  exports: [UserRolesService],
})
export class UsersModule {}
