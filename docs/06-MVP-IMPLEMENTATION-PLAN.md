# IT011 CRM / Intranet Platforma
## 06 — MVP Implementation Plan

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform  
**Cilj:** Kontrolisana izrada prvog produkcionog MVP-a  
**Razvojni alati:** Claude Code + Claude Design  
**Source-of-truth:** Dokumentacija u `docs/`

---

# 1. Svrha dokumenta

Ovaj dokument definiše redosled razvoja IT011 CRM/Intranet platforme.

Cilj nije da se odmah razviju svi planirani moduli, već da se prvo napravi stabilno zajedničko jezgro i produkciono upotrebljiv MVP za:

- CRM;
- klijente;
- lokacije;
- kontakte;
- ugovore;
- Customer Services;
- providere;
- assets;
- interni Ticketing;
- NOC;
- Servis;
- osnovni SLA;
- Email-to-Ticket.

Razvoj mora pratiti već usvojene dokumente:

```text
01-PROJECT-SCOPE.md
02-SYSTEM-ARCHITECTURE.md
03-ROLES-AND-PERMISSIONS.md
04-CRM-DATA-MODEL.md
05-TICKETING-SPECIFICATION.md
```

Claude Code i Claude Design ne treba samostalno da menjaju poslovna pravila definisana u ovim dokumentima.

---

# 2. Glavni razvojni princip

Razvoj se radi iterativno.

Svaka faza treba da prođe sledeći ciklus:

```text
Specification
      ↓
Database / API
      ↓
UI
      ↓
Testing
      ↓
Review
      ↓
Acceptance
      ↓
Next Phase
```

Ne razvijati veliki broj funkcionalnosti paralelno bez završene osnovne vertikale.

---

# 3. Predložena struktura repozitorijuma

Početni predlog:

```text
IT011-CRM/
│
├── apps/
│   ├── web/                    Next.js
│   └── api/                    NestJS — HTTP i Worker iz istog codebase-a
│       └── src/
│           ├── main.http.ts    HTTP/API entrypoint
│           └── main.worker.ts  BullMQ / background worker entrypoint
│
├── packages/
│   ├── shared/
│   ├── config/
│   └── ui/
│
├── infrastructure/
│   ├── docker/
│   ├── caddy/
│   └── scripts/
│
├── docs/
│   ├── 01-PROJECT-SCOPE.md
│   ├── 02-SYSTEM-ARCHITECTURE.md
│   ├── 03-ROLES-AND-PERMISSIONS.md
│   ├── 04-CRM-DATA-MODEL.md
│   ├── 05-TICKETING-SPECIFICATION.md
│   └── 06-MVP-IMPLEMENTATION-PLAN.md
│
├── .env.example
├── docker-compose.yml
├── README.md
└── package.json
```

## Worker arhitektura

Zaključano, `DEC-02`:

- postoji **jedan** NestJS codebase — `apps/api`;
- `apps/api/src/main.http.ts` je HTTP/API entrypoint;
- `apps/api/src/main.worker.ts` je BullMQ/background worker entrypoint;
- API i Worker su **odvojeni runtime/container servisi**, ali koriste isti codebase i **isti Docker image**;
- **ne pravi se** zaseban `apps/worker` codebase.

Reverse proxy konfiguracija se drži u `infrastructure/caddy/` (`DEC-10`).

Ostatak monorepo strukture može se prilagoditi tokom Phase 0, ali moduli i odgovornosti moraju ostati jasno razdvojeni, a gore navedene zaključane odluke se ne menjaju.

---

# 4. Predloženi stack

## Frontend

```text
Next.js
React
TypeScript
```

## Backend

```text
NestJS
TypeScript
REST API
```

## Database

```text
PostgreSQL
Prisma (ORM + versioned migracije)
```

## Background processing

```text
Redis
BullMQ
```

## File storage

```text
S3-compatible object storage
MinIO za self-hosted varijantu
```

## Authentication

```text
Microsoft Entra ID SSO

Session:
opaque server-side session ID
HttpOnly cookie
PostgreSQL kao source-of-truth
Redis samo kao cache
```

## Email integration

```text
Microsoft Graph API
tickets@it011.com

Ingestion model:
Delta Polling (bez public webhook zavisnosti)
```

## Deployment

```text
Linux VM
Docker
Caddy (Reverse Proxy)

Topologija (same-origin):
portal.it011.com/*      → Next.js
portal.it011.com/api/*  → NestJS API
```

## Logging / Monitoring

```text
Pino
Prometheus
Grafana
Alertmanager
Uptime Kuma
Docker log rotation

Pre M9:
Loki + Promtail
```

Zaključane tehničke odluke: `DEC-01`, `DEC-02`, `DEC-03`, `DEC-04`, `DEC-09`, `DEC-10`, `DEC-15`, `OQ-21`, `OQ-26`.

Pregled u `02-SYSTEM-ARCHITECTURE.md` §52.

---

