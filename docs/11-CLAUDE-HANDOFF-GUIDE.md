# IT011 CRM / Intranet Platforma
## 11 — Claude Code / Claude Design Handoff Guide

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform  
**Namena:** Pravila predaje dokumentacije AI development alatima

---

# 1. Source-of-truth

Pre coding-a Claude Code treba da pročita kompletnu dokumentaciju u `/docs`.

Ključni dokumenti:

```text
01-PROJECT-SCOPE.md
02-SYSTEM-ARCHITECTURE.md
03-ROLES-AND-PERMISSIONS.md
04-CRM-DATA-MODEL.md
05-TICKETING-SPECIFICATION.md
06-MVP-IMPLEMENTATION-PLAN.md
07-UI-UX-SPECIFICATION.md
08-SECURITY-AND-OPERATIONS.md
09-DEPLOYMENT-AND-ENVIRONMENTS.md
10-TESTING-AND-ACCEPTANCE.md
```

---

# 2. Zaključane poslovne odluke

Claude Code/Design ne menjaju bez eksplicitnog odobrenja:

- sistem je interni;
- nema klijentskog portala;
- `tickets@it011.com` automatski kreira tiket;
- klijent dobija acknowledgement;
- jedna firma može imati više lokacija;
- ugovor može pokrivati jednu, više ili sve lokacije;
- Customer Service povezuje komercijalni i tehnički deo;
- NOC i Servis ne vide finansijske podatke po default-u;
- NOC i Servis koriste isti Ticketing;
- postoji hibridni Queue + Assignment model;
- Customer Reply i Internal Note su različite backend akcije;
- Internal Note nikada ne ide klijentu;
- First Response i Resolution SLA su odvojeni;
- acknowledgement nije First Response;
- Critical/HITNO mora biti jasno označen;
- provider case/ticket povezuje se sa IT011 tiketom;
- credentials nisu obična CRM polja.

---

# 2a. Zaključane tehničke odluke — Phase 0

Claude Code/Design ne menjaju bez eksplicitnog odobrenja:

- ORM je **Prisma** uz PostgreSQL (`DEC-01`);
- postoji **jedan** NestJS codebase `apps/api`, sa `main.http.ts` i `main.worker.ts` entrypoint-ima; API i Worker su odvojeni runtime/container servisi iz istog codebase-a i istog Docker image-a; nema zasebnog `apps/worker` codebase-a (`DEC-02`);
- topologija je **same-origin**: `portal.it011.com/*` → Next.js, `portal.it011.com/api/*` → NestJS; nema zasebnog `api.it011.com` origin-a (`DEC-03`);
- session je **opaque server-side session ID** u HttpOnly cookie-ju; PostgreSQL je source-of-truth; Redis samo cache; session se mora moći odmah revoke-ovati (`DEC-04`);
- monitoring stack: Pino, Prometheus, Grafana, Alertmanager, Uptime Kuma, Docker log rotation; Loki + Promtail pre M9 (`DEC-09`);
- reverse proxy je **Caddy** (`DEC-10`);
- canonical permission namespace iz `03-ROLES-AND-PERMISSIONS.md` §14; stari nekonzistentni alias-i se ne koriste (`DEC-15`);
- production portal **nije javno dostupan** — interna mreža i VPN; Graph ingestion koristi **Delta Polling**, ne public webhook (`OQ-21`);
- default timezone je **`Europe/Belgrade`**; SLA policy/calendar može imati sopstvenu timezone vrednost; browser timezone nije autoritet (`OQ-26`).

Pregled sa referencama: `02-SYSTEM-ARCHITECTURE.md` §52.

---

# 2b. Zaključane odluke — M1 (Auth + RBAC)

Claude Code/Design ne menjaju bez eksplicitnog odobrenja:

- finansijske dozvole su **podeljene** na `crm.service.finance.customer.*` i
  `crm.service.finance.provider.*`; marža nema sopstvenu dozvolu i prikazuje se samo
  kada korisnik ima **obe** strane izračuna (`DEC-13`);
- NOC i Servis po default-u i dalje ne vide nijednu finansijsku stranu;
- **Prodaja po default-u ima samo customer stranu** — vidi Customer MRC/OTC, ali ne
  vidi trošak provajdera ni maržu; provider finance prava se mogu dodeliti eksplicitno,
  ali **nisu deo default Sales role**;
- Management i Finance mogu imati obe strane prema matrici u
  `03-ROLES-AND-PERMISSIONS.md` §27;
