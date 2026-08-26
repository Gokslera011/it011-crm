# IT011 CRM / Intranet Platforma
## 02 — System Architecture

**Status:** Draft v0.2  
**Projekat:** IT011 Internal Business Platform

---

# 1. Arhitektonski cilj

IT011 platforma razvija se kao centralna interna web aplikacija koja objedinjuje:

- CRM;
- klijente;
- kontakte;
- lokacije;
- ugovore;
- Customer Services;
- tehničke podatke;
- provajdere;
- assets;
- Ticketing;
- NOC;
- Servis;
- događaje;
- notifikacije;
- izveštavanje;
- buduće Intranet module.

Platforma mora biti modularna, bezbedna, održiva i dovoljno fleksibilna za kasnije proširenje.

---

# 2. Arhitektonski pristup

Početni pristup:

**Modularni monolit**

Ne koristiti mikroservise u početnoj fazi.

Razlozi:

- jednostavniji razvoj;
- jednostavniji deployment;
- manje infrastrukturne kompleksnosti;
- lakši backup i restore;
- jednostavniji troubleshooting;
- veliki broj međusobno povezanih poslovnih podataka.

Svaki modul ipak mora biti jasno programski odvojen.

---

# 3. Predloženi tehnološki stack

## Frontend

- Next.js
- React
- TypeScript

## Backend

- NestJS
- TypeScript
- REST API

## Database

- PostgreSQL
- Prisma (ORM + versioned migracije) — zaključano, `DEC-01`

## Background processing

- Redis
- BullMQ

Koristiće se za:

- email processing;
- SLA obradu;
- notifications;
- scheduled jobs;
- contract expiry alerts;
- background imports;
- integracije.

## Object/File storage

S3-compatible object storage.

Predložena self-hosted opcija:

- MinIO.

## Reverse Proxy

- Caddy — zaključano, `DEC-10`

## Logging / Monitoring

- Pino (structured JSON logging)
- Prometheus
- Grafana
- Alertmanager
- Uptime Kuma

zaključano, `DEC-09`.

---

# 4. Osnovna struktura sistema

Aplikacija koristi **same-origin** model (`DEC-03`).

Browser komunicira isključivo sa jednim origin-om; ne postoji zaseban `api.it011.com` origin.

```text
Browser
   │
   ▼
Caddy (Reverse Proxy, TLS)
   │
   ├── portal.it011.com/*        →  Next.js Web App
   └── portal.it011.com/api/*    →  NestJS API
                                       │
                                       ├── PostgreSQL
                                       ├── Redis / BullMQ
                                       ├── Object Storage
                                       ├── Microsoft Graph
                                       └── Notification Services
```

Next.js server-side kod može pozivati NestJS API i direktno kroz internu mrežu.

## Runtime servisi

```text
web       Next.js
api       NestJS — HTTP entrypoint      (main.http.ts)
worker    NestJS — background entrypoint (main.worker.ts)
```

`api` i `worker` su **odvojeni runtime/container servisi**, ali dele isti codebase (`apps/api`) i isti Docker image (`DEC-02`).

Ne pravi se zaseban `apps/worker` codebase.

Background worker procesi nisu deo web request lifecycle-a.

---

# 5. Backend moduli

```text
modules/
│
├── auth
├── users
├── teams
├── roles
├── permissions
│
├── companies
├── contacts
├── locations
├── contracts
├── service-catalog
├── customer-services
├── providers
├── assets
│
├── tickets
├── ticket-messages
├── ticket-assignments
├── email-processing
├── sla
│
├── events
├── notifications
├── documents
├── audit
├── reports
└── settings
```

Budući moduli:

```text
vehicle-diary
leave-management
hr
knowledge-base
internal-assets
```

---

# 6. Autentikacija

Primarni preporučeni metod:

**Microsoft Entra ID SSO**

Zaposleni koriste postojeći poslovni Microsoft nalog.

Prednosti:

- nema zasebnih CRM lozinki;
- MFA ostaje centralizovan;
- pristup se može ukinuti deaktivacijom naloga;
- koristi se postojeći identitet zaposlenog.

Aplikacija vodi sopstveni profil radi:

- role;
- sektora;
- tima;
- permissions;
- queue članstva;
- UI preferenci.

## Session model

Zaključano, `DEC-04`:

- session identifikator je **opaque server-side session ID**;
- prenosi se kroz **HttpOnly cookie**;
- **PostgreSQL je source-of-truth** za sessions;
- Redis se može koristiti isključivo kao cache, nikada kao source-of-truth;
- session mora moći da se **odmah** revoke-uje pri offboarding-u ili deaktivaciji korisnika.

Aplikacija ne koristi self-contained token kao jedini nosilac autorizacije, jer se takav token ne može trenutno opozvati.

Lokalni profil ne čuva Microsoft password.

---

# 7. Authorization

Koristi se kombinacija:

**RBAC + granular permissions**

Canonical permission namespace definisan je u `03-ROLES-AND-PERMISSIONS.md` §14 (`DEC-15`).

Primer:

```text
Role: NOC Operator

crm.company.view
crm.contact.view
crm.location.view
crm.contract.view
crm.service.view

ticket.view
ticket.create
ticket.take
ticket.update
ticket.internal_note
ticket.reply_customer

crm.contract.finance.view          = false
crm.service.finance.customer.view  = false
crm.service.finance.provider.view  = false
hr.view                            = false
```

`crm.contract.view` daje uvid u ugovor bez finansijskih polja. Finansijska polja zahtevaju zasebnu dozvolu.

Pravo da korisnik vidi klijenta ne znači automatski i pravo da vidi finansijske podatke.

## Podela finansijskih dozvola

Zaključano, `DEC-13`:

```text
crm.service.finance.customer.view     Customer MRC / OTC
crm.service.finance.provider.view     Provider MRC / OTC
```

Marža nema sopstvenu dozvolu — prikazuje se samo kada korisnik ima **obe** strane
izračuna (`03-ROLES-AND-PERMISSIONS.md` §15).

## Scope

Permission se uvek kombinuje sa scope-om:

```text
SELF
TEAM
DEPARTMENT
OWNED_COMPANIES
ALL
```

`OWNED_COMPANIES` znači `companies.account_manager_user_id = current_user.id`
(`GAP-06`, `03-ROLES-AND-PERMISSIONS.md` §26).

Scope se primenjuje kao `WHERE` uslov u upitu, nikada kao filtriranje u memoriji
nakon učitavanja.

## Dokumenti i export

- Dokument nasleđuje permission i scope **parent entiteta**; poznavanje UUID-a nije
  uslov pristupa (`GAP-08`).
- Export koristi **isti** read permission, scope i serialization sloj kao API — ne
  postoji zaseban `*.export` namespace (`GAP-07`).

## Samododela privilegija

Korisnik ne može menjati sopstvene role ni permissions. Izmene Finance/HR privilegija
se auditiraju i generišu security alert (`DEC-17`).

---

# 8. Glavni poslovni model

```text
COMPANY
│
├── CONTACTS
├── LOCATIONS
├── CONTRACTS
├── DOCUMENTS
│
└── CUSTOMER SERVICES
      │
      ├── SERVICE CATALOG TYPE
      ├── LOCATIONS
      ├── PROVIDER
      ├── SLA
      ├── TECHNICAL DATA
      └── ASSETS
             │
             └── TICKETS
```

---

# 9. Company model

Company može predstavljati:

- Client;
- Prospect;
- Provider;
- Supplier;
- Partner.

Jedna kompanija može imati više poslovnih uloga.

---

# 10. Location model

Jedan klijent može imati neograničen broj lokacija.

Location sadrži najmanje:

- company_id;
- name;
- address;
- city;
- country;
- timezone po potrebi;
- working hours opciono;
- technical notes;
- active status.

Lokacija može biti povezana sa:

- contacts;
- customer services;
- assets;
- tickets;
- documents.

---

# 11. Contact model

Kontakt pripada kompaniji.

Relacija kontakt-lokacija je many-to-many.

Kontakt može biti povezan sa:

- jednom lokacijom;
- više lokacija;
- svim lokacijama.

Kontakt može imati više funkcija.

Status:

- Active;
- Inactive.

Istorijski kontakti se ne brišu.

---

# 12. Contract model

Ugovor pripada klijentu.

Ugovor može obuhvatiti jednu, više ili sve lokacije.

Customer Service predstavlja konkretan scope usluge.

Potrebno je podržati:

- osnovni ugovor;
- aneks;
- prethodnu verziju;
- datum važenja;
- automatsko produženje;
- otkazni rok;
- dokumente;
- komercijalne stavke.

