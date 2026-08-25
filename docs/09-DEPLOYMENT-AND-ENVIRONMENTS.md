# IT011 CRM / Intranet Platforma
## 09 — Deployment and Environments

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform

---

# 1. Cilj

Definisati bezbedan i ponovljiv način razvoja, testiranja i produkcionog deployment-a IT011 CRM/Intranet platforme.

Obavezna okruženja:

- Development
- Staging
- Production

---

# 2. Development

Development služi za lokalni razvoj i testiranje.

Dozvoljeno:

- lokalni Docker;
- test podaci;
- test mailbox;
- debug logging;
- reset test baze.

Nije dozvoljeno:

- koristiti production bazu;
- koristiti production Graph credentials;
- slati test email stvarnim klijentima;
- čuvati production secrets u lokalnom repozitorijumu.

---

# 3. Staging

Staging treba maksimalno da liči na Production.

Koristi:

- isti tip OS-a;
- isti container model;
- PostgreSQL;
- Redis;
- object storage;
- reverse proxy;
- odvojenu Entra/Graph konfiguraciju;
- test mailbox.

Svaki production candidate prvo prolazi Staging.

---

# 4. Production

Production sadrži stvarne poslovne podatke.

Promene moraju biti:

- verzionisane;
- testirane;
- dokumentovane;
- deploy-ovane kontrolisano;
- rollback-aware.

Direktno ručno menjanje source fajlova na serveru nije standardna procedura.

---

# 5. Production layout

```text
Linux VM
│
├── Caddy (Reverse Proxy)
├── Web        Next.js
├── API        NestJS — main.http.ts
├── Worker     NestJS — main.worker.ts (isti image kao API)
├── PostgreSQL
├── Redis
└── Object Storage
```

API i Worker su odvojeni container servisi iz istog codebase-a i istog Docker image-a (`DEC-02`).

Database, Redis i Object Storage management endpoint-i nisu javno izloženi.

---

# 6. DNS i URL model

Production:

```text
portal.it011.com
```

Staging:

```text
portal-staging.it011.com
```

Koristi se **same-origin** model (`DEC-03`):

```text
portal.it011.com/*      → Next.js Web
portal.it011.com/api/*  → NestJS API
```

Ne postoji zaseban `api.it011.com` origin. Browser nikada ne komunicira sa drugim origin-om.

Konačni hostname zaključati pre Entra App Registration konfiguracije; redirect URI se konfiguriše na isti origin, ispod `/api/*`.

---

# 7. Dostupnost

**Status: ZAKLJUČANO (`OQ-21`).**

Production portal **nije javno dostupan sa Interneta**.

Dostupan je iz:

- IT011 interne mreže;
- preko VPN-a.

Entra ID SSO/MFA i lokalni RBAC i dalje važe u punom obimu.

Posledice:

- Microsoft Graph email ingestion koristi **Delta Polling** kao primarni model, bez public webhook zavisnosti;
- TLS sertifikat mora biti obnovljiv bez izlaganja sistema Internetu;
- pristup van firme ide kroz VPN.

Detaljno u `08-SECURITY-AND-OPERATIONS.md` §4.

---

# 8. Reverse Proxy

Reverse Proxy je **Caddy** (`DEC-10`).

Reverse Proxy treba da obavlja:

- TLS termination;
- HTTP → HTTPS redirect;
- routing po same-origin modelu (§6);
- security headers;
- request size limits;
- timeout;
- access logging;
- rate limiting gde je potrebno.

---

# 9. Konfiguracija

Podela:

## Non-secret

```text
APP_ENV
APP_URL
API_URL
LOG_LEVEL
DEFAULT_TIMEZONE=Europe/Belgrade
```

`DEFAULT_TIMEZONE` je zaključan na `Europe/Belgrade` (`OQ-26`).

SLA policy / calendar može imati sopstvenu eksplicitnu timezone vrednost, koja tada ima prednost. Browser timezone nije autoritet za SLA računanje.

