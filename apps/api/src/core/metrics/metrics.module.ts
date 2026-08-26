import { Global, Module } from '@nestjs/common';
import { AppConfigModule } from '../config/config.module';
import { HttpMetricsInterceptor } from './http-metrics.interceptor';
import { MetricsService } from './metrics.service';

@Global()
@Module({
  imports: [AppConfigModule],
  providers: [MetricsService, HttpMetricsInterceptor],
  exports: [MetricsService, HttpMetricsInterceptor],
})
export class MetricsModule {}