---

# 13. Service Catalog

Service Catalog predstavlja tip usluge.

Primeri:

- Internet DIA;
- L2;
- L3;
- MPLS;
- VPN;
- Managed IT Support;
- Microsoft 365;
- Hosting;
- Housing;
- VoIP;
- Backup;
- Security.

---

# 14. Customer Service

Customer Service predstavlja konkretnu aktivnu ili istorijsku uslugu kod klijenta.

Sadrži najmanje:

- company_id;
- service_catalog_id;
- contract_id;
- status;
- activation_date;
- deactivation_date;
- MRC customer;
- MRC provider;
- OTC;
- currency;
- SLA policy;
- responsible team.

Lokacijski scope:

- Single Location;
- Selected Locations;
- All Locations.

---

# 15. Dynamic Service Data

Različiti tipovi usluga zahtevaju različita tehnička polja.

Predlog:

- osnovna relaciona polja u standardnim kolonama;
- service-specific tehnički podaci kroz definisane schema/template strukture;
- JSONB se može koristiti za fleksibilne tehničke atribute, ali kritični searchable podaci treba da imaju jasno definisanu strukturu ili indeksiranje.

Primer ISP atributa:

- bandwidth_down;
- bandwidth_up;
- circuit_id;
- connection_type;
- public_ip;
- subnet;
- gateway;
- vlan_id;
- demarcation_point.

Primer M365 atributa:

- tenant_id;
- tenant_name;
- primary_domain;
- license_summary;
- renewal_date.

---

# 16. Provider model

Provider je Company sa Provider rolom.

Provider-specific podaci mogu sadržati:

- support account number;
- NOC email;
- NOC phone;
- emergency contact;
- support portal;
- method of fault reporting;
- support hours.

Customer Service može imati jednog ili više providera kada je potrebno.

---

# 17. Asset model

Asset je poseban entitet.

Osnovna polja:

- manufacturer;
- model;
- serial_number;
- asset_tag;
- IP;
- MAC;
- location_id;
- ownership;
- status;
- installed_at;
- warranty_until.

Relacije:

- company;
- location;
- customer services;
- tickets.

Ownership:

- IT011;
- Client;
- Provider;
- Other.

---

# 18. Secrets model

CRM nije password manager.

Ne čuvati kao obična polja:

- passwords;
- private keys;
- API secrets;
- recovery codes;
- VPN secrets.

Čuvati samo referencu prema eksternom vault sistemu.

---

# 19. Ticket model

Ticket je centralni operativni entitet.

Treba da sadrži najmanje:

- ticket_id;
- source;
- company_id;
- contact_id;
- primary_location_id;
- primary_service_id;
- type;
- category;
- subcategory;
- priority;
- impact;
- urgency;
- queue_id;
- assigned_user_id;
- status;
- subject;
- description;
- created_at;
- updated_at;
- resolved_at;
- closed_at.

Pomoćne many-to-many relacije:

- affected_locations;
- affected_services;
- related_assets;
- watchers.

---

# 20. Ticket Sources

Podržani izvori:

- Manual;
- Email;
- Monitoring;
- API;
- Scheduled/Internal.

MVP:

- Manual;
- Email.

---

# 21. Email Integration

Mailbox:

`tickets@it011.com`

Preporučena integracija:

**Microsoft Graph API**

Sistem obrađuje:

- sender;
- recipients;
- subject;
- HTML/text body;
- attachments;
- Message-ID;
- In-Reply-To;
- References;
- Importance;
- received timestamp.

Originalni email metadata mora ostati povezan sa tiketom.

## Ingestion model

Primarni model preuzimanja poruka je **Graph Delta Polling** (`OQ-21`).

Public webhook / Graph change notification se **ne koristi** kao primarna zavisnost, jer produkcioni portal nije javno dostupan sa Interneta (`08-SECURITY-AND-OPERATIONS.md` §4, `09-DEPLOYMENT-AND-ENVIRONMENTS.md` §7).

Delta polling je odlazna (outbound) konekcija ka Microsoft Graph-u i ne zahteva javno dostupan inbound endpoint.

---

# 22. Email Processing Pipeline