## Secret

```text
DATABASE_PASSWORD
ENTRA_CLIENT_SECRET
GRAPH_CLIENT_SECRET
OBJECT_STORAGE_SECRET
```

Secrets ne idu u Git.

---

# 10. `.env.example`

Repository sadrži `.env.example` sa nazivima potrebnih promenljivih, ali bez stvarnih vrednosti.

Production, Staging i Development imaju potpuno odvojene secrets i baze.

---

# 11. Feature Flags

Predvideti:

```text
EMAIL_INGESTION_ENABLED
AUTOMATIC_ACKNOWLEDGEMENT_ENABLED
SLA_WORKER_ENABLED
AUTO_CLOSE_ENABLED
TEAMS_NOTIFICATIONS_ENABLED
PROVIDER_AUTOMATION_ENABLED
```

Ovo omogućava kontrolisano uključivanje rizičnih funkcija.

---

# 12. Container model

Aplikacioni servisi:

```text
web       Next.js
api       NestJS — main.http.ts
worker    NestJS — main.worker.ts
```

`api` i `worker` su odvojeni container servisi, ali se pokreću iz **istog Docker image-a**, sa različitim entrypoint-om (`DEC-02`). Ne postoji zaseban worker image ni zaseban worker codebase.

Infrastructure:

```text
postgres
redis
object-storage
caddy (reverse-proxy)
```

Production image mora biti reproducibilan iz Git repozitorijuma.

---

# 13. Build pipeline

Minimalno:

```text
Install dependencies
Lint
Type Check
Unit Tests
Build Web
Build API
Build Worker
```

Ako kritični korak ne prođe, release se blokira.

---

# 14. Versioning

Svaki production release ima verziju.

Primer:

```text
v0.1.0
v0.2.0
v1.0.0
```

Poželjno je čuvati:

- version;
- Git commit hash;
- build timestamp.

---

# 15. Git workflow

Dovoljan početni model:

```text
main
feature/*
fix/*
```

Production release se taguje.

---

# 16. Database migrations

Sve schema promene kroz **Prisma** versioned migration sistem (`DEC-01`).

Migracija je odvojen, kontrolisan deployment korak — ne izvršava se iz `api` ili `worker` runtime procesa.

Ne menjati produkcionu bazu ručno kao redovan workflow.

Kategorije:

- additive;
- transitional;
- destructive.

Destructive migration zahteva poseban plan i backup.

---

# 17. Bezbedan migration model

Za rizične izmene koristiti:

```text
Expand
→ Migrate
→ Switch
→ Contract
```

Pre rizične production migration:

- fresh backup;
- staging test;
- rollback plan.

---

# 18. Seed Data

Seed može sadržati:

- osnovne role;
- permissions;
- queue-ove;
- service categories;
- ticket categories;
- default konfiguraciju.

Ne sadrži stvarne klijente.

---

# 19. Deployment redosled

Predlog:

```text
1. Readiness / backup check
2. Build approved version
3. Apply migrations
4. Deploy API/Worker
5. Deploy Web
6. Health checks
7. Smoke tests
8. Enable planned feature flags
9. Monitor
```

---

# 20. Smoke test

Minimalno posle deployment-a:

- login;
- Dashboard;
- Client list;
- Client 360;
- Ticket list;
- Ticket detail;
- API health;
- worker health;
- Graph health;
- SLA health.

---

# 21. Rollback

Pre deployment-a mora biti poznato:

- prethodni known-good image;
- kompatibilnost baze;
- rollback koraci;
- restore plan ako migration nije backward-compatible.

---

# 22. Staging obaveza

Svaki production candidate prvo ide na Staging.

Posebno testirati:

- migration;
- authentication;
- permissions;
- Ticketing;
- novu funkcionalnost;
- rollback kada je rizično.

---

# 23. Production approval

AI agent ne odlučuje samostalno da deploy-uje na Production.

Production deploy zahteva eksplicitno odobrenje odgovorne osobe.

