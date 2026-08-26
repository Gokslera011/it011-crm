# IT011 CRM / Intranet Platforma

Interna poslovna platforma IT011 — CRM, Ticketing, NOC i Servis.

> **Dokumentacija je source-of-truth.** Pre bilo kakve izmene pročitati `docs/`,
> počev od [`docs/00-DOCUMENTATION-INDEX.md`](docs/00-DOCUMENTATION-INDEX.md).
>
> Kada se poslovna ili zaključana tehnička odluka menja, **prvo se menja dokument, zatim kod.**

---

## Status

**Phase 0 / M0 — Project Bootstrap.**

Implementirana je tehnička osnova. **Poslovni moduli još ne postoje.**

| Nije implementirano | Faza |
|---|---|
| Entra ID SSO, RBAC, sesije | M1 |
| Company / Contact / Location | M2 |
| Contracts / Customer Services / Providers | M3 |
| Technical Data / Assets | M4 |
| Client 360 | M5 |
| Ticketing | M6 |
| SLA engine | M7 |
| Microsoft Graph Email-to-Ticket | M9 |

Redosled faza: [`docs/06-MVP-IMPLEMENTATION-PLAN.md`](docs/06-MVP-IMPLEMENTATION-PLAN.md) §68.

---

## Zaključane tehničke odluke

Pregled sa referencama: [`docs/02-SYSTEM-ARCHITECTURE.md`](docs/02-SYSTEM-ARCHITECTURE.md) §52.

| ID | Odluka |
|---|---|
| `DEC-01` | ORM je **Prisma** uz PostgreSQL |
| `DEC-02` | Jedan NestJS codebase `apps/api` sa `main.http.ts` i `main.worker.ts`; API i Worker su odvojeni runtime servisi iz **istog Docker image-a** |
| `DEC-03` | **Same-origin**: `portal.it011.com/*` → Next.js, `portal.it011.com/api/*` → NestJS |
| `DEC-04` | Session: opaque server-side ID, HttpOnly cookie, PostgreSQL source-of-truth *(implementira se u M1)* |
| `DEC-09` | Monitoring: Pino, Prometheus, Grafana, Alertmanager, Uptime Kuma, Docker log rotation |
| `DEC-10` | Reverse proxy je **Caddy** |
| `DEC-15` | Canonical permission namespace *(RBAC se implementira u M1)* |
| `OQ-21` | Production portal nije javno dostupan — interna mreža + VPN |
| `OQ-26` | Default timezone **`Europe/Belgrade`** |

Ove odluke se **ne menjaju bez novog odobrenja.**

---

## Struktura repozitorijuma

```text
IT011-CRM/
├── apps/
│   ├── web/                     Next.js (App Router)
│   └── api/                     NestJS — HTTP i Worker iz istog codebase-a
│       └── src/
│           ├── main.http.ts     HTTP/API entrypoint
│           ├── main.worker.ts   background worker entrypoint
│           ├── core/            config, logging, prisma, redis, storage,
│           │                    health, metrics
│           ├── common/          error model
│           ├── http/            HTTP kontroleri
│           └── worker/          worker provideri
├── packages/
│   ├── config/                  deljeni tsconfig + ESLint flat config
│   ├── contracts/               deljeni tipovi i zaključane konstante
│   ├── db/                      Prisma schema i migracije
│   └── ui/                      design tokeni (design system dolazi u M2)
├── infrastructure/
│   ├── caddy/                   Caddyfile (same-origin routing)
│   ├── docker/                  Dockerfile.api, Dockerfile.web
│   ├── monitoring/              Prometheus, Grafana, Alertmanager
│   └── scripts/                 pomoćne skripte
├── docs/                        source-of-truth (00–12)
├── docker-compose.yml
└── .env.example
```

---

## Preduslovi

| Alat | Verzija |
|---|---|
| Node.js | 24 LTS (`.nvmrc`) |
| pnpm | 11 (preko `corepack`) |
| Docker | Engine + Compose v2 |

```bash
corepack enable pnpm
```

---

## Development — start

### 1. Konfiguracija

```bash
cp .env.example .env
```

Popuniti **obavezne** vrednosti u `.env` (bez njih `docker compose` neće startovati):

```text
POSTGRES_PASSWORD
REDIS_PASSWORD
MINIO_ROOT_USER
MINIO_ROOT_PASSWORD
OBJECT_STORAGE_ACCESS_KEY
OBJECT_STORAGE_SECRET
GRAFANA_ADMIN_PASSWORD
```

Uskladiti `DATABASE_URL` i `REDIS_URL` sa lozinkama koje si postavio.

`.env` **nikada** ne ide u Git (`docs/08-SECURITY-AND-OPERATIONS.md` §25).

### 2. Podizanje stack-a

```bash
docker compose up -d --build
```

### 3. Provera