# 5. Okruženja

Od početka koristiti tri okruženja:

```text
Development
Staging
Production
```

## Development

Za lokalni razvoj.

Može koristiti:

- lokalni PostgreSQL;
- lokalni Redis;
- lokalni MinIO;
- test Entra aplikaciju;
- test mailbox ili kontrolisanu development email integraciju.

## Staging

Mora što više ličiti na produkciju.

Koristi se za:

- integraciono testiranje;
- Email-to-Ticket;
- permissions testove;
- SLA testove;
- korisničku verifikaciju;
- deployment probe.

## Production

Koristi se isključivo za stvarne poslovne podatke.

---

# 6. Git i verzionisanje

Pre prve ozbiljne izmene:

```text
git init
```

Napraviti inicijalni commit sa:

- dokumentacijom;
- osnovnim README;
- `.gitignore`;
- `.env.example`;
- početnom strukturom.

Pravila:

- ne commitovati `.env`;
- ne commitovati credentials;
- ne commitovati production secrets;
- koristiti jasne commit poruke;
- velike funkcionalnosti razvijati kroz branch-eve ili kontrolisane feature commit-e.

---

# 7. Faza 0 — Project Bootstrap

## Cilj

Napraviti stabilnu tehničku osnovu bez poslovnih modula.

## Claude Code zadaci

- inicijalizacija repozitorijuma;
- monorepo / workspace setup;
- Next.js aplikacija;
- NestJS API — `main.http.ts` entrypoint;
- NestJS Worker — `main.worker.ts` entrypoint, isti codebase i image;
- PostgreSQL konekcija;
- Prisma setup i migration infrastruktura;
- Redis konekcija;
- MinIO/S3 abstraction;
- Caddy reverse proxy sa same-origin routing-om;
- Docker Compose;
- development environment;
- linting;
- formatting;
- TypeScript strict konfiguracija;
- osnovni health endpoint;
- centralna error handling struktura;
- Pino structured logging;
- osnovni monitoring baseline (Prometheus, Grafana, Alertmanager, Uptime Kuma, Docker log rotation);
- `.env.example` uključujući `DEFAULT_TIMEZONE=Europe/Belgrade`;
- README sa development instrukcijama.

Poslovni moduli, Prisma domenski model i business tabele **nisu** deo Phase 0.

## Acceptance

```text
docker compose up
```

treba da podigne kompletno development okruženje.

Web i API health check moraju raditi bez ručnog popravljanja konfiguracije.

Routing mora raditi po same-origin modelu (`DEC-03`):

```text
/       → Next.js
/api/*  → NestJS API
```

API i Worker moraju se podizati kao odvojeni servisi iz istog image-a (`DEC-02`).

---

# 8. Faza 1 — Authentication i Core

## Cilj

Pre poslovnih podataka napraviti sigurno zajedničko jezgro.

## Implementirati

- Entra ID SSO;
- lokalni User profil;
- Departments;
- Teams;
- Roles;
- Permissions;
- Queue membership model;
- backend authorization guards;
- permission scope resolver — `SELF | TEAM | DEPARTMENT | OWNED_COMPANIES | ALL`
  (`GAP-06`, `03-ROLES-AND-PERMISSIONS.md` §26);
- zaštitu od samododele privilegija (`DEC-17`, `03-ROLES-AND-PERMISSIONS.md` §28a);
- audit osnovu;
- basic notification model;
- application settings.

## Ključne tabele

```text
users
departments
teams
team_memberships

roles
permissions
role_permissions
user_roles

queues
queue_memberships

sessions

audit_logs
notifications
application_settings
```

`sessions` je posledica `DEC-04` — PostgreSQL je source-of-truth za sessions, a session mora moći odmah da se revoke-uje pri offboarding-u ili deaktivaciji korisnika.

## Napomene uz M1 odluke

`user_roles` i `role_permissions` moraju podržati **scope** uz permission
(`03-ROLES-AND-PERMISSIONS.md` §26). Scope `OWNED_COMPANIES` se razrešava kroz
`companies.account_manager_user_id`, pa je Company model preduslov za pun scope
resolver — u M1 se implementira mehanizam, a `OWNED_COMPANIES` postaje operativan
kada Company entitet postoji (M2).

Seed permission liste mora koristiti **canonical namespace** iz
`03-ROLES-AND-PERMISSIONS.md` §14, uključujući podelu finansijskih dozvola na
customer/provider stranu (`DEC-13`) i document dozvole po parent entitetu (`GAP-08`).

Zaseban `*.export` namespace se **ne seed-uje** (`GAP-07`).

---

# 9. Entra ID integracija

Potrebno pripremiti:

- App Registration;
- redirect URI-je;
- client/application ID;
- tenant ID;
- potrebne API permissions;
- staging i production konfiguraciju.

Aplikacija mapira Entra identitet na lokalnog korisnika.

Primer:

```text
Entra Object ID
        ↓
Local User
        ↓
Role + Team + Queue Membership
```