- korisnik **ne može menjati sopstvene role ni permissions**; System Administrator ne
  može sam sebi dodeliti Finance ni HR prava; takve izmene se auditiraju i generišu
  security alert ka Management-u (`DEC-17`);
- pun break-glass workflow **nije** deo MVP-a;
- `companies.account_manager_user_id` je nullable FK ka `users` i predstavlja primarnog
  Account Manager-a; permission scope je proširen sa `OWNED_COMPANIES`; jedan primarni
  Account Manager po firmi, **bez N:N modela** (`GAP-06` / `OQ-28`);
- zaseban `*.export` permission namespace se **ne uvodi** — export koristi isti read
  permission, isti scope filter i isti serialization sloj kao API (`GAP-07` / `DEC-20`);
- globalni `document.*` namespace se **ne uvodi** — dokument nasleđuje autorizacioni
  kontekst parent entiteta; poznavanje document UUID-a nikada nije dovoljan uslov za
  pristup (`GAP-08`).

Pregled sa referencama: `02-SYSTEM-ARCHITECTURE.md` §53.

Odluke koje nisu na ovim listama ostaju otvorene u `12-TECHNICAL-IMPLEMENTATION-REVIEW.md` §15 i rešavaju se po milestone-ima.

---

# 3. Prvi Claude Code zadatak

**Status: IZVRŠEN.** Rezultat: `12-TECHNICAL-IMPLEMENTATION-REVIEW.md`.

Prvi zadatak nije bio coding.

Korišćen prompt:

```text
Pročitaj kompletnu dokumentaciju u /docs za IT011 CRM/Intranet projekat.

Ne implementiraj ništa u ovom koraku.

Napravi technical implementation review koji:

1. rezimira razumevanje sistema;
2. proverava kontradikcije između dokumenata;
3. navodi otvorena tehnička pitanja;
4. predlaže finalnu repo/monorepo strukturu;
5. predlaže ORM za PostgreSQL i migration strategiju;
6. predlaže Entra ID/OIDC implementaciju;
7. predlaže Microsoft Graph Email-to-Ticket arhitekturu;
8. predlaže BullMQ/outbox/retry model;
9. predlaže file/object storage i malware scanning model;
10. predlaže minimalni monitoring/logging stack;
11. predlaže deployment topologiju;
12. proverava security rizike;
13. mapira dokumentovane faze u konkretne development milestone-e;
14. navodi odluke koje zahtevaju eksplicitno odobrenje pre coding-a.

Ne menjaj poslovna pravila.
Ne generiši kod.
Ne inicijalizuj projekat.
```

---

# 4. Nakon Technical Review-a

Proces:

```text
Technical Review
↓
Razgovor i odluke
↓
Ažuriranje /docs
↓
Odobrenje
↓
Phase 0 Bootstrap
```

---

# 5. Phase 0 prompt

```text
Implementiraj Phase 0 iz 06-MVP-IMPLEMENTATION-PLAN.md.

Scope je samo project bootstrap.

Poštuj zaključane tehničke odluke iz 02-SYSTEM-ARCHITECTURE.md §52.

Postavi:
- repository/workspace;
- Next.js web;
- NestJS API (apps/api/src/main.http.ts);
- NestJS worker (apps/api/src/main.worker.ts, isti codebase i isti Docker image);
- PostgreSQL;
- Prisma setup i migration infrastrukturu;
- Redis;
- object storage abstraction;
- Caddy reverse proxy sa same-origin routing-om
  (/ -> Next.js, /api/* -> NestJS);
- Docker development stack;
- lint;
- typecheck;
- unit test infrastructure;
- health checks;
- Pino structured logging;
- monitoring baseline
  (Prometheus, Grafana, Alertmanager, Uptime Kuma, Docker log rotation);
- .env.example sa DEFAULT_TIMEZONE=Europe/Belgrade;
- README development instructions.

Ne implementiraj CRM business entitete.
Ne implementiraj Ticketing.
Ne implementiraj Graph integraciju.
Ne pravi poslovni Prisma model ni business tabele.

Pre promene prikaži plan i listu fajlova.
Posle promene pokreni lint, typecheck, tests i build.
```

---

# 6. Standardni development task template