```text
Email received
      ↓
Message ingestion
      ↓
Duplicate detection
      ↓
Existing ticket detection
      ↓
Contact matching
      ↓
Company matching
      ↓
Location suggestion
      ↓
Service suggestion
      ↓
Priority suggestion
      ↓
Queue routing
      ↓
Ticket create/update
      ↓
Acknowledgement
      ↓
Internal notification
```

Processing mora biti idempotentan da ista poruka ne napravi dupli tiket.

---

# 23. Email threading

Ne oslanjati se samo na Subject.

Koristi se:

1. Message-ID;
2. In-Reply-To;
3. References;
4. Ticket ID iz Subject-a.

Ticket ID format mora biti jedinstven.

Primer:

`IT011-2026-001247`

---

# 24. Unknown Senders

Ako kontakt nije pronađen:

```text
Company: Unknown
Contact: Unknown
Triage Required: Yes
```

Operater može:

- povezati sa postojećom firmom;
- povezati sa postojećim kontaktom;
- kreirati kontakt;
- označiti spam.

---

# 25. Service suggestion

Sistem može predložiti Customer Service.

Ne sme definitivno povezati uslugu kada nema dovoljno sigurnosti.

Operater potvrđuje:

```text
Company
↓
Location
↓
Primary Service
↓
Affected Services
```

---

# 26. Queue architecture

Tiket pripada Queue-u.

Primeri:

- NOC;
- Service Desk;
- Infrastructure.

Tiket može postojati kao:

```text
Queue: NOC
Assigned User: NULL
```

Operater može koristiti:

- Take Ticket;
- Release Ticket.

Lead/Dispatcher/Admin:

- Assign;
- Reassign;
- Move Queue;
- Add Watcher.

Sve akcije se audit-uju.

---

# 27. Ticket priority

Prioritet:

- Low;
- Normal;
- High;
- Critical.

Priority suggestion se može izvesti iz:

**Impact × Urgency**

Dodatni signali:

- email Importance;
- keywords;
- customer;
- service;
- SLA;
- monitoring signal u budućnosti.

Ovlašćeni korisnik može promeniti rezultat.

---

# 28. Critical tickets

Critical tiket dobija:

- red visual state;
- Critical badge;
- priority sorting;
- SLA warning;
- internal notification;
- escalation ako ostane unassigned.

---

# 29. Ticket status

Osnovni statusi:

- New;
- Triage;
- Assigned;
- In Progress;
- Waiting Customer;
- Waiting Provider;
- Resolved;
- Closed;
- Cancelled;
- Reopened.

Status transition rules biće detaljno definisana u Ticketing specifikaciji.

---

# 30. Ticket messages

Poruke na tiketu moraju imati tip:

- Customer Incoming;
- Customer Outgoing;
- Internal Note;
- System Event.

Interna napomena nikada ne ide kroz customer email channel.

---

# 31. SLA architecture

Najmanje dva targeta:

## First Response SLA

Od kreiranja tiketa do prvog stvarnog odgovora zaposlenog klijentu.

Automatski acknowledgement se ne računa.

## Resolution SLA

Od kreiranja tiketa do rešavanja, uz definisana pause pravila.

---

# 32. SLA hierarchy

```text
Global Default
      ↓
Customer
      ↓
Contract
      ↓
Customer Service
      ↓
Priority
```

Specifičnije pravilo ima prednost.

---

# 33. SLA Calendar

Podržati:

- 24/7;
- Business Hours;
- Custom Calendar.

Custom Calendar:

- weekdays;
- working hours;
- holidays;
- special non-working dates;
- timezone.

## Timezone

Default aplikacione timezone je **`Europe/Belgrade`** (`OQ-26`).

SLA policy / calendar može imati sopstvenu eksplicitnu timezone vrednost, koja tada ima prednost.

Browser timezone korisnika **nije** autoritet za SLA računanje.

---

# 34. SLA Pause

Početna pravila:

```text
Waiting Customer
→ Pause Resolution SLA

Waiting Provider
→ Configurable

Resolved
→ Stop Resolution SLA
```

Reopen nastavlja postojeći Resolution SLA osim ako je eksplicitno označen kao novi incident.

---

# 35. SLA Warning

Početni pragovi:

```text
50% → Informational
75% → Warning
90% → Critical Warning
100% → Breached
```

Pragovi kasnije mogu biti configurable.

---

# 36. OLA

Arhitektura treba da podrži budući OLA.

