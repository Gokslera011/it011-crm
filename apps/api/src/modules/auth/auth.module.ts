import { Module, Logger } from '@nestjs/common';
import { AppConfigModule } from '../../core/config/config.module';
import { AppConfigService } from '../../core/config/app-config.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionService } from './session/session.service';
import { EntraOidcProvider } from './oidc/entra-oidc.provider';
import { FakeOidcProvider } from './oidc/fake-oidc.provider';
import { OIDC_PROVIDER } from './oidc/oidc.port';
import type { OidcProviderPort } from './oidc/oidc.port';

/**
 * Auth modul.
 *
 * IZBOR PROVAJDERA
 * ---------------------------------------------------------------------------
 * Ako je Entra konfiguracija kompletna -> `EntraOidcProvider`.
 * Ako nije -> `FakeOidcProvider`, ali ISKLJUCIVO van produkcije.
 *
 * `AppConfigService` odbija start produkcije bez Entra konfiguracije, pa
 * produkcija nikada ne moze zavrsiti na fake provajderu.
 */
@Module({
  imports: [AppConfigModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionService,
    EntraOidcProvider,
    FakeOidcProvider,
    {
      provide: OIDC_PROVIDER,
      inject: [AppConfigService, EntraOidcProvider, FakeOidcProvider],
      useFactory: (
        config: AppConfigService,
        entra: EntraOidcProvider,
        fake: FakeOidcProvider,
      ): OidcProviderPort => {
        if (config.entra) {
          return entra;
        }

        if (config.isProduction) {
          // Nedostizno uz validaciju konfiguracije, ali ostaje kao tvrda brana.
          throw new Error(
            'Produkcija zahteva Entra konfiguraciju. Fake OIDC provajder nije dozvoljen.',
          );
        }

        new Logger('AuthModule').warn(
          'Entra konfiguracija nije postavljena - koristi se fake OIDC provajder (' +
            config.appEnv +
            ').',
        );
        return fake;
      },
    },
  ],
  exports: [AuthService, SessionService, OIDC_PROVIDER, FakeOidcProvider],
})
export class AuthModule {}