Lokalni profil ne čuva Microsoft password.

## Redirect URI i session

Zbog same-origin topologije (`DEC-03`), redirect URI se konfiguriše na `portal.it011.com` origin, ispod `/api/*` putanje. Ne koristi se zaseban `api.it011.com` origin.

Posle uspešne Entra autentikacije aplikacija kreira sopstvenu sesiju prema `DEC-04`:

```text
opaque server-side session ID
HttpOnly cookie
PostgreSQL kao source-of-truth
Redis samo kao cache
```

---

# 10. Core permission testovi

Pre CRM implementacije potvrditi:

- korisnik bez `crm.company.view` ne može čitati Company API;
- frontend ne prikazuje modul;
- direktan API poziv takođe vraća zabranu;
- System Administrator ne dobija automatski finance prava;
- NOC i Servis ne dobijaju finansijske podatke kroz API response;
- **korisnik ne može izmeniti sopstvene role ni permissions** (`DEC-17`);
- **System Administrator ne može sam sebi dodeliti Finance ni HR prava** (`DEC-17`);
- izmena Finance/HR privilegija generiše audit zapis i security alert (`DEC-17`);
- scope filter se primenjuje u upitu, ne u memoriji — uključujući `OWNED_COMPANIES`.

Ovo je kritičan acceptance uslov.

---

# 11. Faza 2 — CRM Foundation

## Cilj

Napraviti osnovu za sve klijentske i Ticketing podatke.

## Implementirati

```text
Company
Company Role
Company Domain

Location

Contact
Contact Role
Contact ↔ Location
```

## UI

- lista firmi;
- search;
- create/edit Company;
- Company detail;
- Contacts tab;
- Locations tab;
- status Active/Inactive.

---

# 12. Claude Design — prvi angažman

Claude Design treba uključiti tek kada je osnovni informacioni model stabilan.

Prvi zadatak:

- globalni app shell;
- sidebar;
- topbar;
- dashboard skeleton;
- Company list;
- Company detail / Client 360 osnovni layout;
- forms;
- tables;
- badges;
- responsive ponašanje.

Design ne treba da izmišlja poslovne entitete.

Dobija dokumentaciju kao input.

---

# 13. UI Design System

Pre širenja sistema definisati:

- typography;
- spacing;
- table styles;
- form controls;
- modal/drawer pattern;
- status badge;
- priority badge;
- empty states;
- error states;
- loading states;
- confirmation dialogs;
- toast/notification pattern.

Cilj je da CRM i Ticketing izgledaju kao jedan proizvod.

---

# 14. Faza 3 — Contracts i Customer Services

## Implementirati

```text
contracts
contract_locations
contract_amendments

service_categories
service_catalog

customer_services
customer_service_locations
customer_service_contacts

provider_profiles
customer_service_providers
```

## Funkcionalnosti

- ugovor za klijenta;
- jedan ili više Customer Services;
- service scope:
  - SINGLE;
  - SELECTED;
  - ALL;
- MRC/OTC;
- provider cost;
- currency;
- datum aktivacije;
- datum isteka;
- ugovor / aneks attachment;
- provider Circuit ID.

---

# 15. Financial permission test

Finansijske dozvole su podeljene na dve strane (`DEC-13`,
`03-ROLES-AND-PERMISSIONS.md` §15).

Obavezno testirati:

## Management / Finance

Imaju obe strane i vide:

- Customer MRC / OTC — `crm.service.finance.customer.view`;
- Provider MRC / OTC — `crm.service.finance.provider.view`;
- maržu — jer imaju **obe** dozvole.

## Sales — obavezan test delimičnih prava

Default Sales rola ima **samo customer stranu**
(`03-ROLES-AND-PERMISSIONS.md` §6, §27):

```text
crm.service.finance.customer.view = true
crm.service.finance.provider.view = false
```

Sales mora dobiti:

- Customer MRC / OTC.

Sales **ne sme** dobiti:

- Provider MRC / OTC;
- maržu.

Ni kroz API, ni kroz export, ni kroz report.

Marža se ne sme moći rekonstruisati iz vraćenih polja — nije dovoljno izostaviti samo
polje `margin`. Ako response sadrži provider vrednosti "radi izračuna na frontend-u",
test je pao.

Ovo je najvažniji finance test u MVP-u: Sales je jedina default rola koja ima tačno
jednu stranu izračuna, pa se tu curenje najlakše potkrade.

## NOC / Service

Nemaju nijednu stranu i ne vide:

- Customer MRC / OTC;
- provider cost;
- maržu.

Ali vide:

- naziv ugovora;
- service status;
- provider;
- SLA;
- tehničke podatke.

---

# 16. Faza 4 — Technical Data i Assets

## Implementirati

```text
technical_schemas
technical_field_definitions
customer_service_technical_data

asset_types
assets
asset_customer_services
```

## Početne tehničke šeme

Najmanje:

### Internet / ISP

- bandwidth;
- Circuit ID;
- public IP;
- subnet;
- gateway;
- VLAN;
- CPE;
- demarcation;
- provider.

### Microsoft 365

- Tenant ID;
- tenant name;
- primary domain;
- license summary;
- renewal date.

---

# 17. Asset funkcionalnosti

MVP treba da omogući:

- create/edit Asset;
- company;
- location;
- manufacturer;
- model;
- serial;
- IP;
- MAC;
- ownership;
- status;
- linked Customer Services;
- history kroz audit.

---

# 18. Faza 5 — Client 360

## Cilj

Pre Ticketing-a obezbediti centralni pregled klijenta.

## Tabovi

```text
Pregled
Kontakti
Lokacije
Ugovori
Usluge
Oprema
Dokumenti
Događaji
Tiketi
Komunikacija
```

Tiketi mogu biti prazan placeholder dok Ticketing nije spreman.

## Pregled treba da prikazuje

- osnovne podatke;
- primary kontakt;
- lokacije;
- aktivne ugovore;
- aktivne usluge;
- otvorene događaje;
- kasnije otvorene tikete.

---

# 19. Faza 6 — Ticketing Core

## Implementirati pre email integracije

```text
tickets
ticket_categories
ticket_subcategories
ticket_messages
ticket_status_history
ticket_assignment_history
ticket_watchers
ticket_assets
ticket_affected_locations
ticket_affected_services
ticket_relations
ticket_tags
```

## Manual Ticket flow

Prvo mora potpuno da radi ručno kreiran tiket.

To omogućava testiranje poslovnog workflow-a bez komplikacije Microsoft Graph integracije.

---

# 20. Manual Ticket MVP

Forma:

- Company;
- Contact;
- Location;
- Primary Service;
- Affected Services;
- Assets;
- Ticket Type;
- Category;
- Subcategory;
- Impact;
- Urgency;
- Priority;
- Queue;
- Assigned User;
- Subject;
- Description;
- Attachments.

Akcije:

- Create;
- Take;
- Assign;
- Reassign;
- Move Queue;
- Internal Note;
- Resolve;
- Close;
- Reopen.

---

# 21. Ticket status engine

Implementirati definisana stanja:

```text
NEW
TRIAGE
ASSIGNED
IN_PROGRESS
WAITING_CUSTOMER
WAITING_PROVIDER
RESOLVED
CLOSED
CANCELLED
REOPENED
```

Ne koristiti proizvoljan string status.

Transition pravila treba centralizovati u backend-u.

---

# 22. Priority engine

Implementirati:

```text
Impact × Urgency
```

Priority:

```text
LOW
NORMAL
HIGH
CRITICAL
```

Automatski rezultat je predlog.

Svaka ručna promena se audit-uje.

---

# 23. Critical UX

Claude Design treba posebno da definiše Critical stanje.

Obavezno:

- crveni indikator;
- HITNO / CRITICAL badge;
- SLA countdown;
- jasno izdvajanje u listi;
- Critical quick filter;
- dashboard counter.

Ne oslanjati se samo na boju.

---

# 24. Faza 7 — SLA Engine

SLA implementirati nakon stabilnog Ticket workflow-a.

## Tabele

```text
sla_policies
sla_targets
sla_calendars
sla_calendar_periods
sla_calendar_exceptions
ticket_sla_state
ticket_sla_events
```

## Obavezni targeti

```text
FIRST_RESPONSE
RESOLUTION
```

---

# 25. SLA pravila

Implementirati:

- Global Default;
- Customer override;
- Contract override;
- Customer Service override;
- Priority-specific target;
- Business Hours;
- 24x7;
- Custom Calendar;
- timezone;
- Waiting Customer pause;
- configurable Waiting Provider pause.

---

# 26. SLA testing

Napraviti automatske test scenarije:

- ticket kreiran u radno vreme;
- ticket kreiran van radnog vremena;
- vikend;
- praznik;
- 24/7 SLA;
- Waiting Customer pause;
- resume;
- Waiting Provider sa pause;
- Waiting Provider bez pause;
- First Response;
- Resolution;
- breach;
- reopen.

Bez ovih testova SLA nije spreman za produkciju.

---

# 27. Faza 8 — Ticketing UI

Claude Design dobija:

- `03-ROLES-AND-PERMISSIONS.md`;
- `04-CRM-DATA-MODEL.md`;
- `05-TICKETING-SPECIFICATION.md`.

Treba dizajnirati:

- Ticketing dashboard;
- ticket list;
- quick filters;
- queue navigation;
- ticket detail;
- timeline;
- right-side context panel;
- email reply composer;
- internal note composer;
- assignment UX;
- SLA UX;
- Provider Case UX.

---

# 28. Ticket list

Kolone:

```text
Priority
Ticket ID
Company
Location
Subject
Category
Queue
Assigned To
Status
Age
Last Activity
SLA
```

Quick filteri:

```text
My Tickets
Unassigned
Critical
SLA Risk
Waiting Customer
Waiting Provider
Resolved Today
```

---

# 29. Ticket detail

Predloženi layout:

```text
HEADER
Ticket ID
Priority
Status
Queue
Assigned

MAIN
Timeline / komunikacija

RIGHT PANEL
Company
Contact
Location
Primary Service
Affected Services
Assets
SLA
Provider Case
Watchers
Related Tickets
```

---

# 30. Faza 9 — Microsoft Graph Email-to-Ticket

Email integraciju uključiti tek kada Manual Ticket workflow radi stabilno.

## Razlog

Email ingestion uvodi dodatnu kompleksnost:

- Graph;
- threading;
- duplicate detection;
- HTML body;
- attachments;
- retries;
- outgoing email;
- unknown senders.

Ako je osnovni Ticketing nestabilan, teško je razlikovati business bug od integration bug-a.

---

# 31. Microsoft 365 priprema

Potrebno pripremiti:

- `tickets@it011.com`;
- mailbox tip;
- Graph App Registration;
- potrebne Graph permissions;
- secret/certificate način autentikacije;
- development/staging mailbox strategiju;
- production pristup.

Production Graph secret ne sme biti u source code-u.

---

# 32. Email ingestion milestone 1

Prvo implementirati samo:

```text
New email
→ ingest
→ store metadata
→ create ticket
→ no advanced matching
```

Acceptance:

- svaki validan novi email napravi tačno jedan tiket;
- attachment se sačuva;
- original sender se vidi;
- email body se pravilno prikazuje.

---

# 33. Email ingestion milestone 2

Dodati:

- contact match;
- company match;
- company domain match;
- Unknown Sender flow;
- location suggestion;
- Customer Service suggestion.

---

# 34. Email ingestion milestone 3

Dodati threading:

- Internet Message-ID;
- In-Reply-To;
- References;
- Ticket ID Subject fallback.

Acceptance:

Odgovor na tiket **ne sme** kreirati novi tiket.

---

# 35. Email ingestion milestone 4

Dodati:

- automatic acknowledgement;
- SR/EN template;
- outgoing customer reply;
- CC support;
- delivery failure state;
- retry.

---

# 36. Email ingestion milestone 5

Dodati:

- Importance signal;
- keyword priority hint;
- routing hints;
- spam/non-ticket state;
- failed processing UI/log;
- manual retry.

---

# 37. Background worker model

Worker obrađuje:

- Graph ingestion;
- acknowledgement;
- outgoing mail;
- retries;
- SLA;
- notifications;
- auto-close;
- scheduled alerts.

Ne slati email direktno iz glavnog HTTP request-a ako to može blokirati korisnički zahtev.

---

# 38. Faza 10 — Provider Case

Implementirati:

```text
ticket_provider_cases
```

Podržati:

- Provider;
- Provider Ticket ID;
- status;
- opened;
- last update;
- notes;
- close.

UI treba da omogući brzo kopiranje tehničkih informacija usluge za prijavu provideru.

---

# 39. Faza 11 — Events i Contract Alerts

Implementirati:

- events;
- contract expiration alert;
- termination notice alert;
- scheduled reminders.

Početni alerti:

```text
Contract expires in X days
Termination deadline approaching
Event due today
Event overdue
```

Tačan broj dana mora biti configurable.

---

# 40. Faza 12 — Notifications

MVP kanali:

```text
IN_APP
EMAIL
```

Kasnije:

```text
MICROSOFT_TEAMS
```

Obavezni triggeri:

- New Ticket;
- Critical Ticket;
- Assigned To Me;
- Customer Reply;
- SLA Warning;
- SLA Breach;
- Ticket Reopened;
- Contract Expiry.

---

# 41. Faza 13 — Reports i Dashboard

## CRM

- aktivni klijenti;
- aktivni ugovori;
- ugovori pred istekom;
- usluge po klijentu;
- Customer MRC;
- Provider MRC;
- gross difference.

## Ticketing

- open;
- closed;
- Critical;
- SLA breach;
- tickets per client;
- tickets per operator;
- tickets per queue;
- average First Response;
- average Resolution.

---

# 42. Excel export

Početno podržati export za:

- CRM list view;
- contracts;
- Customer Services;
- Ticket list;
- osnovne report-e.

Export mora poštovati permissions.

Zaključano (`GAP-07` / `DEC-20`, `03-ROLES-AND-PERMISSIONS.md` §15a): **ne uvodi se**
zaseban `*.export` permission namespace.

Export koristi:

- isti backend read permission kao odgovarajući API poziv;
- isti scope filter;
- isti field projection / serialization sloj.

> Korisnik nikada ne sme kroz Excel/CSV export dobiti podatak koji ne sme da vidi u aplikaciji.

Praktična posledica: export se **ne piše kao zaseban upit**. Ako gradi sopstveni SQL
ili sopstveni mapper, pravilo se ne može garantovati.