Primer:

```text
Customer Resolution SLA: 4h
Internal NOC OLA: 30m
Provider OLA: 60m
```

OLA nije obavezan deo MVP-a.

---

# 37. Provider Ticket relation

Ticket može imati jednu ili više Provider Case relacija.

Primer polja:

- provider_id;
- provider_ticket_id;
- opened_at;
- last_update_at;
- status;
- notes.

---

# 38. Notifications

Centralni Notification Service.

Kanali:

- In-App;
- Email;
- Teams kasnije.

Triggeri:

- new ticket;
- ticket assigned;
- Critical ticket;
- customer reply;
- SLA warning;
- SLA breach;
- contract expiry;
- internal mention.

---

# 39. Events

Događaji ostaju odvojeni od Ticket entiteta.

Mogu biti povezani sa:

- company;
- contract;
- customer service;
- location;
- user;
- ticket.

---

# 40. Audit

Audit Service beleži značajne promene.

Primer:

```text
Entity: Ticket IT011-2026-001247
Actor: user@it011.com
Action: Priority Changed
Old: Normal
New: Critical
Timestamp: ...
```

Audit i application logs nisu ista stvar.

---

# 41. Database

Primarna baza:

**PostgreSQL**

Koristiti:

- UUID ili jasno definisane interne PK vrednosti;
- foreign keys;
- indexes;
- unique constraints;
- transactions;
- timestamps;
- soft-delete samo gde je poslovno opravdano.

Ticket ID je business identifier i ne treba da bude primarni database ključ.

## ORM i migracije

ORM je **Prisma** (`DEC-01`).

Sve schema promene idu kroz Prisma versioned migracije.

Migracije se izvršavaju kao kontrolisan, odvojen korak deployment-a, ne iz svake application instance (`08-SECURITY-AND-OPERATIONS.md` §71).

---

# 42. Dokumenti i attachmenti

Binary sadržaj se čuva u object storage-u.

Database čuva:

- filename;
- original_filename;
- mime_type;
- size;
- checksum;
- storage_key;
- uploader;
- related entity;
- timestamp.

Predvideti antivirus/malware scanning pipeline.

---

# 43. Global Search

Pretraga:

- Company;
- Contact;
- Location;
- Contract;
- Customer Service;
- Ticket;
- Asset;
- Circuit ID;
- IP address.

U početnoj fazi može se koristiti PostgreSQL full-text/search mogućnost.

Poseban search engine se uvodi samo ako postoji realna potreba.

---

# 44. API

Frontend ne pristupa direktno bazi.

Sva poslovna logika ide kroz backend API.

API je odgovoran za:

- authentication;
- authorization;
- validation;
- business rules;
- audit;
- consistency.

---

# 45. Environments

Minimalno:

```text
Development
Staging
Production
```

Production baza se ne koristi za razvoj i testiranje.

---

# 46. Deployment

Početni preporučeni deployment:

```text
Linux VM
│
└── Docker
    ├── Caddy (Reverse Proxy)
    ├── Web        (Next.js)
    ├── API        (NestJS — main.http.ts)
    ├── Worker     (NestJS — main.worker.ts, isti image kao API)
    ├── PostgreSQL
    ├── Redis
    └── Object Storage
```

Production portal nije javno dostupan sa Interneta; dostupan je iz IT011 interne mreže i preko VPN-a (`OQ-21`, detaljno u `09-DEPLOYMENT-AND-ENVIRONMENTS.md` §7).

---

# 47. Backup

Obavezno:

- dnevni database backup;
- backup object storage-a;
- retention policy;
- off-host kopija;
- periodični restore test.

---

# 48. Logging i Monitoring

Centralno beležiti:

- application errors;
- auth events;
- email ingestion errors;
- background job failures;
- integration errors;
- security relevant events.

## Logging format

**Pino** — structured JSON logging (`DEC-09`).

Application log nije audit log (`08-SECURITY-AND-OPERATIONS.md` §44).

## Monitoring stack

Zaključano, `DEC-09`:

```text
M0 (od Phase 0)
- Pino structured logging
- Prometheus
- Grafana
- Alertmanager
- Uptime Kuma
- Docker log rotation

Pre M9 / Email-to-Ticket
- Loki + Promtail (centralizovani logovi)
```

---

# 49. Security

Obavezno predvideti:

