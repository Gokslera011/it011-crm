import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { SessionRevokeReason } from '@it011/contracts';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AppConfigService } from '../../../core/config/app-config.service';

/**
 * Server-side opaque sesije.
 *
 * `DEC-04`, 08-SECURITY-AND-OPERATIONS.md par. 12.
 *
 * KLJUCNE OSOBINE
 * ---------------------------------------------------------------------------
 * 1. Token je opaque - ne nosi ni identitet ni dozvole. Sve se cita iz baze.
 * 2. PostgreSQL je source-of-truth. Redis se NE koristi kao cache za sesije u
 *    M1: kesirana sesija bi mogla nadziveti revoke, a `DEC-04` trazi TRENUTNI
 *    efekat opoziva. Kes se moze uvesti kasnije samo uz invalidaciju koja to
 *    garantuje.
 * 3. U bazi se cuva samo SHA-256 hash tokena. Kompromitovana baza ne daje
 *    upotrebljive sesije.
 * 4. Dva nezavisna isteka: apsolutni (`expiresAt`) i sliding (`idleExpiresAt`).
 * 5. Sirovi token se NIKADA ne loguje (08 par. 45).
 */

export interface IssuedSession {
  /** Sirovi token - ide iskljucivo u HttpOnly cookie, nigde drugde. */
  token: string;
  sessionId: string;
  expiresAt: Date;
}

export interface SessionContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface ValidatedSession {
  sessionId: string;
  userId: string;
}

const TOKEN_BYTES = 32;

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /**
   * Kreira novu sesiju.
   *
   * Zastita od session fixation-a (08 par. 12): poziva se TEK nakon uspesne
   * autentikacije i uvek generise NOV token. Postojeca sesija se prethodno
   * ponistava kroz `rotate`.
   */
  async issue(userId: string, context: SessionContext = {}): Promise<IssuedSession> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const now = new Date();

    const expiresAt = new Date(now.getTime() + this.config.sessionAbsoluteTtlMinutes * 60_000);
    const idleExpiresAt = new Date(now.getTime() + this.config.sessionIdleTtlMinutes * 60_000);

    const session = await this.prisma.client.session.create({
      data: {
        tokenHash: this.hashToken(token),
        userId,
        expiresAt,
        idleExpiresAt,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
      },
      select: { id: true },
    });

    // Namerno bez tokena u logu.
    this.logger.debug('Kreirana sesija ' + session.id);

    return { token, sessionId: session.id, expiresAt };
  }

  /**
   * Rotacija posle login-a.
   *
   * Ako je zahtev vec nosio sesiju, ona se ponistava pre izdavanja nove. Time
   * napadac koji je "podmetnuo" cookie pre prijave ne moze zadrzati vazecu
   * sesiju posle nje.
   */
  async rotate(
    userId: string,
    previousToken: string | null,
    context: SessionContext = {},
  ): Promise<IssuedSession> {
    if (previousToken) {
      await this.revokeByToken(previousToken, 'ROTATED');
    }
    return this.issue(userId, context);
  }

  /**
   * Validira token i produzava sliding istek.
   *
   * Vraca `null` za svaki nevalidan slucaj: nepoznat token, opozvana sesija,
   * apsolutni istek, idle istek, ili korisnik koji vise nije `ACTIVE`.
   *
   * Provera statusa korisnika ovde je ono sto revoke-u daje trenutni efekat i
   * kada je deaktivacija urađena bez eksplicitnog gasenja sesija.
   */
  async validate(token: string): Promise<ValidatedSession | null> {
    const session = await this.prisma.client.session.findUnique({
      where: { tokenHash: this.hashToken(token) },
      select: {
        id: true,
        userId: true,
        revokedAt: true,
        expiresAt: true,
        idleExpiresAt: true,
        user: { select: { status: true } },
      },
    });

    if (!session || session.revokedAt) {
      return null;
    }

    const now = new Date();

    if (session.expiresAt <= now) {
      await this.revokeById(session.id, 'EXPIRED');
      return null;
    }

    if (session.idleExpiresAt <= now) {
      await this.revokeById(session.id, 'IDLE_TIMEOUT');
      return null;
    }

    if (session.user.status !== 'ACTIVE') {
      await this.revokeById(session.id, 'USER_DISABLED');
      return null;
    }

    await this.prisma.client.session.update({
      where: { id: session.id },
      data: {
        lastSeenAt: now,
        idleExpiresAt: new Date(now.getTime() + this.config.sessionIdleTtlMinutes * 60_000),
      },
    });

    return { sessionId: session.id, userId: session.userId };
  }

  async revokeByToken(token: string, reason: SessionRevokeReason): Promise<boolean> {
    const result = await this.prisma.client.session.updateMany({
      where: { tokenHash: this.hashToken(token), revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason },
    });
    return result.count > 0;
  }

  async revokeById(sessionId: string, reason: SessionRevokeReason): Promise<void> {
    await this.prisma.client.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason },
    });
  }

  /**
   * Ponistava sve aktivne sesije korisnika.
   *
   * Koristi se pri offboarding-u i deaktivaciji (08 par. 8) i kada administrator
   * eksplicitno opozove pristup. Efekat je trenutan jer sledeci zahtev cita
   * stanje iz baze.
   */
  async revokeAllForUser(userId: string, reason: SessionRevokeReason): Promise<number> {
    const result = await this.prisma.client.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason },
    });

    if (result.count > 0) {
      this.logger.log(
        'Ponisteno ' + String(result.count) + ' sesija korisnika ' + userId + ' (' + reason + ')',
      );
    }

    return result.count;
  }

  /**
   * Konstantno-vremensko poredjenje - koristi se tamo gde se porede tajne
   * vrednosti (npr. OIDC `state`), da duzina poredjenja ne curi informaciju.
   */
  static safeEquals(a: string, b: string): boolean {
    const bufferA = Buffer.from(a);
    const bufferB = Buffer.from(b);
    if (bufferA.length !== bufferB.length) {
      return false;
    }
    return timingSafeEqual(bufferA, bufferB);
  }
}
