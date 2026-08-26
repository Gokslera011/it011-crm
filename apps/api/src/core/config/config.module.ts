import { Global, Module } from '@nestjs/common';
import { AppConfigService } from './app-config.service';
import { parseEnv } from './env.schema';
import { loadEnvFile } from './load-env';

@Global()
@Module({
  providers: [
    {
      provide: AppConfigService,
      useFactory: (): AppConfigService => {
        loadEnvFile();
        return new AppConfigService(parseEnv(process.env));
      },
    },
  ],
  exports: [AppConfigService],
})
export class AppConfigModule {}