NOC korisnik ne sme dobiti finansijske kolone kroz Excel ako ih ne vidi u UI-u.

---

# 43. Faza 14 — Search

Global Search:

```text
Company
Contact
Location
Contract
Customer Service
Ticket
Asset
Circuit ID
IP
Provider Ticket ID
```

Početno koristiti PostgreSQL mogućnosti.

Ne uvoditi Elasticsearch/OpenSearch bez realne potrebe.

---

# 44. Faza 15 — Hardening

Pre produkcije uraditi:

- permission review;
- security headers;
- rate limiting;
- input validation;
- HTML sanitization;
- attachment validation;
- malware scanning;
- audit review;
- secrets review;
- backup verification;
- restore test;
- Graph retry test;
- failed email test;
- SLA edge-case test.

---

# 45. Backup plan

Pre production go-live:

- automatski PostgreSQL backup;
- object storage backup;
- off-host kopija;
- retention;
- restore procedura;
- najmanje jedan uspešan restore test.

---

# 46. Logging i observability

Minimalno:

- application log;
- API errors;
- authentication errors;
- permission denied events po potrebi;
- Graph ingestion errors;
- job failures;
- outgoing email failures;
- SLA worker failures.

Audit log ostaje zaseban poslovni zapis.

---

# 47. Testing strategija

Potrebno je kombinovati:

## Unit tests

Za:

- business rules;
- priority calculation;
- SLA calculations;
- permission helpers;
- email parsing helpers.

## Integration tests

Za:

- database;
- API;
- authentication;
- Graph abstraction;
- background jobs.

## End-to-End tests

Za ključne workflow-e.

---

# 48. Obavezni E2E scenariji

## CRM

```text
Create Company
→ Add Location
→ Add Contact
→ Create Contract
→ Add Customer Service
→ Add Provider
→ Add Technical Data
→ Add Asset
```

## Manual Ticket

```text
Create Ticket
→ Assign
→ In Progress
→ Reply Customer
→ Resolve
→ Close
```

## Email Ticket

```text
Receive email
→ Create Ticket
→ Match Company
→ Acknowledge
→ Agent reply
→ Customer replies
→ Same Ticket updated
```

## SLA

```text
Create Critical Ticket
→ SLA countdown
→ warning
→ First Response
→ Waiting Customer pause
→ resume
→ resolve
```

---

# 49. Negative E2E scenariji

Obavezno testirati:

- NOC pokušava da pročita MRC;
- Service pokušava da pročita provider cost;
- korisnik bez `ticket.reply_customer` šalje email;
- duplicate Graph event;
- malformed email;
- attachment sa zabranjenim tipom;
- outgoing email failure;
- unknown sender;
- reply na Closed tiket;
- SLA kroz vikend/praznik.

---

# 50. Staging acceptance

Pre produkcije staging mora proći realističan pilot.

Predlog pilot grupe:

- 1 System Administrator;
- 1 Management korisnik;
- 1–2 NOC korisnika;
- 1–2 Service korisnika;
- 1 Sales korisnik.

Pilot treba da testira realne scenarije bez produkcionog rizika.

---

# 51. UAT — User Acceptance Testing

Za svaki modul napraviti kratak acceptance checklist.

Primer Ticketing:

- mogu da otvorim tiket;
- firma je jasno prikazana;
- lokacija se bira;
- usluga se bira;
- Critical je vidljiv;
- Take Ticket radi;
- reply klijentu radi;
- interna napomena ne ide klijentu;
- SLA radi;
- Provider Ticket ID se čuva;
- odgovor na email se thread-uje.

---

# 52. Production readiness kriterijumi

Ne ići u produkciju dok nisu potvrđeni:

```text
Authentication
Permissions
Backup
Restore
Audit
CRM Core
Manual Ticketing
Email-to-Ticket
Threading
Outgoing Reply
SLA
Critical Flow
Failed Job Handling
Monitoring/Logging
```

---

# 53. Go-Live strategija

Preporuka je fazni go-live.

## Faza A

CRM read/write:

- klijenti;
- kontakti;
- lokacije;
- ugovori;
- usluge;
- assets.

## Faza B

Manual Ticketing:

- NOC;
- Servis.

## Faza C

Email-to-Ticket:

`tickets@it011.com`

Tek nakon potvrde da threading i outgoing reply rade stabilno.

---

# 54. Email cutover

Kod uključivanja `tickets@it011.com`:

1. napraviti finalni mailbox backup/export plan gde je potrebno;
2. potvrditi Graph pristup;
3. potvrditi acknowledgement;
4. testirati test email spolja;
5. testirati odgovor;
6. testirati reply threading;
7. potvrditi da nema duplih tiketa;
8. uključiti produkcioni ingestion;
9. pratiti failed jobs.

---

# 55. Data migration

Ako postoje postojeći CRM podaci u Excel-u ili drugim izvorima, ne unositi ih ručno bez plana.