```text
TASK:
Implementiraj [naziv funkcionalnosti].

SOURCE OF TRUTH:
- [relevantni docs]

SCOPE:
- [šta ulazi]

OUT OF SCOPE:
- [šta ne ulazi]

RULES:
- Ne menjaj poslovnu logiku.
- Ne menjaj permissions bez odobrenja.
- Sve DB izmene kroz migration.
- Backend sprovodi permissions.
- Dodaj testove.
- Ne dodaj nepotrebne dependency-je.

PRE-CODE:
1. Analiziraj postojeći kod.
2. Navedi plan.
3. Navedi fajlove.
4. Navedi migrations.
5. Navedi rizike.

POST-CODE:
1. Lint.
2. Typecheck.
3. Tests.
4. Build.
5. Change summary.
6. Navedi šta zahteva manual/UAT.
```

---

# 7. Prvi Claude Design zadatak

```text
Analiziraj IT011 CRM/Intranet dokumentaciju, posebno:
- 01-PROJECT-SCOPE.md
- 03-ROLES-AND-PERMISSIONS.md
- 04-CRM-DATA-MODEL.md
- 05-TICKETING-SPECIFICATION.md
- 07-UI-UX-SPECIFICATION.md

Ne menjaj poslovnu logiku.

Prvo napravi design review i design system proposal.

Zatim dizajniraj:
1. Global App Shell
2. NOC Ticket List
3. Ticket Detail
4. Client 360
5. Customer Service Detail

Obavezno obradi:
- Critical;
- SLA Risk;
- Waiting Provider;
- Unknown Sender;
- Internal Note vs Reply Customer;
- permission-sensitive finance data.

Desktop-first.
Data-dense.
Profesionalno.
Bez marketing-style layout-a.
```

---

# 8. Claude Design guardrails

Claude Design ne menja:

- Ticket statuse;
- SLA;
- permissions;
- database relacije;
- email threading;
- klijentski portal;
- finance visibility.

Ako UX predlog zahteva poslovnu promenu:

```text
STOP
→ Explain
→ Request approval
```

---

# 9. Implementacioni milestone-i

```text
M0 — Bootstrap
M1 — Auth/RBAC
M2 — Company/Location/Contact
M3 — Contracts/Services/Providers
M4 — Technical Data/Assets
M5 — Client 360
M6 — Manual Ticketing
M7 — SLA
M8 — Ticketing UI
M9 — Graph Email-to-Ticket
M10 — Provider Case
M11 — Alerts/Notifications
M12 — Reports/Search
M13 — Hardening/UAT/Go-Live
```

---

# 10. Tehnologije koje ne uvodimo bez potrebe

Ne uvoditi prerano:

- mikroservise;
- Kubernetes;
- Kafka;
- Elasticsearch/OpenSearch;
- GraphQL;
- event sourcing;
- custom workflow engine;
- AI auto-resolution;
- klijentski portal.

Nova tehnologija mora rešavati dokumentovan problem.

---

# 11. Dokumentacija pre koda

Ako se poslovna odluka menja:

```text
Dogovor
↓
Update odgovarajućeg .md dokumenta
↓
Review uticaja
↓
Code change
```

Ne dozvoliti da kod tiho postane novi source-of-truth.

---

# 12. Review AI output-a

Pre merge-a proveriti:

- da li prati docs;
- da li postoji scope creep;
- da li je promenio business logic;
- da li su permissions backend-enforced;
- da li koristi canonical permission stringove iz `03-ROLES-AND-PERMISSIONS.md` §14;
- da li je scope primenjen u upitu, a ne u memoriji;
- da li export deli serialization sloj sa API-jem;
- da li dokument razrešava parent entitet pre isporuke;
- da li je dodao testove;
- da li failure states postoje;
- da li je uneo nepotrebne dependencies;
- da li je dokumentacija i dalje tačna.

---

# 13. Definition of successful handoff

Claude Code mora moći da objasni bez nagađanja:

```text
Ko koristi sistem?
Kako radi CRM?
Kako su firme/lokacije/usluge povezane?
Kako radi Ticketing?
Kako radi Email-to-Ticket?
Kako radi SLA?
Ko vidi finansije?
Kako se aplikacija deploy-uje?
Kako se testira?
Šta ne sme samostalno da menja?
```

---

# 14. Finalna smernica

Claude Code i Claude Design su implementacioni alati.

Dokumentacija ostaje projektni source-of-truth.

Proces:

> dokumentuj → review → implementiraj → testiraj → potvrdi → ažuriraj dokumentaciju kada se odluka promeni.