| Šta | URL |
|---|---|
| Portal (web) | http://localhost:8080 |
| API info | http://localhost:8080/api |
| API liveness | http://localhost:8080/api/health/live |
| API readiness | http://localhost:8080/api/health/ready |
| Web liveness | http://localhost:8080/health/live |
| Grafana | http://localhost:3003 |
| Prometheus | http://localhost:9090 |
| Alertmanager | http://localhost:9093 |
| Uptime Kuma | http://localhost:3004 |

`/metrics` **namerno nije** dostupan kroz proxy — Prometheus ga scrape-uje interno
(`docs/08-SECURITY-AND-OPERATIONS.md` §3).

Worker nije iza proxy-ja i **ne koristi `api` prefiks** (on postoji samo zbog DEC-03 rutiranja).
Njegovi endpoint-i su dostupni samo unutar Docker mreže:

```text
API     worker
/api/health/live      /health/live
/api/health/ready     /health/ready
/metrics              /metrics
```

### 4. Zaustavljanje

```bash
docker compose down          # zadržava podatke
docker compose down -v       # briše i volume-e
```

---

## Development bez Dockera

Infrastruktura i dalje ide kroz Docker:

```bash
docker compose up -d postgres redis minio minio-init
pnpm install
pnpm db:generate
pnpm --filter @it011/api run dev          # API   → :3001
pnpm --filter @it011/api run dev:worker   # Worker → :3002
pnpm --filter @it011/web run dev          # Web   → :3000
```

U ovom režimu `.env` mora koristiti `localhost` umesto Docker imena servisa,
i portovi baze/Redisa/MinIO moraju biti dostupni sa hosta.

---

## Komande

```bash
pnpm lint          # ESLint kroz sve pakete
pnpm typecheck     # TypeScript bez emitovanja
pnpm test          # Jest
pnpm build         # build svih paketa i aplikacija
pnpm format        # Prettier
```

### Database

```bash
pnpm db:validate         # validacija Prisma schema fajla
pnpm db:generate         # generisanje Prisma klijenta
pnpm db:migrate:dev      # nova migracija (development)
pnpm db:migrate:deploy   # primena migracija (staging / production)
```

**Prisma schema u Phase 0 nema nijedan model** — to je namerno.
Vidi [`packages/db/README.md`](packages/db/README.md).

`prisma db push` je **zabranjen** u svim okruženjima.

---

## Arhitektura — kako teče zahtev

```text
Browser
   │
   ▼
Caddy  :8080
   │
   ├── /api/*  ──►  api     (NestJS, main.http.ts)    :3001
   └── /*      ──►  web     (Next.js)                 :3000

                    worker  (NestJS, main.worker.ts)  :3002
                    └── isti Docker image kao api, nije iza proxy-ja

   api / worker ──►  postgres  ·  redis  ·  minio
```

Browser komunicira sa **jednim origin-om**. Ne postoji `api.it011.com`.

---

## Logging i metrike

Structured JSON logging kroz **Pino**. Svaki HTTP zahtev nosi correlation ID
u `x-request-id` headeru (`docs/08-SECURITY-AND-OPERATIONS.md` §46).

Tajne se redaktuju pre upisa u log (§45).

Aplikacione metrike u M0:

```text
it011_service_info{service,version,environment}
it011_dependency_up{dependency}
it011_http_requests_total{method,route,status}
it011_http_request_duration_seconds{method,route,status}
it011_worker_heartbeat_timestamp_seconds
```

Detaljno: [`infrastructure/monitoring/README.md`](infrastructure/monitoring/README.md).

---

## Error model

Svi API odgovori sa greškom imaju isti oblik
(`docs/06-MVP-IMPLEMENTATION-PLAN.md` §64):

```json
{
  "code": "NOT_FOUND",
  "message": "...",
  "requestId": "..."
}
```

U produkciji se korisniku **nikada** ne prikazuje stack trace ni interna poruka greške.

---

## Feature flags

Sve rizične integracije su isključene u Phase 0
(`docs/09-DEPLOYMENT-AND-ENVIRONMENTS.md` §11):

```text
EMAIL_INGESTION_ENABLED=false
AUTOMATIC_ACKNOWLEDGEMENT_ENABLED=false
SLA_WORKER_ENABLED=false
AUTO_CLOSE_ENABLED=false
TEAMS_NOTIFICATIONS_ENABLED=false
PROVIDER_AUTOMATION_ENABLED=false
```

Funkcionalnosti iza ovih flag-ova još ne postoje.

---

## Pravila razvoja

`docs/11-CLAUDE-HANDOFF-GUIDE.md` §2, §2a, §6:

- ne menjati poslovna pravila bez izmene dokumenta;
- ne menjati zaključane tehničke odluke bez odobrenja;
- sve DB izmene idu kroz **versioned migracije**;
- backend sprovodi permissions — frontend sakrivanje **nije** security kontrola;
- svaka funkcionalnost nosi testove;
- ne uvoditi dependency bez dokumentovanog razloga.

Pre merge-a: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