Napraviti:

```text
Extract
→ Clean
→ Normalize
→ Validate
→ Import Staging
→ Review
→ Production Import
```

---

# 56. Import prioritet

Preporučeni redosled:

```text
Companies
↓
Locations
↓
Contacts
↓
Contracts
↓
Customer Services
↓
Providers
↓
Technical Data
↓
Assets
```

Tek nakon toga Ticketing može pravilno da prepoznaje firmu/uslugu.

---

# 57. Seed data

Development/Staging treba da imaju test podatke.

Primeri:

- test klijenti;
- više lokacija;
- ISP ugovor;
- IT maintenance ugovor;
- provider;
- Customer Service;
- NOC korisnik;
- Service korisnik;
- test SLA.

Ne koristiti stvarne poverljive production podatke bez potrebe.

---

# 58. Claude Code način rada

Claude Code treba da dobija zadatke po jasno definisanim fazama.

Ne davati prompt:

```text
Napravi ceo CRM.
```

Umesto toga:

```text
Implementiraj Phase 2 Company/Location/Contact model
prema 04-CRM-DATA-MODEL.md i permissions iz
03-ROLES-AND-PERMISSIONS.md.

Ne menjaj postojeće poslovne odluke.
Pre implementacije analiziraj postojeći kod i predloži plan.
```

---

# 59. Claude Code guardrails

Za svaki veći task tražiti:

1. analizu postojećeg koda;
2. listu fajlova koji će biti menjani;
3. migration plan;
4. očekivane API izmene;
5. test plan;
6. implementaciju;
7. rezultate testova;
8. kratak change log.

---

# 60. Claude Design način rada

Claude Design koristi se za:

- app shell;
- CRM ekran;
- Client 360;
- Ticketing queue;
- Ticket detail;
- dashboard;
- responsive behavior;
- komponentni sistem.

Ne koristiti ga za definisanje:

- SLA pravila;
- permissions;
- database relacije;
- email threading logiku;
- ticket status business rules.

---

# 61. Dokumentacija uz razvoj

Svaka nova poslovna odluka prvo se upisuje u odgovarajući `.md`.

Primer:

Promena SLA pravila:

```text
05-TICKETING-SPECIFICATION.md
```

Promena role:

```text
03-ROLES-AND-PERMISSIONS.md
```

Promena CRM relacije:

```text
04-CRM-DATA-MODEL.md
```

Tek potom menjati kod.

---

# 62. Database migrations

Sve promene baze moraju koristiti **Prisma** versioned migracije (`DEC-01`).

Ne menjati produkcionu bazu ručno kroz SQL GUI osim u dokumentovanom incident/recovery slučaju.

Migration mora biti:

- versioned;
- repeatable u deployment procesu;
- testirana na staging-u;
- backup-aware kod rizičnih promena.

Migracije se izvršavaju kao kontrolisan, odvojen deployment korak, ne iz svake application instance.

---

# 63. API versioning

Za internu aplikaciju nije potrebno odmah uvoditi kompleksno public API versioning.

Ipak:

- API ugovori moraju biti stabilni;
- breaking promene koordinisati sa frontend-om;
- request/response DTO modeli moraju biti eksplicitni.

---

# 64. Error model

API treba da vraća konzistentne greške.

Primer:

```json
{
  "code": "TICKET_NOT_FOUND",
  "message": "Ticket was not found",
  "requestId": "..."
}
```

Production korisniku ne prikazivati stack trace.

---

# 65. Feature flags

Za rizične funkcionalnosti korisno je podržati jednostavne feature flags.

Primer:

```text
email_ingestion_enabled
automatic_acknowledgement_enabled
sla_worker_enabled
auto_close_enabled
```

Ovo olakšava kontrolisan go-live.

---

# 66. Production monitoring

Minimalno pratiti:

- API availability;
- database health;
- Redis health;
- worker health;
- Graph ingestion last successful run/event;
- failed jobs;
- outgoing mail failures;
- disk/storage usage;
- backup status.

Monitoring stack je zaključan (`DEC-09`):

```text
Prometheus
Grafana
Alertmanager
Uptime Kuma
Pino structured logging
Docker log rotation

Pre M9 / Email-to-Ticket:
Loki + Promtail
```

---

# 67. Performance očekivanja MVP-a

Sistem treba da bude dovoljno brz za svakodnevni interni rad.

Cilj:

- standardne liste i detalji bez primetnog čekanja;
- pagination;
- indexes;
- ne učitavati sve Client 360 podatke odjednom;
- background obrada za spore operacije.

Ne optimizovati prerano za ogromne enterprise skale koje IT011 trenutno nema.

---

# 68. Redosled implementacije — sažetak

