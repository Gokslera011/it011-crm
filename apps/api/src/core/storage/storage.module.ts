import { Global, Module } from '@nestjs/common';
import { AppConfigModule } from '../config/config.module';
import { S3StorageService } from './s3-storage.service';
import { STORAGE_PORT } from './storage.port';

@Global()
@Module({
  imports: [AppConfigModule],
  providers: [S3StorageService, { provide: STORAGE_PORT, useExisting: S3StorageService }],
  exports: [STORAGE_PORT, S3StorageService],
})
export class StorageModule {}
