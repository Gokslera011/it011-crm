# @it011/db

Prisma schema, migracije i database klijent.

Zaključano: **DEC-01 — Prisma + PostgreSQL** (`docs/02-SYSTEM-ARCHITECTURE.md` §3, §41).

Verzija: **Prisma 7.x**

## Phase 0 / M0 scope

Schema **namerno nema nijedan model**.

`docs/06-MVP-IMPLEMENTATION-PLAN.md` §7:

> Poslovni moduli, Prisma domenski model i business tabele nisu deo Phase 0.

Phase 0 postavlja samo migration infrastrukturu i generisanje klijenta.
Prvi modeli dolaze u M1 (`docs/06-MVP-IMPLEMENTATION-PLAN.md` §8).

## Prisma 7 — gde šta živi

Prisma 7 je uveo dve promene koje menjaju raspored konfiguracije:

| Šta | Gde | Zašto |
|---|---|---|
| `datasource.url` | **`prisma.config.ts` u korenu repozitorijuma** | Od Prisma 7 `url` više nije dozvoljen u `schema.prisma` |
| Runtime konekcija | driver adapter `@prisma/adapter-pg` | Klijent više ne prima connection string direktno |
| `.env` učitavanje | `import 'dotenv/config'` u `prisma.config.ts` | Prisma više ne učitava `.env` implicitno |

Zbog toga se Prisma klijent konstruiše ovde, kroz `createPrismaClient()`, a ne u
aplikaciji — `apps/api` ne zavisi direktno ni od `@prisma/client` ni od `pg`.

```ts
import { createPrismaClient } from '@it011/db';

const prisma = createPrismaClient({ connectionString: process.env.DATABASE_URL! });
```

## Komande

Sve se pokreću iz **korena repozitorijuma** — tamo su i `prisma.config.ts` i `.env`.

```bash
pnpm db:validate         # validacija schema fajla
pnpm db:generate         # generisanje Prisma klijenta
pnpm db:migrate:dev      # nova migracija (development)
pnpm db:migrate:deploy   # primena migracija (staging / production)
pnpm db:migrate:status   # stanje migracija
pnpm db:studio           # Prisma Studio
```

## Pravila

`docs/06-MVP-IMPLEMENTATION-PLAN.md` §62, `docs/09-DEPLOYMENT-AND-ENVIRONMENTS.md` §16,
`docs/08-SECURITY-AND-OPERATIONS.md` §71:

- sve schema promene idu kroz **versioned migracije**;
- **`prisma db push` je zabranjen** u svim okruženjima — briše ručno dodat SQL;
- migracija je **odvojen, kontrolisan deployment korak**;
- migracija se **ne izvršava** iz `api` ili `worker` runtime procesa;
- pre rizične produkcione migracije: svež backup + staging test + rollback plan;
- destruktivne promene idu kroz Expand → Migrate → Switch → Contract
  (`docs/09-DEPLOYMENT-AND-ENVIRONMENTS.md` §17).

Svaka migracija u PR opisu nosi oznaku `[ADDITIVE]`, `[TRANSITIONAL]` ili `[DESTRUCTIVE]`.

## Napomena o verziji

Prisma CLI prijavljuje da je dostupan `8.0.0-rc`. To je **release candidate** i
projekat namerno ostaje na poslednjoj stabilnoj **7.x** liniji dok upgrade ne bude
odobren i testiran na staging-u (`docs/08-SECURITY-AND-OPERATIONS.md` §69).