```text
PHASE 0
Project Bootstrap

PHASE 1
Authentication + Users + Roles + Permissions

PHASE 2
Company + Contacts + Locations

PHASE 3
Contracts + Service Catalog + Customer Services + Providers

PHASE 4
Technical Data + Assets

PHASE 5
Client 360

PHASE 6
Manual Ticketing Core

PHASE 7
SLA Engine

PHASE 8
Ticketing UI refinement

PHASE 9
Microsoft Graph Email-to-Ticket

PHASE 10
Provider Case

PHASE 11
Events + Contract Alerts

PHASE 12
Notifications

PHASE 13
Reports + Dashboard

PHASE 14
Global Search

PHASE 15
Security Hardening + UAT + Production
```

---

# 69. MVP Definition of Done

MVP je završen kada IT011 zaposleni mogu da:

1. prijave se poslovnim nalogom;
2. vide samo dozvoljene module;
3. pronađu klijenta;
4. vide njegove lokacije;
5. vide kontakte;
6. vide ugovore prema permission pravilima;
7. vide aktivne usluge;
8. vide tehničke podatke;
9. vide providera;
10. vide povezanu opremu;
11. ručno otvore tiket;
12. prime tiket sa `tickets@it011.com`;
13. jasno vide firmu pošiljaoca;
14. obrade Unknown Sender;
15. odaberu lokaciju/uslugu;
16. označe tiket kao Critical;
17. preuzmu/dodele tiket;
18. odgovore klijentu;
19. dodaju internu napomenu;
20. vide kompletan timeline;
21. prate First Response SLA;
22. prate Resolution SLA;
23. evidentiraju provider case;
24. resolve/close/reopen tiket;
25. pronađu tiket globalnom pretragom;
26. vide osnovne dashboard metrike;
27. koriste sistem bez rada iz Outlook inbox-a kao primarnog mesta obrade tiketa.

---

# 70. Funkcionalnosti posle MVP-a

Nakon stabilizacije:

- Teams integration;
- monitoring integrations;
- Major Incident napredni workflow;
- Work Orders;
- Field Service;
- Time Tracking proširenje;
- Knowledge Base;
- Saved Views;
- mentions;
- Client-specific automation rules;
- Provider API integracije;
- Vehicle Diary;
- Leave Management;
- HR;
- interna IT asset evidencija;
- napredni BI.

---

# 71. Prvi Claude Code zadatak

**Status: IZVRŠEN.** Rezultat: `12-TECHNICAL-IMPLEMENTATION-REVIEW.md`.

Prvi krug tehničkih odluka je odobren i zaključan (`DEC-01`, `DEC-02`, `DEC-03`, `DEC-04`, `DEC-09`, `DEC-10`, `DEC-15`, `OQ-21`, `OQ-26`). Pregled u `02-SYSTEM-ARCHITECTURE.md` §52.

Preostale odluke iz review-a ostaju otvorene i rešavaju se po milestone-ima.

Zadatak je glasio:

```text
Analiziraj kompletnu dokumentaciju u /docs.

Ne implementiraj ništa.

Napravi tehnički implementation review koji:
1. potvrđuje predloženi stack;
2. identifikuje kontradikcije ili nejasnoće između dokumenata;
3. predlaže finalnu strukturu repozitorijuma;
4. predlaže ORM i migration strategiju za PostgreSQL;
5. predlaže authentication pristup za Entra ID;
6. predlaže Microsoft Graph Email-to-Ticket arhitekturu;
7. navodi bezbednosne rizike;
8. daje fazni implementation plan;
9. navodi pitanja koja moraju biti rešena pre coding-a.

Ne menjaj poslovna pravila bez eksplicitnog odobrenja.
```

Tek nakon review-a zaključavamo tehničke detalje koje još nismo definisali.

---

# 72. Drugi Claude Code zadatak

Nakon odobrenog technical review-a:

```text
Implement Phase 0 — Project Bootstrap.

Ne implementiraj CRM ili Ticketing business funkcionalnosti.

Postavi:
- repo/workspace;
- Next.js;
- NestJS API (main.http.ts);
- NestJS Worker (main.worker.ts, isti codebase i image);
- PostgreSQL;
- Prisma migration infrastrukturu;
- Redis;
- object storage abstraction;
- Caddy reverse proxy (same-origin routing);
- Docker development environment;
- lint/test infrastructure;
- health checks;
- Pino structured logging;
- monitoring baseline;
- env template;
- README.

Poštuj zaključane odluke iz 02-SYSTEM-ARCHITECTURE.md §52.

Ne implementiraj poslovni Prisma model niti business tabele.

Na kraju pokreni testove i dokumentuj tačno šta je napravljeno.
```

---

# 73. Osnovna projektna odluka

Razvoj se neće raditi kao jedan veliki AI-generated projekat.

Radi se kontrolisano:

> dokumentacija → tehnički review → mali implementacioni milestone → test → potvrda → sledeći milestone.

Na ovaj način dokumentacija ostaje source-of-truth, a Claude Code i Claude Design postaju razvojni alati koji implementiraju već dogovoreni sistem, umesto da samostalno definišu kako IT011 treba da radi.