---

# 24. Microsoft Graph deployment

Ingestion model je **Delta Polling** (`OQ-21`). Ne postoji public webhook endpoint koji bi trebalo izlagati ili validirati tokom deployment-a.

Email-to-Ticket uključivati fazno:

```text
Graph auth
→ Test mailbox read (delta polling)
→ Create test ticket
→ Threading
→ Acknowledgement
→ Outgoing reply
→ Production feature flag
```

---

# 25. Staging mailbox

Preporuka:

```text
tickets-staging@it011.com
```

Ne koristiti `tickets@it011.com` za Development testove.

---

# 26. Graph cutover

Kod produkcionog uključivanja:

1. potvrditi mailbox;
2. potvrditi permissions;
3. poslati eksterni test email;
4. proveriti attachment;
5. acknowledgement;
6. agent reply;
7. customer reply/threading;
8. failed jobs;
9. uključiti feature flag;
10. pojačano pratiti sistem.

---

# 27. Object Storage

Odvojeni bucket/container po okruženju.

Primer:

```text
it011-crm-dev
it011-crm-staging
it011-crm-prod
```

---

# 28. Deployment Audit

Mora biti moguće odgovoriti:

```text
Ko je deploy-ovao?
Koju verziju?
Kada?
Koje migrations?
Da li je bilo rollback-a?
```

---

# 29. Release Notes

Za važan release beležiti:

- Added;
- Changed;
- Fixed;
- Security;
- Migration Notes;
- Operational Notes.

---

# 30. CI/CD

Poželjno:

```text
Lint
Type Check
Tests
Build
Artifact/Image
Staging
Approval
Production
```

Production ima kontrolisanu approval tačku.

---

# 31. Environment access

Development:
- razvoj.

Staging:
- razvoj + UAT.

Production:
- samo ovlašćeni administratori i servisni identiteti.

---

# 32. SSH / server access

Ako se koristi SSH:

- individualni ključevi;
- bez shared password-a;
- ograničen management pristup;
- offboarding;
- bez rutinskog direct root login-a.

---

# 33. Patching

Redovan patch ciklus za:

- Linux;
- Docker;
- reverse proxy;
- PostgreSQL;
- Redis;
- Node;
- dependency-je.

Security hitne zakrpe mogu ići van redovnog ciklusa.

---

# 34. Go-Live

Preporučeni talasi:

```text
Wave 1 — CRM Core
Wave 2 — Manual Ticketing
Wave 3 — Email-to-Ticket
Wave 4 — SLA/provider/automation tuning
```

Ne uključivati sve rizične funkcije istog dana.

---

# 35. Hypercare

Posle Email-to-Ticket go-live-a posebno pratiti:

- duplikate;
- threading;
- failed jobs;
- outgoing failures;
- Unknown Sender;
- SLA worker;
- Graph auth.

---

# 36. Runbooks

Nakon izbora konkretne infrastrukture napraviti:

```text
RUNBOOK-DEPLOYMENT.md
RUNBOOK-ROLLBACK.md
RUNBOOK-BACKUP.md
RUNBOOK-RESTORE.md
RUNBOOK-EMAIL-FAILURE.md
RUNBOOK-GRAPH-AUTH.md
```

Runbooks moraju sadržati stvarne komande tek kada implementacija postoji.

---

# 37. Deployment acceptance

Deployment model nije spreman ako:

- nema Staging-a;
- Development i Production dele bazu;
- secrets su u Git-u;
- nije poznata production verzija;
- nema rollback plana;
- migrations se rade ručno;
- Graph se prvi put testira u Production-u;
- nema health check-a;
- nema smoke testa.

---

# 38. Finalna smernica

Deployment mora biti:

> ponovljiv, verzionisan, proverljiv i reverzibilan u meri u kojoj database promene to dozvoljavaju.

Production ne sme zavisiti od ručnog kopiranja fajlova i administratorskog pamćenja procedura.