- HTTPS only;
- Entra ID SSO;
- MFA kroz identity provider;
- RBAC;
- granular permissions;
- secure HTTP headers;
- rate limiting;
- input validation;
- output encoding;
- attachment validation;
- malware scanning;
- secrets management;
- secure backups.

---

# 50. Development principle

Ova dokumentacija predstavlja source-of-truth za razvoj.

Claude Code ne treba samostalno da izmišlja:

- database relationships;
- permissions;
- SLA workflow;
- ticket statuses;
- business logic.

Claude Design treba da koristi zasebne UI/UX specifikacije izvedene iz odobrenih poslovnih pravila.

---

# 51. Cilj arhitekture

Sistem počinje kao:

**CRM + Ticketing + NOC + Servis**

i mora omogućiti kasnije proširenje na:

- Vehicle Diary;
- Leave Management;
- HR;
- Knowledge Base;
- Internal Assets;
- Documentation;
- dodatne sektore.

Zajednički Core koristi se kroz celu platformu:

- identity;
- users;
- teams;
- permissions;
- notifications;
- audit;
- documents;
- search.

---

# 52. Zaključane tehničke odluke — Phase 0

Sledeće tehničke odluke su eksplicitno odobrene i **ne menjaju se bez novog odobrenja**.

Izvor predloga: `12-TECHNICAL-IMPLEMENTATION-REVIEW.md`.

| ID | Odluka | Zaključano |
|---|---|---|
| `DEC-01` | ORM: **Prisma** + PostgreSQL | §3, §41 |
| `DEC-02` | Jedan NestJS codebase `apps/api`; `main.http.ts` i `main.worker.ts`; API i Worker su odvojeni runtime/container servisi, isti codebase i isti Docker image; nema zasebnog `apps/worker` codebase-a | §4 |
| `DEC-03` | Same-origin topologija: `portal.it011.com/*` → Next.js, `portal.it011.com/api/*` → NestJS; nema zasebnog `api.it011.com` origin-a | §4 |
| `DEC-04` | Session: opaque server-side session ID, HttpOnly cookie, PostgreSQL kao source-of-truth, Redis samo kao cache, trenutni revoke | §6 |
| `DEC-09` | Monitoring: Pino, Prometheus, Grafana, Alertmanager, Uptime Kuma, Docker log rotation; Loki + Promtail pre M9 | §48 |
| `DEC-10` | Reverse proxy: **Caddy** | §3, §46 |
| `DEC-15` | Canonical permission namespace | `03-ROLES-AND-PERMISSIONS.md` §14 |
| `OQ-21` | Production portal nije javno dostupan; interna mreža + VPN; Graph ingestion koristi Delta Polling | §21, §46 |
| `OQ-26` | Default timezone `Europe/Belgrade` | §33 |

Odluke koje **nisu** zaključane ovim krugom ostaju otvorene u `12-TECHNICAL-IMPLEMENTATION-REVIEW.md` §15.

---

# 53. Zaključane odluke — M1 (Auth + RBAC)

Sledeće odluke su eksplicitno odobrene i **ne menjaju se bez novog odobrenja**.

| ID | Odluka | Zaključano |
|---|---|---|
| `DEC-13` | Finansijske dozvole podeljene na `crm.service.finance.customer.*` i `crm.service.finance.provider.*`; marža vidljiva samo uz obe | `03` §15, §27 |
| `DEC-17` | Korisnik ne može menjati sopstvene role/permissions; SysAdmin ne može sam sebi dodeliti Finance/HR; izmene se auditiraju i alertuju | `03` §4, §28a |
| `GAP-06` / `OQ-28` | `companies.account_manager_user_id` (nullable FK → `users`) + permission scope `OWNED_COMPANIES`; jedan primarni Account Manager po firmi | `03` §26, `04` §4 |
| `GAP-07` / `DEC-20` | Nema `*.export` namespace-a; export koristi isti read permission, scope i serialization sloj kao API | `03` §15a |
| `GAP-08` | Nema globalnog `document.*`; dokument nasleđuje autorizaciju parent entiteta; UUID nije uslov pristupa | `03` §15b, `04` §32 |

Pun break-glass workflow **nije** deo MVP-a (`03` §33).

Preostale otvorene stavke ostaju u `12-TECHNICAL-IMPLEMENTATION-REVIEW.md` §15.
