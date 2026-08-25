# IT011 CRM / Intranet Platforma
## 12 — Technical Implementation Review

**Status:** Draft v0.1 — PREDLOG, NIJE ODLUKA
**Projekat:** IT011 Internal Business Platform
**Autor:** Claude Code (technical review pass)
**Datum:** 2026-08-25
**Ulaz:** `docs/00` – `docs/11`
**Stanje repozitorijuma u trenutku review-a:** samo `docs/` + `.gitignore`, bez koda

---

# 0. Namena i granice ovog dokumenta

Ovaj dokument je rezultat prvog Claude Code zadatka definisanog u `11-CLAUDE-HANDOFF-GUIDE.md` §3 i `06-MVP-IMPLEMENTATION-PLAN.md` §71.

## Šta ovaj dokument JESTE

- tehnički review dokumentacije 01–11;
- lista kontradikcija i nedorečenosti;
- lista otvorenih pitanja koja nemaju odgovor u dokumentaciji;
- predlozi tehničkih rešenja sa obrazloženjem;
- predlog mapiranja faza u milestone-e;
- lista odluka koje traže eksplicitno odobrenje pre coding-a.

## Šta ovaj dokument NIJE

- nije izmena poslovnih pravila;
- nije izmena dokumenata 00–11;
- nije implementacija;
- nije zaključana tehnička odluka.

Sve u sekcijama 5–13 su **predlozi**. Ništa se ne implementira dok se ne odobri.

## Konvencije

```text
OQ-xx    Open Question — nema odgovora u dokumentaciji, ne nagađam
CD-xx    Contradiction / Inconsistency — dokumenti se međusobno ne slažu
GAP-xx   Gap — poslovno pravilo postoji, tehnički model nedostaje
SR-xx    Security Risk
DEC-xx   Decision required — traži eksplicitno odobrenje
```

## Pokrivenost zadatka iz `11-CLAUDE-HANDOFF-GUIDE.md` §3

| # | Zahtev iz handoff guide-a | Sekcija |
|---|---|---|
| 1 | Rezime razumevanja sistema | §1 |
| 2 | Kontradikcije između dokumenata | §3 |
| 3 | Otvorena tehnička pitanja | §4 |
| 4 | Repo / monorepo struktura | §5 |
| 5 | ORM + migration strategija | §6 |
| 6 | Entra ID / OIDC | §7 |
| 7 | Microsoft Graph Email-to-Ticket | §8 |
| 8 | BullMQ / outbox / retry | §9 |
| 9 | File storage + malware scanning | §10 |
| 10 | Minimalni monitoring / logging | §11 |
| 11 | Deployment topologija | §12 |
| 12 | Security rizici | §13 |
| 13 | Faze → development milestone-i | §14 |
| 14 | Odluke koje zahtevaju odobrenje | §15 |
| — | Potvrda stack-a (`06` §71.1) | §2 |

---

# 1. Rezime razumevanja sistema

Ovo je provera iz `11-CLAUDE-HANDOFF-GUIDE.md` §13 — odgovori bez nagađanja, sa referencama.

## 1.1 Ko koristi sistem

Isključivo zaposleni IT011. Klijenti nemaju naloge, nemaju portal, ne vide status tiketa i komuniciraju emailom (`01` §4, `05` §2).

Role: System Administrator, Management, Sales, NOC Operator, NOC Team Lead, Service Operator, Service Team Lead, HR/Administration, Finance/Accounting, Read Only/Auditor (`03` §3).

Pristup se određuje kombinacijom `USER → DEPARTMENT → TEAM/QUEUE → ROLE → PERMISSIONS` uz scope `SELF | TEAM | DEPARTMENT | ALL` (`03` §2, §26).

## 1.2 Kako radi CRM

Centralni lanac (`04` §58):

```text
COMPANY → CONTRACT → CUSTOMER SERVICE → LOCATION + PROVIDER + TECHNICAL DATA + ASSETS → TICKETING
```

`Customer Service` je ključna veza između komercijalnog i tehničkog dela sistema. Company je jedan entitet sa više poslovnih uloga (CLIENT, PROSPECT, PROVIDER, SUPPLIER, PARTNER) — provajder nije zasebna vrsta firme, već `Company + PROVIDER role + provider_profiles` (`04` §5, §19).

## 1.3 Kako su firme / lokacije / usluge povezane

```text
Company 1 → N Location
Company 1 → N Contact
Contact N ↔ N Location          (+ contacts.location_scope = ALL | SELECTED)
Company 1 → N Contract
Contract 1 → N CustomerService
CustomerService N ↔ N Location  (scope = SINGLE | SELECTED | ALL)
CustomerService N ↔ N Provider  (customer_service_providers)
CustomerService N ↔ N Contact
Asset N ↔ N CustomerService
```

Ugovor može pokrivati jednu, više ili sve lokacije, ali **stvarna operativna veza sa lokacijom se određuje kroz Customer Service** (`04` §11, §52).

## 1.4 Kako radi Ticketing

Tiket nastaje `MANUAL` ili `EMAIL` u MVP-u (`05` §3). Poslovni ID `IT011-YYYY-NNNNNN`, interni PK je UUID (`05` §4).

Hibridni model: tiket pripada Queue-u i može biti bez assignee-a; operater radi `Take Ticket`, Team Lead/Dispatcher radi `Assign`/`Reassign`/`Move Queue`/`Release` (`05` §19).

Statusi: `NEW, TRIAGE, ASSIGNED, IN_PROGRESS, WAITING_CUSTOMER, WAITING_PROVIDER, RESOLVED, CLOSED, CANCELLED, REOPENED` (`05` §28).

Priority se predlaže iz `Impact × Urgency` matrice, operater može override uz audit (`05` §24).

Poruke imaju tip `CUSTOMER_INCOMING | CUSTOMER_OUTGOING | INTERNAL_NOTE | SYSTEM_EVENT`. **Internal Note i Customer Reply su različite backend akcije, ne samo različita UI dugmad** (`03` §20, `05` §34).

## 1.5 Kako radi Email-to-Ticket

Mailbox `tickets@it011.com`, Microsoft Graph API, idempotentan pipeline (`05` §8):

```text
ingest → duplicate check → existing-ticket detection → contact match → company match
→ location suggestion → service suggestion → priority suggestion → queue routing
→ create/update → acknowledgement (samo za nov tiket) → interna notifikacija
```

Threading: `In-Reply-To` → `References` → poznat `Internet-Message-ID` → Ticket ID u Subject-u. Ne oslanjati se samo na Subject (`05` §10).

Company matching samo preko `contacts.email_normalized`, `contacts.secondary_email_normalized` i `company_domains` sa `is_ticket_matching_enabled = true`. Javni domeni (`gmail.com`, `outlook.com`, …) nikada ne određuju firmu (`05` §12, `08` §31).

Neprepoznat pošiljalac → tiket se **ipak kreira**, označava se `NEPREPOZNAT POŠILJALAC` + `Triage Required` (`05` §13).

Acknowledgement **nije** First Response (`01` §19, `05` §36, §40).

## 1.6 Kako radi SLA

Dva obavezna targeta: `FIRST_RESPONSE` i `RESOLUTION` (`05` §39).

Hijerarhija policy-ja (specifičnije pobeđuje):

```text
Global Default → Customer → Contract → Customer Service → Priority
```

Kalendari: `24X7`, `BUSINESS_HOURS`, `CUSTOM` (weekdays, working periods, praznici, posebni neradni dani, timezone) (`05` §44).

Pause: `WAITING_CUSTOMER` pauzira Resolution; `WAITING_PROVIDER` je configurable; `RESOLVED` zaustavlja Resolution. First Response se ne pauzira običnom promenom statusa (`05` §45).

Pragovi: 50% info, 75% warning, 90% critical warning, 100% breached (`05` §47).

## 1.7 Ko vidi finansije

Finansijski podaci = Customer MRC, Customer OTC, Provider MRC, Provider OTC, marža (`03` §15, `08` §10).

- **Vide:** Management, Sales, Finance (`03` §27).
- **Ne vide po default-u:** NOC, Service, System Administrator, HR (`03` §4, §34).

Enforcement je **backend-side**: API ne sme uopšte vratiti polje. Skrivanje CSS-om ili u frontend-u nije kontrola. Isto važi i za Excel export (`03` §15, §28, `08` §10, §101).

## 1.8 Kako se aplikacija deploy-uje

Linux VM + Docker: reverse proxy, web, api, worker, PostgreSQL, Redis, object storage (`02` §46, `09` §5). Tri okruženja sa potpuno odvojenim secrets i bazama (`09` §2–4, `08` §74). Production deploy zahteva eksplicitno ljudsko odobrenje — AI agent ne deploy-uje samostalno (`09` §23). Go-live u talasima: CRM → Manual Ticketing → Email-to-Ticket → SLA/provider tuning (`09` §34).

## 1.9 Kako se testira

Unit / Integration / API / E2E / Security / UAT / Operational / Restore testovi (`10` §2). Obavezni regression testovi: finance segregation, internal note ≠ customer reply, duplicate Graph event, threading, SLA matrica, attachment security, restore (`10` §6, §19, §23, §24, §29, §36, §44).

## 1.10 Šta ne smem samostalno da menjam

Zaključane poslovne odluke iz `11` §2 — 17 stavki, uključujući: sistem je interni, nema klijentskog portala, Internal Note nikada ne ide klijentu, acknowledgement nije First Response, NOC/Servis ne vide finansije po default-u, First Response i Resolution SLA su odvojeni, credentials nisu obična CRM polja.

Takođe ne menjam: ticket statuse, SLA logiku, permissions, DB relacije, email threading, priority model (`06` §60, `07` §76).

---

# 2. Potvrda predloženog stack-a

## 2.1 Ocena po slojevima

| Sloj | Dokumentovan izbor | Ocena | Napomena |
|---|---|---|---|
| Frontend | Next.js + React + TypeScript | **Potvrđujem** | App Router; server-side rendering za data-dense liste |
| Backend | NestJS + TypeScript + REST | **Potvrđujem** | DI/guards/interceptors se dobro mapiraju na RBAC + scope model |
| Baza | PostgreSQL | **Potvrđujem** | JSONB, FTS, partial index, `NUMERIC`, `TIMESTAMPTZ` — sve što model traži |
| Queue | Redis + BullMQ | **Potvrđujem uz uslov** | Redis nije durable → obavezan transakcioni outbox u Postgresu (§9) |
| Storage | S3-compatible / MinIO | **Potvrđujem** | Isti SDK za MinIO i eventualni cloud S3 |
| Auth | Microsoft Entra ID (OIDC) | **Potvrđujem** | Detalji u §7 |
| Email | Microsoft Graph API | **Potvrđujem uz rizik** | Vidi §8.6 — ograničenje Graph-a oko threading headera |
| Deployment | Linux VM + Docker + reverse proxy | **Potvrđujem** | Detalji u §12 |

## 2.2 Arhitektonski pristup

Modularni monolit (`02` §2) je **ispravan izbor** za ovaj obim. Konkretno obrazloženje za ovaj projekat:

- Client 360 i Ticket Detail zahtevaju veliki broj JOIN-ova preko granica modula; mikroservisi bi ovo pretvorili u distribuirane pozive bez koristi;
- transakcione granice (`08` §83: ticket + initial message + email linkage u jednoj transakciji) su trivijalne u monolitu, a skupe preko servisa;
- backup/restore je jedan DB dump umesto koordinacije N baza;
- IT011 nema operativni tim za distribuiranu infrastrukturu (`08` §64, §109).

## 2.3 Šta NE uvodimo (potvrda `11` §10)

Ne uvodimo: mikroservise, Kubernetes, Kafka, Elasticsearch/OpenSearch, GraphQL, event sourcing, custom workflow engine, AI auto-resolution, klijentski portal.

Dodajem na istu listu, sa istim obrazloženjem:

- **tRPC** — `02` §3 i §44 zaključavaju REST;
- **Redux / MobX** — TanStack Query + URL state (`07` §62) pokrivaju potrebu;
- **Kubernetes / Docker Swarm** — jedan VM (`09` §5);
- **zaseban search engine** — PostgreSQL FTS je dovoljan (`02` §43, `06` §43);
- **CQRS / event sourcing** — audit log (`02` §40) pokriva poslovnu potrebu;
- **ORM-agnostic repository apstrakcija preko ORM-a** — dupli sloj bez koristi u monolitu.

---

# 3. Kontradikcije i nedoslednosti između dokumenata

Sve navedeno je **nalaz**, ne izmena. Ništa nisam ispravio u dokumentima 00–11.

## 3.1 Kritične — blokiraju implementaciju

### CD-01 — Ticket kategorija `HOSTING` postoji u jednom, ne postoji u drugom dokumentu

- `01-PROJECT-SCOPE.md` §22: `Network, ISP, Microsoft 365, Servers, Workstations, Printers, Telephony, Security, Backup, Other` — **10 kategorija, bez HOSTING**.
- `05-TICKETING-SPECIFICATION.md` §17: isto + `HOSTING` — **11 kategorija**.

Seed data (`09` §18) mora znati tačnu listu. Predlog: usvojiti listu iz `05` (novija, detaljnija specifikacija) — ali to je poslovna odluka. → **DEC-16**

### CD-02 — Permission namespace nije konzistentan između `02` i `03`

| Dokument | Naziv | Problem |
|---|---|---|
| `02` §7 | `crm.contract.view_limited` | Ne postoji u namespace listi `03` §14 |
| `03` §14 | `contract.view` | Bez `crm.` prefiksa |
| `02` §7 | `ticket.comment_internal` | `03` §14 i `05` §71 koriste `ticket.internal_note` |
| `02` §7 | `finance.view`, `hr.view` | Ne postoje u `03` §14 |

Dodatno, unutar samog `03` §14 prefiks je nekonzistentan: `crm.company.*`, `crm.contact.*`, `crm.location.*` imaju `crm.` prefiks, a `contract.*`, `service.*`, `provider.*`, `asset.*` ga nemaju.

Permission stringovi idu u seed, u DB i u kod. Moraju biti zaključani pre M1. → **DEC-15**

### CD-03 — `apps/worker` nedostaje u predloženoj repo strukturi

- `06` §3 repo struktura: `apps/web`, `apps/api` — **nema worker-a**.
- `02` §46, `09` §12, `11` §5: `worker` je zaseban container/servis.

Kontradikcija između strukture i deployment modela. Predlog rešenja u §5.2.

### CD-04 — Naming Ticket polja

| `02` §19 | `05` §5 |
|---|---|
| `ticket_id` | `id` + `ticket_number` |
| `primary_service_id` | `primary_customer_service_id` |
| `category`, `subcategory` | `category_id`, `subcategory_id` |

`05` je detaljniji i interno konzistentan (`04` §2.1 eksplicitno razdvaja interni ID od poslovnog ID-a). Predlog: `05` je merodavan. Nalaz je da `02` §19 ostaje zastareo dok se ne uskladi.

## 3.2 Značajne — traže odluku pre relevantne faze

### CD-05 — Sales i provider cost

- `03` §6 (prozni tekst): Sales „vidi trošak provajdera **ako je poslovno potrebno**" — uslovno.
- `03` §27 (matrica): Sales / Provider cost = **„Da"** — bezuslovno.
- `06` §15 (test): Sales vidi Provider MRC/OTC/margin — bezuslovno.

Trenutni permission model (`03` §14) ima samo `service.finance.view` — jedna dozvola pokriva i customer MRC i provider cost i maržu. Uslovnost iz §6 se ne može izraziti. → **OQ-03 / DEC-13**

### CD-06 — SLA tabele se razlikuju između `05` i `06`

- `05` §5 „Dodatne relacije": `ticket_sla_events` — bez `ticket_sla_state`.
- `06` §24: i `ticket_sla_state` **i** `ticket_sla_events`.

Takođe `05` §5 ne pominje `ticket_relations` ni `ticket_time_entries` iako su definisani u `05` §52 i §54; `06` §19 pominje `ticket_relations` ali ne `ticket_time_entries`.

### CD-07 — Time tracking: MVP ili ne

- `05` §54: „Preporučuje se podrška za utrošeno vreme" + puna definicija tabele.
- `05` §77 (MVP lista, 38 stavki): **nema time tracking**.
- `05` §78 (odmah posle MVP-a): „time tracking **ako ne uđe odmah u MVP**".
- `03` §9: Service Operator „evidentira utrošeno vreme **kada se uvede** time tracking".
- `06` §19 (Faza 6 tabele): **nema** `ticket_time_entries`.

Dokumentacija ostavlja otvoreno. → **OQ-06 / DEC-14**

### CD-08 — `contacts` field lista ne sadrži polja koja druge sekcije zahtevaju

`04` §7 lista polja za `contacts` **ne sadrži**:

- `location_scope` — obavezno prema `04` §9 („Preporučeni model");
- `email_normalized` — obavezno prema `04` §47 (index) i `05` §12 (matching);
- `secondary_email_normalized` — obavezno prema `05` §12.

Interna nedoslednost unutar dokumenta `04`.

### CD-09 — Company matching preko `general_email`

- `04` §37: za Email-to-Ticket indeksirati `contacts.email`, `contacts.secondary_email`, **`companies.general_email`**.
- `04` §38: „Na ovaj način domen se **ne izvlači ad-hoc iz general_email polja**."
- `05` §12: matching redosled ne pominje `companies.general_email` uopšte.

Nije jasno da li `companies.general_email` učestvuje u matching-u kao tačna adresa. → **OQ-04**

### CD-10 — Broj milestone-a ≠ broj faza

- `06` §68: **16 faza** (Phase 0 … Phase 15).
- `11` §9: **14 milestone-a** (M0 … M13).

Nije kontradikcija u sadržaju, ali mapiranje nije eksplicitno napisano nigde. Predlog mapiranja u §14.

## 3.3 Manje — terminološke / kozmetičke

### CD-11 — Statusi na srpskom vs engleskom

`01` §24 koristi srpske nazive statusa (`Novi`, `Trijaža`, `Dodeljen`, …), `02` §29 i `05` §28 engleske enum vrednosti. Semantički identično. Predlog: enum u bazi je engleski (`05` je merodavan), srpski su UI labele kroz i18n sloj (`07` §59). Nije poslovna promena, ali treba potvrditi da niko ne očekuje srpske vrednosti u bazi/exportu.

### CD-12 — `02` §4 dijagram implicira da Next.js stoji ispred API-ja

```text
Browser → Reverse Proxy → Next.js Web App → NestJS API
```

`07` §68 i §62 (URL filter state, debounced search, lazy load tabova) impliciraju i direktne client-side pozive ka API-ju. Dijagram i UX zahtevi se ne slažu oko toga da li browser ikada poziva NestJS direktno. Predlog topologije u §7.4 → **DEC-03**

---

# 4. Otvorena tehnička pitanja

Ovo su pitanja na koja **dokumentacija nema odgovor**. Ne nagađam — svako traži poslovnu ili tehničku odluku.

## 4.1 Model podataka

**OQ-01 — Da li Customer Service može postojati bez ugovora?**
`04` §16 ima `contract_id`, `04` §52 zaključava `Contract 1 → N CustomerService`. Nije rečeno da li je `contract_id` nullable. Realni slučajevi: probni period, interna usluga, usluga zatečena pre uvođenja sistema, prospect. Nullable vs obavezno menja i FK i UI flow.

**OQ-02 — Šta se dešava sa Customer Service-om pri obnovi ugovora?**
Ako klijent potpiše nov ugovor za istu uslugu: da li se `customer_services.contract_id` prebacuje na nov ugovor (gubi se istorija veze sa starim), ili se pravi nova Customer Service instanca (gubi se kontinuitet tiketa i tehničkih podataka)? Dokumentacija ovo ne definiše. Ovo direktno utiče na reporting i na `04` §12 („Promene nad Customer Service podacima moraju ostati istorijski pratljive").

**OQ-03 — Da li su „customer finance" i „provider cost" jedna ili dve dozvole?**
Vidi CD-05. Ako Sales sme da vidi customer MRC uvek, a provider cost samo ponekad, potrebne su dve odvojene dozvole. Marža je izvedena iz obe — treća dozvola ili presek prve dve?

**OQ-04 — Da li `companies.general_email` učestvuje u contact matching-u?**
Vidi CD-09.

**OQ-05 — Šta znači „ista email adresa na dva kontakta"?**
`04` §46 eksplicitno **ne** forsira globalni unique na `contacts.email`. `05` §12 pretpostavlja jednoznačan match `sender_email → contact`. Ako ista adresa postoji na dva kontakta (npr. konsultant koji radi za dve firme), sistem ne može da odluči. Predlog ponašanja: višestruki match → `Triage Required`, bez auto-dodele firme. Traži potvrdu.

**OQ-06 — Da li je time tracking u MVP-u?**
Vidi CD-07.

**OQ-07 — Da li asset mora imati `company_id` i `location_id`?**
`04` §52 zaključava `Company 1 → N Asset` i `Location 1 → N Asset`. Ali `04` §26 status uključuje `IN_STOCK` i `SPARE`, a ownership `IT011` — oprema u magacinu IT011 nema klijenta ni klijentsku lokaciju. Da li su oba FK nullable, ili postoji „IT011 internal" pseudo-company?

**OQ-08 — Šta je semantika `contacts.is_authorized_ticket_contact`?**
Polje postoji u `04` §7, nigde nije objašnjeno. Da li email od neautorizovanog kontakta i dalje pravi tiket (`01` §17 kaže da se tiket uvek kreira)? Da li se samo flaguje? Da li utiče na to kome smemo da odgovorimo?

**OQ-09 — Kako se marža računa kada su valute različite?**
`04` §21: `margin = customer_mrc - SUM(provider_mrc)`. Ali `currency` postoji odvojeno na `customer_services` i na `customer_service_providers`. `04` §57 stavlja multi-currency conversion „za kasnije". Ako je klijent u EUR a provajder u RSD, marža nije izračunljiva bez kursa. Predlog: reporting prikazuje maržu samo kada su sve valute iste, inače eksplicitno `N/A — mixed currency`. Traži potvrdu.

**OQ-10 — Kako se implementira `include_future_locations = false` uz `location_scope = ALL`?**
`04` §17. „ALL, ali ne i buduće lokacije" znači da se skup lokacija mora zamrznuti u trenutku postavljanja. Tehnički predlog: pri snimanju sa `ALL + include_future_locations=false`, materijalizovati postojeće lokacije u `customer_service_locations` i zabeležiti `locations_frozen_at`. UI i dalje prikazuje „ALL (zamrznuto DD.MM.YYYY)". Alternativa: računati dinamički uz `locations.created_at <= frozen_at`. Traži odluku jer menja šta se zapisuje u bazu.

**OQ-11 — Da li Customer Service lokacije moraju biti podskup ugovorenih lokacija?**
`04` §11 kaže da je operativna veza kroz Customer Service, ali ne kaže da li je validacija obavezna. Da li backend odbija Customer Service na lokaciji koja nije u `contract_locations`, ili samo upozorava?

## 4.2 Ticketing i SLA

**OQ-12 — Da li se ticket numeracija resetuje svake godine?**
Format `IT011-YYYY-NNNNNN` (`05` §4). Ne piše da li 1. januara brojač kreće od 1 ili se nastavlja globalno. Utiče na implementaciju (per-year counter tabela vs globalni sequence) i na očekivanja korisnika.

**OQ-13 — Šta se dešava sa SLA deadline-om kada se promeni Priority?**
Priority određuje `sla_targets` red (`05` §43). Ako se tiket u 3. satu promeni sa `NORMAL` na `CRITICAL`:
- (a) novi deadline se računa od `created_at` (može odmah biti breached), ili
- (b) novi deadline se računa od trenutka promene, ili
- (c) proporcionalno.
Dokumentacija ne definiše. Ovo je poslovna odluka sa direktnim uticajem na SLA breach statistiku.

**OQ-14 — Koji SLA važi za tiket bez firme (Unknown Sender)?**
`05` §13 kaže da se tiket kreira sa `Company: Unknown`. SLA hijerarhija (`05` §42) kreće od Customer-a. Pretpostavka je Global Default, ali nije napisano. Takođe: da li First Response SLA uopšte teče dok se ne zna kome odgovaramo?

**OQ-15 — Da li SLA važi za `INTERNAL_TASK`?**
`sla_targets` ima kolonu `ticket_type` (`05` §43), što implicira da može. Ali interni zadatak nema klijenta, pa First Response nema kome. Da li se za `INTERNAL_TASK` SLA ne primenjuje uopšte?

**OQ-16 — Ko i kako odlučuje da je reopen „novi problem"?**
`05` §34 (i `02` §34): „Reopen nastavlja postojeći Resolution SLA **osim ako je eksplicitno označen kao novi incident**." Nije definisano ko ima to pravo, gde se to označava, i da li se tada pravi nov tiket ili resetuje SLA na postojećem.

**OQ-17 — Da li auto-close važi za `INTERNAL_TASK` i za `WAITING_PROVIDER`?**
`05` §31: `RESOLVED → CLOSED` posle 48h „bez odgovora klijenta". Interni zadatak nema klijenta.

**OQ-18 — Kako se ponaša sistem na auto-reply / out-of-office / bounce poruke?**
**Ovo nije pomenuto ni u jednom dokumentu.** Realan scenario: klijent ima out-of-office → naš acknowledgement stiže → OOO odgovara → mi kreiramo/ažuriramo tiket → potencijalna petlja. Takođe: bounce (NDR) poruke od nepostojećih adresa kreiraće tikete sa firmom „Unknown".
Predlog ponašanja (traži odobrenje jer je poslovno pravilo):
- ne slati acknowledgement na poruke sa `Auto-Submitted: auto-replied|auto-generated`, `X-Auto-Response-Suppress`, `Precedence: bulk|auto_reply`, ili praznim `Return-Path` (bounce);
- naš odlazni acknowledgement obeležiti sa `Auto-Submitted: auto-replied` da ne izaziva tuđe automate;
- rate-limit: maksimalno N acknowledgement-a po email adresi u vremenskom prozoru.

**OQ-19 — Da li Subject sa Ticket ID-em sme sam da poveže poruku sa tiketom?**
`05` §10 dozvoljava Ticket ID iz Subject-a kao 4. metod. To znači da bilo ko ko zna ili pogodi format `IT011-2026-001247` može ubaciti poruku u tuđi tiket. Vidi **SR-05**. Predlog: Subject-token match se prihvata samo ako je pošiljalac već učesnik tog tiketa (contact, CC, ili poznat kontakt iste firme); inače → `Triage Required`. Traži potvrdu jer menja ponašanje opisano u `05` §10.

**OQ-20 — Kakav je in-app notification transport?**
`07` §51 traži notification drawer, `05` §21 pominje „Redis/WebSocket presence sloj" za collision detection. `02` nema realtime sloj u arhitekturi. Da li je MVP polling, SSE ili WebSocket?

## 4.3 Infrastruktura i operacije

**OQ-21 — Da li je portal javno dostupan ili samo interno/VPN?**
`08` §4 i `09` §7 ostavljaju tri modela otvorena. Ovo **blokira** najmanje tri stvari:
- Entra App Registration redirect URI-je;
- da li je Graph webhook (change notification) uopšte izvodljiv — zahteva javno dostupan HTTPS endpoint (§8.3);
- TLS strategiju (ACME HTTP-01 vs DNS-01 vs interni CA).

**OQ-22 — Koje su prihvaćene RPO i RTO vrednosti?**
`08` §60 traži eksplicitno poslovno prihvatanje. Bez broja ne mogu da predložim backup alat — dnevni `pg_dump` i PITR sa WAL arhiviranjem su različiti nivoi složenosti i troška.

**OQ-23 — Da li je malware scanning blokirajući uslov za MVP?**
`08` §115 dozvoljava „malware scanning **ili formalno prihvaćen privremeni rizik**". Ako je obavezan, pipeline ima dodatni servis, dodatnu memoriju (~2 GB) i dodatno stanje (`PENDING`) koje UI mora da prikaže.

**OQ-24 — Koja je retention politika?**
`08` §98–99 eksplicitno kaže da nije definisana i da se ne sme implementirati automatsko brisanje bez potvrđene politike. Prihvatam to — ali `audit_logs` i `ticket_messages` (sa email body-jem) rastu neograničeno. Traži bar procenu obima za capacity planning.

**OQ-25 — Ko održava listu praznika za SLA kalendar?**
`05` §44 traži praznike. Nije definisano da li se seed-uju srpski državni praznici, ko ih ažurira svake godine, i da li strani klijenti (`04` §6 pominje Vienna Office) imaju svoje kalendare.

**OQ-26 — Koji je default timezone i da li klijenti van Srbije imaju drugi?**
`09` §9 pominje `DEFAULT_TIMEZONE` bez vrednosti. `05` §44 kaže da kalendar ima timezone. `07` §58: „SLA koristi timezone definisan SLA policy-jem, ne browser timezone."

**OQ-27 — Da li postoji postojeći podatak za migraciju i u kom formatu?**
`06` §55–56 opisuje proces, ali ne kaže da li podaci postoje, koliko ih je, i u kom su obliku. Utiče na to da li je import alat deo MVP-a ili jednokratna skripta.

**OQ-28 — Ko je „vlasnik klijenta" za Sales ticket visibility?**
`03` §18: „Prodaja može videti tikete **svojih klijenata**". Scope enum (`03` §26) ima samo `SELF | TEAM | DEPARTMENT | ALL` — nema `OWNED_COMPANIES`. `04` §4 `companies` nema polje tipa `account_manager_user_id`. Bez toga se pravilo iz §18 ne može implementirati. → **GAP-06**

---

# 5. Predlog repo / monorepo strukture

## 5.1 Alati

| Izbor | Predlog | Obrazloženje |
|---|---|---|
| Package manager | **pnpm** (workspaces) | Strogi node_modules layout sprečava phantom dependencies; brz; standard za TS monorepo |
| Task runner | **Turborepo** | Minimalna konfiguracija, remote-cache opciono, dobro se slaže sa pnpm |
| Node | **22 LTS** (pinovan preko `.nvmrc` + `engines`) | Aktivan LTS; isti u Dockeru i lokalno |
| TypeScript | **strict: true** + `noUncheckedIndexedAccess` | `06` §7 traži strict konfiguraciju |

## 5.2 Ključna odluka: worker kao zaseban entrypoint, ne zaseban codebase

CD-03 pokazuje sukob: `06` §3 nema `apps/worker`, a `09` §12 traži `worker` container.

**Predlog:** jedan NestJS codebase (`apps/api`) sa **dva entrypoint-a** i **jednim Docker image-om** koji se pokreće sa različitim komandama:

```text
apps/api/src/main.http.ts      → HTTP server (container: api)
apps/api/src/main.worker.ts    → BullMQ worker + scheduler (container: worker)
```

Zašto ne zaseban `apps/worker`:

- SLA engine, email processing, notifications i outbox dispatcher koriste **iste domenske servise** kao HTTP sloj (`TicketService`, `SlaService`, `AuditService`);
- da su odvojeni codebase-ovi, domenska logika bi morala u `packages/core`, što razdvaja NestJS module od njihovih repozitorijuma i udvostručuje wiring;
- jedan image = jedna verzija = jednostavniji deployment i rollback (`09` §14, §21);
- zahtev iz `09` §12 („worker kao zaseban servis") je **ispunjen** — to je zaseban container sa zasebnim resource limitima i health check-om.

Ovo je **odstupanje od doslovnog čitanja `06` §3** i traži odobrenje → **DEC-02**.

## 5.3 Predložena struktura

```text
IT011-CRM/
│
├── apps/
│   ├── web/                         Next.js (App Router)
│   │   ├── src/app/
│   │   ├── src/components/
│   │   ├── src/lib/api/             generisan tipizovan klijent iz OpenAPI
│   │   └── src/i18n/                sr / en
│   │
│   └── api/                         NestJS (HTTP + worker)
│       ├── src/main.http.ts
│       ├── src/main.worker.ts
│       ├── src/common/              guards, interceptors, filters, decorators
│       │   ├── auth/
│       │   ├── permissions/         PermissionGuard, @RequirePermission, scope resolver
│       │   ├── audit/
│       │   ├── errors/              jedinstven error model (06 §64)
│       │   └── logging/
│       ├── src/modules/             1:1 sa 02 §5
│       │   ├── auth/  users/  teams/  roles/  permissions/
│       │   ├── companies/  contacts/  locations/  contracts/
│       │   ├── service-catalog/  customer-services/  providers/  assets/
│       │   ├── tickets/  ticket-messages/  ticket-assignments/
│       │   ├── email-processing/  sla/
│       │   ├── events/  notifications/  documents/  audit/  reports/  settings/
│       │   └── health/
│       ├── src/jobs/                BullMQ processors + schedulers
│       ├── src/integrations/
│       │   ├── graph/               Graph klijent iza port/adapter interfejsa
│       │   ├── storage/             S3/MinIO adapter
│       │   └── scanner/             ClamAV adapter
│       └── test/
│
├── packages/
│   ├── db/                          Prisma schema, migracije, seed, generisani klijent
│   │   ├── prisma/schema.prisma
│   │   ├── prisma/migrations/
│   │   └── prisma/seed/
│   ├── contracts/                   deljeni tipovi: enumi, permission stringovi, DTO tipovi
│   ├── ui/                          design system komponente (07 §70)
│   ├── config-eslint/
│   └── config-typescript/
│
├── infrastructure/
│   ├── docker/
│   │   ├── docker-compose.dev.yml
│   │   ├── docker-compose.staging.yml
│   │   ├── docker-compose.prod.yml
│   │   ├── Dockerfile.web
│   │   └── Dockerfile.api
│   ├── proxy/                       reverse proxy konfiguracija
│   ├── backup/                      backup skripte / konfiguracija
│   └── scripts/
│
├── docs/                            00 – 12 (source-of-truth)
├── runbooks/                        RUNBOOK-*.md (08 §93) — prazno dok implementacija ne postoji
│
├── .env.example
├── .nvmrc
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── README.md
```

## 5.4 Zašto `packages/db` a ne `apps/api/prisma`

- `packages/contracts` mora da izveze enum tipove (`TicketStatus`, `Priority`, …) i za `apps/web` i za `apps/api`;
- migracije se pokreću kao **zaseban jednokratni container** u deployment-u (`08` §71: „ne izvršavati nekontrolisano iz svakog application instance-a") — lakše je kada su izolovane u svom paketu;
- seed skripte (`09` §18) se pokreću odvojeno od aplikacije.

## 5.5 API ↔ Web tipizacija

Predlog: NestJS DTO-ovi sa `class-validator` + `@nestjs/swagger` → generisan OpenAPI dokument → `openapi-typescript` generiše tipove za `apps/web`.

Zašto ne deljeni TS tipovi direktno: OpenAPI je i dokumentacija i ugovor, pa se breaking promene vide u diff-u (`06` §63: „API ugovori moraju biti stabilni").

## 5.6 Git

Prema `09` §15: `main`, `feature/*`, `fix/*`, tagovani release-i. Dodajem predlog:

- `main` je zaštićen, merge samo kroz PR;
- svaki PR mora proći lint + typecheck + test + build (`09` §13);
- migracija u PR-u zahteva eksplicitno navođenje u opisu (`06` §59).

---

# 6. ORM i migration strategija za PostgreSQL

## 6.1 Zahtevi koje ORM mora da ispuni

Iz `04` i `08`:

1. `NUMERIC(18,4)` za novac, bez float (`04` §42);
2. `TIMESTAMPTZ` i `DATE` odvojeno (`04` §43);
3. JSONB za `customer_service_technical_data.data` (`04` §23);
4. **partial unique indexi** — `companies.tax_id` unique samo kada nije NULL (`04` §46), `assets.serial_number` „gde je primenljivo";
5. PostgreSQL full-text search + `pg_trgm` (`02` §43);
6. eksplicitna kontrola nad **kojim kolonama se selektuju** — finance segregation (`08` §10) zavisi od toga da ORM ne vrati `SELECT *`;
7. transakcije koje obuhvataju više tabela (`08` §83);
8. versioned migracije sa expand/contract podrškom (`09` §16–17);
9. odvojen DB role za migracije i za runtime (`08` §35).

## 6.2 Poređenje

| Kriterijum | Prisma | Drizzle | TypeORM | MikroORM |
|---|---|---|---|---|
| Type safety | Odličan (generisan klijent) | Odličan (inference) | Slab | Dobar |
| Eksplicitan `select` (finance segregation) | **Prisilan za uske tipove** | Prisilan | Nije prisilan | Nije prisilan |
| Migracije | SQL fajlovi, editabilni | SQL fajlovi | Slabe, nepouzdan `synchronize` | Dobre |
| Partial index / CHECK | Kroz ručni SQL u migraciji | Nativno | Ograničeno | Kroz SQL |
| JSONB | Dobar | Odličan | Osrednji | Dobar |
| Raw SQL (FTS, reporting) | `$queryRaw` sa tipovima | Nativno | Da | Da |
| NestJS ekosistem | Vrlo raširen | Manje zrelo | Zvanično, ali problematično | Prvoklasan modul |
| Zrelost / dokumentacija | Najbolja | Dobra, mlada | Zrela ali stagnira | Dobra, manja zajednica |

## 6.3 Preporuka: **Prisma**

Obrazloženje specifično za ovaj projekat:

**Zašto Prisma:**

- **Finance segregation je najveći security rizik projekta** (`08` §117, `10` §6). Prisma-in `select`/`omit` model tera na eksplicitno navođenje kolona, a generisani tip odgovara tačno onome što je selektovano. Ako developer zaboravi `customer_mrc` u `select`-u, TypeScript ga sprečava da ga vrati u DTO-u. Kod ORM-a koji vraća punu entitet-klasu (TypeORM, MikroORM) filtriranje je „ručna disciplina", što je tačno tip greške koji `10` §6 označava kao obavezan regression test.
- Migracije su čisti SQL fajlovi koje čitamo i editujemo u PR review-u — usklađeno sa `06` §62 i `09` §16.
- Najbolja dokumentovanost = najmanje šansi da AI-assisted development napravi suptilnu grešku.

**Poznate slabosti i kako ih rešavamo:**

| Slabost | Mitigacija |
|---|---|
| Nema partial index / CHECK constraint u `schema.prisma` | Dodajemo ručnim SQL-om u migraciji. Prisma shadow DB se gradi iz istorije migracija, pa ručno dodati objekti **ne** nestaju pri sledećem `migrate dev` — pod uslovom da se **nikada** ne koristi `prisma db push`. |
| Polimorfne relacije (`document_links`, `entity_notes`) nemaju FK | Bez FK-a nema referencijalne kontrole (`04` §32 to i priznaje). Predlog: `CHECK` constraint na `entity_type` enum + obavezna backend validacija + noćni konzistentni sweep job. Alternativa: zasebne link tabele po entitetu (predlog u §6.6). |
| FTS zahteva raw SQL | `$queryRaw` sa `Prisma.sql` (parametrizovan, bez SQL injection-a) |
| N+1 ako se koristi neoprezno | `relationJoins` + code review pravilo: nema `await` u petlji nad rezultatima |
| Generated columns | Ne koristimo. `email_normalized` se računa u aplikaciji (jedno mesto: `EmailNormalizer`), sa unique/index na koloni |

**Runner-up:** MikroORM — bolji ako se kasnije pređe na eksplicitan DDD/unit-of-work model. Ako tim ima iskustva sa MikroORM-om, izbor je odbranjiv i ne blokira ništa iz dokumentacije.

→ **DEC-01**

## 6.4 Migration strategija

```text
Development:   pnpm db:migrate:dev      (prisma migrate dev)
CI:            prisma migrate diff --exit-code  → blokira PR ako schema ≠ migracije
Staging:       prisma migrate deploy    (jednokratni container)
Production:    prisma migrate deploy    (jednokratni container, posle backup-a)
```

Pravila:

1. **`prisma db push` je zabranjen** u svim okruženjima — briše ručno dodati SQL.
2. Migracija se izvršava iz **zasebnog jednokratnog containera**, ne iz `api` ili `worker` procesa (`08` §71).
3. Migration container koristi **`it011_migrator`** DB role (DDL prava). Runtime koristi **`it011_app`** (samo DML na aplikativnim tabelama, bez DDL) (`08` §35).
4. `audit_logs`: `it011_app` dobija `INSERT` i `SELECT`, **ne dobija `UPDATE` ni `DELETE`** — audit immutability iz `08` §43 sprovedena na nivou baze, ne samo aplikacije.
5. Prisma koristi advisory lock, pa paralelni deploy ne može duplo primeniti migraciju.

### Expand → Migrate → Switch → Contract (`09` §17)

Za destruktivne promene, obavezno 4 odvojena release-a. Primer preimenovanja kolone:

```text
Release N   : ADD nova kolona (nullable), backfill trigger/job — stara i dalje radi
Release N+1 : aplikacija piše u obe, čita iz nove
Release N+2 : aplikacija čita/piše samo novu
Release N+3 : DROP stara kolona
```

Ovo je jedini način da rollback iz `09` §21 stvarno radi.

### Kategorizacija migracija (`09` §16)

Svaka migracija u PR opisu nosi oznaku:

```text
[ADDITIVE]      backward-compatible, rollback bezbedan
[TRANSITIONAL]  dvostruko pisanje/čitanje
[DESTRUCTIVE]   zahteva backup + odobrenje + plan (09 §17)
```

## 6.5 Predlog konvencija za schemu

```text
Tabele        snake_case, množina         companies, ticket_messages
Kolone        snake_case                  first_response_sla_policy_id
PK            id UUID DEFAULT gen_random_uuid()   (pgcrypto ili uuid v7 u aplikaciji)
FK            {entity}_id
Enumi         PostgreSQL native ENUM za stabilne (ticket_status, priority)
              lookup tabele za konfigurabilne (ticket_categories — 05 §17)
Novac         NUMERIC(18,4)
Timestamp     TIMESTAMPTZ (created_at, updated_at)
Datum         DATE (valid_from, valid_until)
Audit polja   created_at, created_by, updated_at, updated_by (04 §44)
```

Napomena o UUID: `uuid v7` (vremenski uređen) daje bolju index lokalnost od v4 na velikim tabelama (`ticket_messages`, `audit_logs`). Predlog: generisanje u aplikaciji (`uuidv7` paket), ne u bazi. Traži potvrdu jer menja `04` §2.1 „`id UUID PRIMARY KEY`" samo u implementacionom detalju, ne u konceptu.

## 6.6 GAP nalazi u modelu podataka

**GAP-01 — Nema modela za ticket attachments**
`05` §38 traži attachment-e na tiketu i na porukama. `04` §30–32 definiše `documents` + `document_links`, ali `document_links.entity_type` lista (`04` §32) sadrži `TICKET`, **ne sadrži `TICKET_MESSAGE`**. Email attachment pripada konkretnoj poruci, ne tiketu uopšte.
Predlog: proširiti `entity_type` sa `TICKET_MESSAGE`, ili uvesti zasebnu `ticket_message_attachments` tabelu sa pravim FK-om. → **DEC-19**

**GAP-02 — `documents.status` konflatira dva pojma**
`04` §30 ima jedno `status` polje. `08` §23 traži scan stanje `PENDING | CLEAN | BLOCKED | FAILED`, a `07` §65 traži da UI prikaže scan state. Životni ciklus dokumenta (aktivan/arhiviran) i scan rezultat su različite dimenzije.
Predlog: `documents.status` (lifecycle) + `documents.scan_status` + `scan_completed_at` + `scan_engine_version`.

**GAP-03 — `ticket_messages` nema delivery state**
`07` §35 zahteva `Pending | Sent | Failed` sa `Retry`. `08` §84 zahteva outbox model. `05` §33 field lista nema nijedno od: `delivery_status`, `sent_at`, `failed_at`, `failure_reason`, `retry_count`, `internet_message_id_out`.
Predlog polja u §9.4.

**GAP-04 — SLA policy nema gde da se zakači na Customer i Contract nivou**
Hijerarhija (`05` §42) ima 4 nivoa policy-ja. Ali `sla_policy_id` postoji **samo** na `customer_services` (`04` §16). `companies` (`04` §4) i `contracts` (`04` §10) nemaju to polje, a Global Default nema definisano mesto.
Predlog: `companies.sla_policy_id` (nullable), `contracts.sla_policy_id` (nullable), `application_settings.default_sla_policy_id`.

**GAP-05 — „Priority" u SLA hijerarhiji nije isti tip stvari kao ostala 4 nivoa**
`05` §42 navodi 5 nivoa, ali prva 4 biraju **policy**, a Priority bira **target unutar policy-ja** (`sla_targets` ima kolonu `priority` — `05` §43). Predlog čitanja koji ne menja poslovno pravilo:

```text
Korak 1 — razrešavanje policy-ja (prvi koji nije NULL):
  customer_services.sla_policy_id
  → contracts.sla_policy_id
  → companies.sla_policy_id
  → application_settings.default_sla_policy_id

Korak 2 — izbor target reda unutar razrešene policy:
  sla_targets WHERE ticket_type = ? AND priority = ?
```

Traži potvrdu da je ovo namera dokumenta.

**GAP-06 — Nema „account owner" na Company**
Vidi OQ-28. `03` §18 traži Sales visibility po „svojim klijentima", model to ne podržava.

**GAP-07 — Nema export permissions**
`06` §42 i `08` §101 zahtevaju da Excel export poštuje permissions. Namespace (`03` §14) nema nijednu `*.export` dozvolu. Predlog: export koristi **isti** read permission i **isti** serialization sloj kao API (bez novih dozvola) — čime je zahtev automatski ispunjen. Alternativa: zasebne `report.*.export` dozvole. → **DEC-20**

**GAP-08 — Nema `document.*` permissions**
`03` §14 ima samo `contract.document.view`. Nema opštih `document.view / upload / delete`, a dokumenti se kače na Company, Location, Contract, Customer Service, Asset, Ticket i Event (`04` §32).

**GAP-09 — `audit_logs` rast nije adresiran**
`08` §109 traži praćenje rasta audit tabele, ali retention nije definisan (OQ-24). Predlog: od početka deklarativno particionisanje po mesecu (`PARTITION BY RANGE (created_at)`) — jeftino sada, vrlo skupo retroaktivno.

---

# 7. Predlog Entra ID / OIDC implementacije

## 7.1 Tok

```text
Browser
  → GET /api/auth/login
  → 302 na Entra ID (Authorization Code + PKCE)
  → korisnik se autentikuje (MFA kroz Conditional Access — 08 §6)
  → 302 na /api/auth/callback?code=...
  → API razmenjuje kod za token, validira ID token
  → API mapira oid → users.entra_object_id
  → ako lokalni user ne postoji ILI nije ACTIVE → 403, bez kreiranja naloga
  → API kreira server-side sesiju, postavlja HttpOnly cookie
  → 302 na aplikaciju
```

`08` §7 je jasan: `Valid Entra Identity AND Active Local Application User`. Predlog: **nema auto-provisioning-a**. Prvi login nepoznatog korisnika vraća „Nemate pristup — obratite se administratoru" i loguje security event (`08` §86).

## 7.2 Biblioteka

| Kandidat | Ocena |
|---|---|
| **`openid-client`** | **Preporuka.** OpenID Foundation-certified, aktivno održavan, provider-agnostičan, potpuna kontrola nad callback-om |
| `@azure/msal-node` | Solidan, ali orijentisan na scenarije gde aplikacija poziva Graph u ime korisnika — nama to ne treba (mailbox se čita app-only) |
| `passport-azure-ad` | **Ne koristiti** — deprecated od strane Microsofta |
| `next-auth` / Auth.js | Auth bi bio u Next.js sloju, a `03` §28 i `08` §9 traže da backend bude jedina tačka autorizacije |

## 7.3 Session model

Predlog: **opaque session ID u HttpOnly cookie-ju + session zapis u PostgreSQL** (Redis kao cache, ne kao izvor istine).

Zašto ne JWT bez server-side stanja:

- `08` §8 zahteva da se pristup ukine **odmah** pri offboarding-u. Self-contained JWT važi do isteka i ne može se opozvati bez blacklist-a — što je ionako server-side stanje;
- `03` §30 zahteva `Active | Disabled | Suspended` prelaze sa trenutnim efektom;
- permission promena mora odmah da važi (`08` §105 traži audit izmena dozvola);
- `08` §12 traži „server-side provera session validity gde je primenljivo".

Zašto Postgres a ne Redis kao primarni store: `08` §37 kaže da Redis nije trajni source-of-truth; gubitak Redis-a bi izlogovao ceo tim usred incidenta.

Cookie parametri:

```text
name      it011_sid
HttpOnly  true
Secure    true          (production; 08 §13)
SameSite  Lax           (dovoljno uz same-origin topologiju iz §7.4)
Path      /
Max-Age   sliding 8h, absolute 24h
```

## 7.4 Topologija i posledice po CSRF

Predlog (rešava CD-12):

```text
portal.it011.com
   │
   ├── /api/*   → reverse proxy → NestJS   (same-origin)
   └── /*       → reverse proxy → Next.js
```

Posledice:

- **nema CORS-a** — sve je isti origin (`08` §15 postaje trivijalno zadovoljen);
- cookie je first-party;
- `SameSite=Lax` blokira klasični cross-site CSRF za state-changing zahteve;
- **ipak** dodajemo double-submit CSRF token za sve non-GET rute — `08` §16 eksplicitno kaže „Ne pretpostavljati da React/Next.js sam rešava CSRF";
- Next.js server komponente zovu NestJS internom Docker mrežom (`http://api:3001`), ne kroz proxy.

→ **DEC-03**

## 7.5 Entra App Registrations

Predlog: **tri odvojene registracije** (`08` §28):

| Registracija | Namena | Tip dozvola |
|---|---|---|
| `IT011-Portal-Dev` | user sign-in, development | Delegated: `openid`, `profile`, `email`, `offline_access` |
| `IT011-Portal-Staging` | user sign-in + Graph staging mailbox | gore + Application (§8.2) |
| `IT011-Portal-Prod` | user sign-in + Graph production mailbox | gore + Application (§8.2) |

Za sam sign-in **ne treba `User.Read`** — `oid`, `preferred_username`, `name` i `email` dolaze iz ID tokena. Ako kasnije zatreba čitanje profila/foto, `User.Read` se dodaje tada.

Group claims: **ne koristimo** za autorizaciju. Role i dozvole su lokalne (`02` §6: „Aplikacija vodi sopstveni profil radi role, sektora, tima, permissions, queue članstva"). Mapiranje Entra grupa na role je moguće kasnije, ali uvodi zavisnost od tuđe konfiguracije za security odluke.

## 7.6 Mapiranje korisnika

```text
users
  id                    UUID PK
  entra_object_id       TEXT UNIQUE NOT NULL     ← immutable oid, ne UPN
  entra_upn             TEXT                     ← informativno, može se menjati
  email                 TEXT
  display_name          TEXT
  department_id         UUID
  status                ENUM(ACTIVE, DISABLED, SUSPENDED)   (03 §30)
  last_login_at         TIMESTAMPTZ
```

Ključno: match ide po **`oid`**, ne po email-u/UPN-u. UPN se menja pri promeni prezimena; `oid` je nepromenljiv za život naloga u tenantu. Match po email-u bi bio i security rizik (preuzimanje naloga kroz reciklirani UPN).

## 7.7 Autorizacija u NestJS-u

```text
@Controller('customer-services')
export class CustomerServicesController {

  @Get(':id')
  @RequirePermission('service.view')          → PermissionGuard
  findOne(@Param('id') id, @CurrentUser() user) {
    return this.svc.findOne(id, user);        → servis primenjuje scope + field projection
  }
}
```

Tri sloja, sva tri obavezna:

1. **`PermissionGuard`** — ima li korisnik dozvolu uopšte (403 ako ne);
2. **Scope filter** — `SELF | TEAM | DEPARTMENT | ALL` se pretvara u `WHERE` uslov u query-ju (`03` §26). Nikada se ne filtrira u memoriji posle učitavanja;
3. **Field projection** — Prisma `select` se bira na osnovu dozvola. Servis vraća uži tip ako korisnik nema `service.finance.view` (`08` §10).

Predlog dodatne kontrole: **deny-by-default serializacija** — svaki response prolazi kroz eksplicitan mapper. Zabranjeno je vraćati Prisma rezultat direktno iz kontrolera. Ovo se proverava ESLint pravilom i code review-om, i pokriva se testom iz `10` §6.

---

# 8. Predlog Microsoft Graph Email-to-Ticket arhitekture

## 8.1 Sloj apstrakcije

Sav Graph kod iza jednog port interfejsa:

```text
interface MailboxPort {
  fetchChanges(deltaToken?)          → { messages[], nextDeltaToken }
  fetchAttachment(messageId, attId)  → stream
  createReplyDraft(toMessageId)      → draftId
  createDraft(recipients, subject, body, headers) → draftId
  sendDraft(draftId)                 → { internetMessageId, sentItemId }
  markProcessed(messageId)
}
```

Zašto: `10` §4 traži integration testove za „Graph abstraction". Bez porta, svaki test SLA-a ili threading-a zavisi od mrežnog poziva. Sa portom, testovi koriste in-memory implementaciju i `.eml` fixture fajlove.

## 8.2 Graph dozvole — least privilege

`08` §27 traži najmanji potreban scope. Predlog:

| Dozvola | Tip | Zašto |
|---|---|---|
| `Mail.ReadWrite` | Application | Čitanje inbox-a + kreiranje/slanje draft-a + označavanje obrađenih poruka |
| `Mail.Send` | Application | Slanje acknowledgement-a i odgovora |

**Kritično:** obe su po default-u **tenant-wide** — daju pristup **svakom mailbox-u u tenantu**. To je neprihvatljivo (**SR-01**).

Obavezna mitigacija: **Application Access Policy** u Exchange Online koja ograničava App Registration na tačno jedan mailbox:

```text
New-ApplicationAccessPolicy
  -AppId <app-id>
  -PolicyScopeGroupId <mail-enabled security group koja sadrži samo tickets@it011.com>
  -AccessRight RestrictAccess
```

Bez ovog koraka Graph credential = pristup svoj pošti IT011. Ovo mora biti u `RUNBOOK-GRAPH-AUTH.md` i verifikovano `Test-ApplicationAccessPolicy` komandom pre go-live-a. → **DEC-06**

`Mail.ReadBasic.All` nije dovoljan (ne daje body ni attachment-e). `Mail.Read` nije dovoljan (ne dozvoljava markiranje obrađenih poruka).

## 8.3 Ingestion: delta polling, ne webhook

| | Delta query (polling) | Change notifications (webhook) |
|---|---|---|
| Zahteva javni HTTPS endpoint | Ne | **Da** |
| Latencija | 30–60 s | ~sekunde |
| Propuštene poruke | Nemoguće (delta token je pozicija) | Moguće (subscription expiry, isporuka bez garancije) |
| Održavanje | Nema | Obnova subscription-a ≤ 3 dana, validacioni handshake |
| Radi ako je portal interni/VPN | **Da** | Ne |

**Preporuka: delta polling.** Presudno je OQ-21 — ako portal nije javno dostupan, webhook **nije izvodljiv**. Uz to, Microsoft i sam preporučuje delta query kao reconciliation mehanizam čak i kada se koriste webhook-ovi, jer notifikacije nisu garantovane.

Latencija od 30–60 s je prihvatljiva: acknowledgement nije First Response (`01` §19), pa kašnjenje ne troši SLA.

```text
GET /users/{mailbox}/mailFolders/inbox/messages/delta
    ?$select=id,internetMessageId,conversationId,subject,from,toRecipients,
             ccRecipients,receivedDateTime,importance,hasAttachments,
             body,internetMessageHeaders,isRead
```

`deltaLink` se čuva u `application_settings` (ili `graph_sync_state`) i ažurira **tek nakon uspešne obrade cele stranice**. Poll interval konfigurabilan, default 30 s.

→ **DEC-05**

## 8.4 Idempotentnost (`05` §11, `08` §39)

Dva nivoa zaštite:

```text
Nivo 1 — tabela obrađenih poruka
  email_messages
    graph_message_id      TEXT UNIQUE NOT NULL
    internet_message_id   TEXT UNIQUE            (nullable — retke poruke ga nemaju)
    conversation_id       TEXT
    processing_status     ENUM(RECEIVED, PROCESSING, PROCESSED, FAILED, SKIPPED_SPAM)
    ...

Nivo 2 — BullMQ deterministički jobId
  jobId = `email:${graph_message_id}`
  → BullMQ odbija duplikat sa istim jobId dok je job u redu/aktivan
```

Ingest transakcija (atomska, `08` §83):

```text
BEGIN
  INSERT INTO email_messages (...) ON CONFLICT (graph_message_id) DO NOTHING
  → 0 redova? poruka je već obrađena → COMMIT, izlaz
  INSERT INTO tickets (...)            (ili UPDATE postojećeg)
  INSERT INTO ticket_messages (...)    type = CUSTOMER_INCOMING
  INSERT INTO outbox_messages (...)    acknowledgement intent
COMMIT
```

Slanje acknowledgement-a je **posle** commit-a, preko outbox-a — nikada u istoj transakciji (§9).

## 8.5 Threading — predloženi redosled

`05` §10 definiše 4 metoda. Predlog operativnog redosleda, uz dodatak `conversationId` koji `05` §9 već traži da se čuva:

```text
1. In-Reply-To      → email_messages.internet_message_id  → ticket_id
2. References       → bilo koji ID iz lanca                → ticket_id
3. conversationId   → email_messages.conversation_id       → ticket_id
4. Ticket ID iz Subject-a
      → ALI SAMO ako je pošiljalac autorizovan (vidi OQ-19 / SR-05)
5. Ništa se ne poklapa → nov tiket
```

Korak 3 je **implementaciona dopuna**, ne poslovna promena — `conversationId` je već u obaveznim poljima `05` §9, a Exchange ga održava stabilnim kroz ceo thread unutar mailbox-a. Traži potvrdu da je prihvatljiv kao metod.

Kritičan preduslov za korak 1: **moramo znati `internetMessageId` naših odlaznih poruka.** Zato se sve odlazne poruke šalju kao draft → send → čitanje ID-a (§8.6), a ne kroz `sendMail`.

## 8.6 Odlazni email — ograničenje Graph-a (rizik)

**Nalaz:** Microsoft Graph `internetMessageHeaders` dozvoljava postavljanje **samo custom `X-` headera** na poruci koju kreiramo. Standardni `In-Reply-To` i `References` **se ne mogu postaviti direktno.**

Posledica: da bi klijentov mail klijent pravilno thread-ovao naš odgovor, moramo koristiti Graph-ov `createReply` na **originalnoj poruci**, jer tada Exchange sam popunjava threading headere.

Predloženi tok:

```text
Odgovor na postojeću customer poruku:
  POST /users/{mbx}/messages/{originalGraphMessageId}/createReply
  → PATCH draft (body, toRecipients, ccRecipients, subject sa [IT011-...] tokenom,
                 internetMessageHeaders: [{ name: "X-IT011-Ticket", value: "IT011-2026-001247" },
                                          { name: "X-IT011-Message", value: "<uuid>" }])
  → POST /messages/{draftId}/send
  → GET Sent Items filtrirano po X-IT011-Message → internetMessageId
  → UPDATE ticket_messages SET internet_message_id_out = ..., delivery_status = 'SENT'

Acknowledgement (nova poruka klijentu):
  createReply na dolaznoj poruci (da se thread-uje kod klijenta)
  + header Auto-Submitted: auto-replied  ← nije X- header; vidi rizik ispod

Odgovor bez originalne poruke (manual ticket):
  POST /users/{mbx}/messages  (draft) → send → pročitaj ID
```

**Dva otvorena rizika koje treba potvrditi PoC-om (§8.9):**

1. Da li se `Auto-Submitted` može postaviti (nije `X-` header) — ako ne može, potrebna je druga zaštita od mail petlji (OQ-18).
2. `createReply` zahteva da **originalna poruka i dalje postoji u mailbox-u**. Ako se poruke arhiviraju/brišu, threading se lomi. Zato §8.8 predlaže da se poruke **ne premeštaju** iz Inbox-a.

→ **DEC-07**

## 8.7 Attachments

```text
hasAttachments = true
  → GET /messages/{id}/attachments?$select=id,name,contentType,size,isInline,contentId
  → za svaki:
      size ≤ 3 MB   → GET /attachments/{id}  (contentBytes, base64)
      size >  3 MB  → GET /attachments/{id}/$value  (stream)
  → stream direktno u QUARANTINE bucket (bez punjenja u memoriju)
  → red za malware scan (§10)
```

Posebni slučajevi:

- **inline slike (`isInline`, `contentId`)** — moraju se sačuvati i `cid:` reference prepisati u sanitizovanom HTML-u, inače su slike u tiketu polomljene;
- **`itemAttachment` (prosleđen `.eml`)** — nije binarni fajl; predlog: sačuvati kao `.eml` i ne pokušavati rekurzivno parsiranje u MVP-u;
- **limit ukupne veličine** — poruka sa 40 attachment-a mora imati gornju granicu (`08` §80).

## 8.8 Stanje poruke u mailbox-u

`08` §29 traži da mailbox ne bude paralelni workflow. Predlog:

- poruka **ostaje u Inbox-u** (da `createReply` nastavi da radi — §8.6);
- posle uspešne obrade: `isRead = true` + kategorija `IT011-Processed`;
- posle neuspešne obrade: kategorija `IT011-Failed` (vidljivo administratoru i iz Outlook-a);
- zaseban retention job kasnije premešta stare obrađene poruke, tek kada se potvrdi da threading to preživljava.

## 8.9 Predlog: Graph PoC pre M9

Preporučujem **vremenski ograničen spike (2–3 dana)** protiv staging mailbox-a, **pre** nego što M9 uđe u plan. Cilj je da se potvrde tačno tri stvari koje ne mogu da garantujem iz dokumentacije:

1. da li `createReply` + `PATCH` + `send` proizvodi ispravne `In-Reply-To`/`References` kod stvarnog klijenta (Outlook, Gmail, Thunderbird);
2. da li se `internetMessageId` poslate poruke pouzdano pronalazi u Sent Items preko custom `X-` headera;
3. kako se ponaša delta query kod velikog broja poruka i kod poruka premeštenih/obrisanih između dva poll-a.

Ako se (1) ili (2) ne potvrdi, threading model iz §8.5 se mora promeniti — bolje da se to sazna pre nego posle.

## 8.10 Failure handling (`05` §67)

```text
Ingestion greška:
  email_messages.processing_status = FAILED
  + failure_reason, retry_count, last_attempt_at
  + kategorija IT011-Failed u mailbox-u
  + vidljivo u admin UI-u „Failed Email Processing"
  + ručni Retry
  → deltaLink se NE pomera dok se ne odluči šta sa porukom

Slanje greška:
  ticket_messages.delivery_status = FAILED  (nikada SENT)
  + timeline stavka jasno FAILED (07 §35)
  + Retry dugme
  + alert ako je više uzastopnih neuspeha (08 §52)
```

Ključno pravilo iz `05` §67 i `08` §85: **poruka nikada ne nestaje tiho.**

---

# 9. Predlog BullMQ / Outbox / Retry modela

## 9.1 Zašto outbox uopšte

`08` §37: „Redis failure ne sme trajno izgubiti tiket."
`08` §84: eksplicitno traži transakcioni outbox ili ekvivalent.
`08` §83: ticket + poruka + email linkage moraju biti atomski.

Ako se BullMQ job doda **unutar** DB transakcije, a transakcija se rollback-uje, job ostaje u Redis-u i obrađuje nepostojeći podatak. Ako se doda **posle** commit-a, a proces padne između, job se nikada ne pojavi. Oba su realna gubitka podataka.

## 9.2 Predloženi model

```text
┌── HTTP request / ingest worker ──────────────────────┐
│  BEGIN                                               │
│    INSERT/UPDATE poslovni podaci                     │
│    INSERT INTO outbox_messages (...)   ← ista TX     │
│  COMMIT                                              │
└──────────────────────────────────────────────────────┘
                    │
                    ▼
┌── Outbox Dispatcher (worker, svakih 1–2 s) ──────────┐
│  SELECT ... FROM outbox_messages                     │
│    WHERE status='PENDING' AND available_at <= now()  │
│    ORDER BY created_at                               │
│    FOR UPDATE SKIP LOCKED  LIMIT 100                 │
│  → BullMQ.add(queue, payload, { jobId: outbox.id })  │
│  → UPDATE status='DISPATCHED'                        │
└──────────────────────────────────────────────────────┘
                    │
                    ▼
        BullMQ (Redis) → processor → status='COMPLETED' | 'FAILED'
```

`FOR UPDATE SKIP LOCKED` omogućava više dispatcher instanci bez duplikata.
`jobId = outbox.id` čini enqueue idempotentnim — ako dispatcher padne posle `add` a pre `UPDATE`, ponovni pokušaj je no-op.

## 9.3 Šta ide kroz outbox, a šta ne

| Kroz outbox (gubitak = poslovna šteta) | Direktan BullMQ enqueue (gubitak = prihvatljiv) |
|---|---|
| Odlazni customer email | Reindex search |
| Acknowledgement | Cache warm-up |
| SLA threshold notifikacije | Generisanje Excel export-a na zahtev |
| Notifikacije o dodeli / Critical tiketu | Cleanup temp fajlova |
| Contract expiry alerti | |
| Provider case notifikacije | |

## 9.4 Predložene tabele

```text
outbox_messages
  id                UUID PK
  aggregate_type    TEXT          'ticket' | 'contract' | 'user' ...
  aggregate_id      UUID
  message_type      TEXT          'ticket.reply.send' | 'ticket.ack.send' | ...
  payload           JSONB
  status            ENUM(PENDING, DISPATCHED, COMPLETED, FAILED, DEAD)
  attempts          INT DEFAULT 0
  max_attempts      INT DEFAULT 8
  available_at      TIMESTAMPTZ   backoff
  last_error        TEXT
  created_at        TIMESTAMPTZ
  completed_at      TIMESTAMPTZ

INDEX (status, available_at) WHERE status = 'PENDING'
```

Dopuna `ticket_messages` (rešava GAP-03):

```text
ticket_messages
  ... postojeća polja iz 05 §33 ...
  delivery_status         ENUM(NOT_APPLICABLE, PENDING, SENT, FAILED)
  internet_message_id_out TEXT      Message-ID naše poslate poruke
  graph_message_id_out    TEXT
  sent_at                 TIMESTAMPTZ
  failed_at               TIMESTAMPTZ
  failure_reason          TEXT
  retry_count             INT DEFAULT 0
  outbox_message_id       UUID
```

`delivery_status = NOT_APPLICABLE` za `INTERNAL_NOTE`, `SYSTEM_EVENT` i `CUSTOMER_INCOMING`.

**Predlog dodatne zaštite (SR-02):** DB `CHECK` constraint koji garantuje da samo `message_type = 'CUSTOMER_OUTGOING'` sme imati `delivery_status` različit od `NOT_APPLICABLE`. Time je „interna napomena ne može postati email" sprovedeno i na nivou baze, ne samo aplikacije.

## 9.5 Predložene queue-ove

| Queue | Concurrency | Retry | Napomena |
|---|---|---|---|
| `email-ingest` | 1 | 5×, exp. backoff 5s→5min | serijski da delta token ostane konzistentan |
| `email-send` | 3 | 8×, exp. backoff 10s→30min | rate-limit prema Graph throttling-u |
| `sla-evaluate` | 4 | 3× | vidi §9.6 |
| `notifications` | 5 | 5× | |
| `attachment-scan` | 2 | 3× | zavisi od kapaciteta ClamAV-a |
| `auto-close` | 1 | 3× | repeatable, na sat vremena |
| `contract-alerts` | 1 | 3× | repeatable, jednom dnevno |
| `maintenance` | 1 | — | vacuum health, cleanup, konzistentni sweep |

Sve „mrtve" poruke (`attempts > max_attempts`) → `status = DEAD` i ostaju u tabeli, vidljive u admin UI-u (`08` §40). **Ne brišu se.**

## 9.6 SLA engine — hibridni model

Čist polling („svakih 60 s prođi kroz sve otvorene tikete") ne skalira i troši resurse. Čist per-ticket timer ne preživljava pause/resume.

Predlog:

```text
ticket_sla_state          (jedan red po tiketu po targetu)
  ticket_id
  target_type       ENUM(FIRST_RESPONSE, RESOLUTION)
  policy_id, target_id
  started_at
  deadline_at                     izračunato kroz kalendar
  paused_at, total_paused_minutes
  state             ENUM(RUNNING, PAUSED, MET, BREACHED, CANCELLED)

ticket_sla_events         (istorija + dedup)
  ticket_id, target_type, threshold_percent, fired_at
  UNIQUE (ticket_id, target_type, threshold_percent)   ← 05 §63: bez duplog upozorenja
```

Mehanizam:

1. Pri svakoj promeni koja utiče na SLA (kreiranje, status, priority, first response, pause/resume) → **rekalkulacija** `deadline_at` i zakazivanje **delayed BullMQ job-ova** za pragove 50/75/90/100%;
2. **Safety-net sweep** svakih 5 minuta hvata tikete čiji je `deadline_at` prošao a event nije ispaljen (pokriva restart Redis-a i izgubljene delayed job-ove);
3. `UNIQUE` constraint na `ticket_sla_events` je poslednja linija odbrane protiv duple notifikacije — čak i ako oba mehanizma ispale isti prag.

`08` §50 traži monitoring: worker izlaže `it011_sla_last_successful_cycle_timestamp` gauge; ako zastari, alarm.

## 9.7 Graceful shutdown (`08` §107)

```text
SIGTERM → worker prestaje da uzima nove job-ove
        → čeka aktivne job-ove do timeout-a (predlog 30 s)
        → zatvara Redis/DB konekcije
        → exit 0
```

Job-ovi koji ne stignu ostaju u Redis-u i biće preuzeti; kombinovano sa outbox-om, ništa se ne gubi.

---

# 10. Predlog file / object storage i malware scanning modela

## 10.1 Storage apstrakcija

Jedan `StoragePort` iznad AWS SDK v3 `S3Client` (MinIO je S3-kompatibilan). Nema MinIO-specifičnog koda u domenskim modulima — kasniji prelazak na Azure Blob ili S3 je promena adaptera.

Bucket-i po okruženju (`09` §27) plus podela po nameni:

```text
it011-crm-{env}-quarantine     privremeno, pre skeniranja, TTL 7 dana
it011-crm-{env}-documents      odobreni fajlovi
it011-crm-{env}-blocked        karantin za BLOCKED, ne briše se odmah (08 §20, 10 §36)
```

Storage key predlog (bez korisničkog imena fajla u putanji — sprečava path traversal):

```text
{entity_type}/{yyyy}/{mm}/{document_uuid}
```

Originalno ime se čuva **samo** u `documents.original_filename` i vraća se kao `Content-Disposition` na download-u, uz sanitizaciju.

## 10.2 Upload pipeline (`08` §20)

```text
Upload / email attachment
   ↓
Stream → quarantine bucket        (nikada ceo fajl u memoriju)
   ↓
Validacija:
   - veličina ≤ limit (konfigurabilno, 08 §80)
   - extension protiv deny liste
   - deklarisan MIME
   - stvarni magic bytes (file-type) — mora se slagati sa extension-om (08 §21)
   - SHA-256 checksum
   ↓
documents.scan_status = PENDING
   ↓
attachment-scan queue → ClamAV
   ↓
CLEAN   → copy u documents bucket, obriši iz quarantine, scan_status = CLEAN
BLOCKED → premesti u blocked bucket, scan_status = BLOCKED, alert (08 §52)
FAILED  → ostaje u quarantine, scan_status = FAILED, retry, alert
          FAILED se NIKADA ne tretira kao CLEAN (08 §23, 10 §36)
```

## 10.3 Download — predlog: streaming kroz API, ne presigned URL

| | Streaming kroz API | Presigned URL |
|---|---|---|
| Permission provera u trenutku pristupa | Da | Ne — URL važi i posle oduzimanja prava |
| Audit svakog pristupa | Lako | Teško |
| Curenje URL-a | Nije relevantno | URL u istoriji/logu/chat-u = pristup fajlu |
| Opterećenje API-ja | Postoji | Nema |

Za interni alat sa umerenim volumenom, **streaming kroz API** je ispravan default: permission check i audit se dešavaju pri svakom pristupu, što je direktno traženo u `08` §24 („korisniku se generiše kontrolisan download").

Presigned URL-ove ostaviti kao kasniju optimizaciju za velike fajlove, sa TTL ≤ 60 s i tek nakon permission provere. → **DEC-08**

Obavezno: download endpoint proverava dozvolu **preko povezanog entiteta** iz `document_links`, ne samo postojanje dokumenta (**SR-06**).

## 10.4 Malware scanning

Predlog: **ClamAV** kao container (`clamav/clamav`), `clamd` preko TCP, `INSTREAM` skeniranje.

Operativne implikacije koje treba znati unapred:

- RAM: `clamd` sa punom bazom potpisa troši ~1.5–2 GB — mora ući u sizing (§12.4);
- `freshclam` ažurira potpise; ako baza zastari, to je alarm (`08` §52 pominje „malware scanner unavailable");
- `StreamMaxLength` mora biti ≥ maksimalna dozvoljena veličina attachment-a;
- ClamAV nije zamena za Defender/EOP (`05` §75) — on je druga linija, ne jedina.

Testiranje: **EICAR** test fajl u CI-ju potvrđuje da pipeline stvarno blokira (`10` §36).

Ako se odluči da scanning nije MVP obavezan (OQ-23 / `08` §115), predlog je da se `scan_status` kolona i `PENDING/BLOCKED` UI stanja **ipak implementiraju** — tada `scan_status` odmah ide na `CLEAN` sa `scan_engine = 'none'`, a rizik je formalno prihvaćen i dokumentovan. Naknadno uključivanje scanner-a je tada samo konfiguracija, ne refactor.

## 10.5 Rizični tipovi fajlova (`08` §22)

Konkretan predlog polazne deny liste (traži potvrdu — poslovna odluka):

```text
exe com scr bat cmd pif msi msp cpl
ps1 psm1 vbs vbe js jse wsf wsh hta
jar reg lnk url scf
iso img vhd vhdx
dll sys drv
```

Posebna politika za macro-enabled Office (`docm xlsm pptm`) — realno se pojavljuju u legitimnoj komunikaciji, ali su rizični. Opcije: blokirati / dozvoliti uz upozorenje / dozvoliti samo posle skeniranja. → **DEC-18**

Arhive (`zip 7z rar`): predlog da se skeniraju rekurzivno sa limitom dubine i raspakovanog obima (zaštita od zip bombe — **SR-11**).

---

# 11. Predlog minimalnog monitoring / logging stack-a

`08` §54 eksplicitno traži da Claude Code predloži minimalni set i da se ne uvodi nepotrebno kompleksan observability stack.

## 11.1 Logging

- **pino** (structured JSON) u API i worker-u — najbrži Node logger, direktno JSON;
- svaki log red nosi `request_id` (AsyncLocalStorage), `user_id` gde postoji, `module`;
- **obavezna redakcija** (`08` §45): `pino` `redact` lista za `authorization`, `cookie`, `set-cookie`, `password`, `client_secret`, `access_token`, `refresh_token`, `*.contentBytes`;
- email body i sadržaj attachment-a se **ne logu** (`08` §45);
- log level po okruženju: `debug` dev, `info` staging/prod.

Jasno razdvojiti (`08` §44): **application log ≠ audit log**. Audit je poslovni zapis u `audit_logs` tabeli sa svojim retention-om i svojim UI-jem.

## 11.2 Predloženi stack — dve varijante

### Varijanta A — „minimalna" (preporuka za go-live)

```text
Docker json-file driver + log rotation      →  logovi na disku
Prometheus  (scrape /metrics sa api, worker, postgres_exporter, redis_exporter, node_exporter)
Grafana     (3–4 dashboard-a)
Alertmanager → email na IT011 adresu
Uptime Kuma → blackbox provera portala spolja + SSL expiry (08 §52)
```

Resursi: ~1.5 GB RAM ukupno. Nema log agregacije — `docker logs` + `grep` za MVP.

### Varijanta B — „+ centralizovani logovi"

Varijanta A + **Loki** + **Promtail**. Dodaje ~1 GB RAM i disk za log retention, ali daje pretragu logova po `request_id`-u kroz sve servise — što je značajna razlika pri debug-ovanju Graph problema.

**Preporuka:** Varijanta A za M0–M8, **Varijanta B pre M9 (Email-to-Ticket)**. Bez centralizovanih logova, dijagnostika threading problema u produkciji je mučna. → **DEC-09**

## 11.3 Metrike koje se ne dobijaju „iz kutije"

Standardni exporteri pokrivaju CPU/RAM/disk/DB. Ali `08` §49–50 traže **poslovne** metrike koje moramo eksplicitno izložiti iz aplikacije:

```text
it011_graph_last_successful_ingestion_timestamp   gauge   ← 08 §49
it011_graph_ingestion_failures_total              counter
it011_graph_auth_failures_total                   counter
it011_email_outbound_failures_total               counter
it011_email_last_successful_send_timestamp        gauge
it011_outbox_pending_count                        gauge
it011_outbox_dead_count                           gauge   ← alert > 0
it011_sla_last_successful_cycle_timestamp         gauge   ← 08 §50
it011_sla_breached_open_total                     gauge
it011_jobs_failed_total{queue}                    counter
it011_attachment_scan_failed_total                counter
it011_backup_last_success_timestamp               gauge   ← 08 §52
it011_permission_denied_total{permission}         counter ← 08 §86
```

`it011_graph_last_successful_ingestion_timestamp` je najvažnija metrika u sistemu: bez nje email ingestion može tiho stati, što je eksplicitno naveden neprihvatljiv scenario (`08` §117).

## 11.4 Predložena alert pravila

| Alert | Uslov | Severity |
|---|---|---|
| Portal nedostupan | blackbox fail 2 min | CRITICAL |
| API `/health/ready` fail | 2 min | CRITICAL |
| PostgreSQL down | 1 min | CRITICAL |
| Graph ingestion zastao | `now - last_ingestion > 15 min` **i** feature flag uključen | CRITICAL |
| SLA worker zastao | `now - last_cycle > 15 min` | CRITICAL |
| Backup nije uspeo | `now - last_backup > 26 h` | CRITICAL |
| Disk > 85% | 10 min | WARNING |
| Disk > 93% | 5 min | CRITICAL |
| `outbox_dead_count > 0` | odmah | WARNING |
| Outbound email failures | > 3 u 15 min | WARNING |
| ClamAV nedostupan | 5 min | WARNING (CRITICAL ako blokira upload) |
| TLS ističe < 14 dana | dnevno | WARNING |
| Redis down | 2 min | WARNING (aplikacija radi degradirano) |

`08` §53 definiše INFO/WARNING/CRITICAL — gornja tabela to poštuje.

## 11.5 Health endpoints (`08` §48)

```text
GET /health/live    proces radi                          → nikad ne proverava zavisnosti
GET /health/ready   DB ping + Redis ping + storage ping  → koristi ga reverse proxy/deploy
GET /health/deep    + Graph token + ClamAV + poslednji SLA ciklus  → autentifikovan, admin
```

`live` ne sme da proverava zavisnosti — inače pad Redis-a restartuje zdrav API container.

---

# 12. Predlog deployment topologije

## 12.1 Reverse proxy

| Kandidat | Za | Protiv |
|---|---|---|
| **Caddy** | Automatski ACME (HTTP-01 i DNS-01), najkraća konfiguracija, sane defaults za security headere | Manje raširen u enterprise okruženjima |
| Nginx | Svi ga znaju, maksimalna kontrola | TLS renewal ručno / certbot; verbozna konfiguracija |
| Traefik | Docker-native discovery | Kompleksnija konfiguracija nego što nam treba |

**Preporuka: Caddy.** Presudno: ako portal bude interno dostupan (OQ-21), ACME **DNS-01** challenge i dalje radi za `portal.it011.com` bez izlaganja porta 80 Internetu — Caddy to podržava out-of-the-box, dok kod Nginx+certbot to traži dodatnu konfiguraciju.

Ako IT011 ops tim već standardno koristi Nginx, izbor Nginx-a je potpuno prihvatljiv. → **DEC-10**

## 12.2 Predložene servise

```text
docker compose (production)

  proxy         Caddy            :80 :443    → jedini izložen port
  web           Next.js          interno
  api           NestJS http      interno
  worker        NestJS worker    interno  (isti image kao api)
  migrator      one-shot job     interno  (profile: migrate)
  postgres      PostgreSQL 17    interno  (named volume)
  redis         Redis 7          interno  (AOF everysec, requirepass)
  minio         MinIO            interno  (console NIJE izložena — 08 §24)
  clamav        ClamAV           interno
  backup        pgBackRest       interno  (vidi §12.5)

  prometheus / grafana / alertmanager / loki   interno, dostupno kroz proxy
                                               iza Entra auth ili samo iz VPN-a
```

Sve osim `proxy` je na internoj Docker mreži bez port mapiranja na host (`08` §3, §78).

## 12.3 Docker principi (`08` §66)

- multi-stage build, `node:22-alpine` runtime;
- `USER node`, ne root;
- `read_only: true` + `tmpfs` za `/tmp` gde je izvodljivo;
- **secrets se ne bake-uju u image** — dolaze kroz env/Docker secrets u runtime-u;
- `HEALTHCHECK` u svakom aplikativnom servisu;
- `deploy.resources.limits` na svakom servisu (`08` §108) — sprečava da ClamAV ili runaway query obore host;
- pinovane verzije image-a (ne `:latest`);
- `.dockerignore` obavezno isključuje `.env*`, `docs/`, `.git/`.

## 12.4 Sizing — procena (traži validaciju)

Ovo je **procena** na osnovu komponenti, ne merenje.

| Okruženje | vCPU | RAM | Disk | Napomena |
|---|---|---|---|---|
| Production | 8 | 32 GB | 250 GB SSD | ClamAV ~2 GB, Postgres ~6–8 GB shared+cache, 3 Node procesa ~2 GB, MinIO ~1 GB, monitoring ~2.5 GB |
| Staging | 4 | 16 GB | 100 GB | |
| Development | — | — | — | developer laptop, `docker compose up` |

Rast diska treba pratiti (`08` §109): attachment-i i `ticket_messages.body_html` su dominantni faktori. Bez retention politike (OQ-24) rast je neograničen.

## 12.5 Backup — predlog

Zavisi od OQ-22 (RPO). Dve varijante:

### Ako je prihvatljiv RPO ~24 h

```text
pg_dump -Fc  dnevno → lokalni disk → rsync/restic na off-host repozitorijum
mc mirror    MinIO buckets → isti off-host repozitorijum
```

Jednostavno, ali `08` §60 eksplicitno kaže: „RPO: 24h nije idealan za Ticketing."

### Ako se traži RPO < 1 h (preporuka)

```text
pgBackRest:
  - full backup nedeljno
  - incremental dnevno
  - kontinuirano WAL arhiviranje → PITR na proizvoljan trenutak
  - retencija prema 08 §59 (daily 14–30, weekly 8–12, monthly 12)
  - --repo-cipher-type=aes-256-cbc  (08 §91: enkriptovan backup)
  - restore verifikacija automatizovana

MinIO:
  - versioning uključen
  - object lock / WORM na backup bucket-u  (08 §92: zaštita od ransomware-a)
  - replikacija na off-host MinIO ili restic na odvojenu infrastrukturu
```

Ključno iz `08` §92: backup kopija koju production credential **ne može da obriše**. To znači zasebne kredencijale za backup repozitorijum i, ako je moguće, object lock. → **DEC-11**

Restore test (`08` §61) mora biti **automatizovan i zakazan**, sa metrikom `it011_backup_last_restore_test_timestamp`. „Backup nije pouzdan dok restore nije testiran" je direktan citat iz dokumentacije.

## 12.6 Deployment procedura (`09` §19)

```text
1. Provera: da li postoji sinoćni uspešan backup?           ← blokira ako ne
2. Build + tag image-a (git SHA + semver)
3. Push u registry (predlog: privatni GHCR ili lokalni registry)
4. Na hostu: docker compose pull
5. Pokreni migrator container   → izlazi 0 ili deployment staje
6. Restart api + worker
7. Restart web
8. Health check /health/ready   → rollback ako fail
9. Smoke test (09 §20)
10. Uključi planirane feature flag-ove
11. Pojačan monitoring (hypercare — 09 §35)
```

`09` §23 je jasan: **AI agent ne pokreće production deploy.** Sve gore je skripta koju pokreće ovlašćena osoba.

## 12.7 CI/CD (`09` §30)

```text
Pull request:
  install → lint → typecheck → unit → prisma migrate diff --exit-code
  → integration (Testcontainers: Postgres + Redis) → build

Merge u main:
  gore + build image → push u registry → auto-deploy na STAGING

Production:
  ručni approval gate → tag → deploy skripta
```

Dodatno u CI (`08` §113): `pnpm audit` (dependency vulnerabilities), secret scanning (gitleaks), image scanning (Trivy). Nalaz visoke ozbiljnosti blokira merge.

---

# 13. Security rizici

Ozbiljnost: **KRITIČAN** = može dovesti do curenja podataka ili gubitka poslovnih podataka.

## 13.1 Kritični

### SR-01 — Graph aplikaciona dozvola daje pristup celom tenantu
`Mail.ReadWrite` / `Mail.Send` (Application) po default-u važe za **svaki mailbox u IT011 tenantu**, ne samo za `tickets@it011.com`. Kompromitovan credential = pristup celoj pošti firme.
**Mitigacija:** obavezna Exchange `ApplicationAccessPolicy` sa `RestrictAccess` na security grupu koja sadrži samo taj mailbox; verifikacija `Test-ApplicationAccessPolicy` pre go-live-a; certificate-based credential umesto client secret-a (`08` §27); rotacija; alert na `Graph auth failure`.
**Status:** nije pomenuto ni u jednom dokumentu.

### SR-02 — Internal Note može postati customer email
`11` §2 zaključava „Internal Note nikada ne ide klijentu". `10` §55 klasifikuje ovo kao BLOCKER.
**Mitigacija u 4 sloja:**
1. odvojeni endpoint-i i odvojene dozvole (`03` §20);
2. `ticket_messages.message_type` je **immutable** posle insert-a (DB trigger ili `REVOKE UPDATE` na koloni);
3. outbox dispatcher **odbija** poruku čiji `message_type != CUSTOMER_OUTGOING`;
4. DB `CHECK` constraint iz §9.4;
5. regression test (`10` §19) u obaveznoj suite.

### SR-03 — Finance podaci mogu iscuriti kroz „zaboravljeni select"
Najveći praktični rizik: ORM vraća punu tabelu, DTO mapper propusti polje, ili se dodaje novo finansijsko polje i zaboravi u filteru.
**Mitigacija:** eksplicitan `select` po permission profilu (§6.3); zabrana vraćanja Prisma objekta direktno iz kontrolera; **isti** serialization sloj za API, Excel export i reporting (`08` §101); automatski test koji za svaku rolu iz `10` §5 poziva sve read endpoint-e i tvrdi da response JSON ne sadrži nijedan ključ iz finansijske deny liste. Ovaj test mora da pukne kada neko doda novo finansijsko polje.

### SR-04 — System Administrator može sam sebi dodeliti finance/HR prava
`03` §4 kaže da SysAdmin ne dobija automatski finance/HR pristup. Ali SysAdmin ima `admin.roles.manage` — može izmeniti sopstvenu rolu i dobiti ga za 10 sekundi. Kontrola je organizaciona, ne tehnička.
**Mitigacija (predlog, traži odluku):** izmena sopstvenih rola/dozvola je zabranjena (korisnik ne može menjati svoj `user_roles`); svaka izmena finance/HR dozvola generiše **CRITICAL security alert** ka Management-u (`08` §86); audit zapis je nepromenljiv (`08` §43). Puni break-glass model je post-MVP (`03` §33). → **DEC-17**

### SR-05 — Ticket ID u Subject-u omogućava ubacivanje u tuđi tiket
Format je predvidiv (`IT011-2026-NNNNNN`). Svako ko pošalje mail na `tickets@it011.com` sa tim tokenom u Subject-u dodaje poruku u tuđi tiket. Gore: operater može odgovoriti na tu poruku, a odgovor sadrži kontekst drugog klijenta.
**Mitigacija:** Subject-token match prihvatiti samo ako je pošiljalac učesnik tog tiketa (contact tiketa, u CC listi, ili poznat kontakt iste firme); inače tretirati kao nov tiket sa `Triage Required` i vidljivim upozorenjem. Vidi OQ-19 → **DEC-12**
**Status:** nije adresirano u `05` §10.

### SR-06 — IDOR na dokumentima kroz polimorfnu relaciju
`document_links` (`04` §32) nema FK. Ako download endpoint proverava samo „postoji li dokument", korisnik sa validnim UUID-om dobija bilo koji fajl — uključujući ugovor sa MRC vrednostima.
**Mitigacija:** download **uvek** razrešava dozvolu preko povezanog entiteta iz `document_links` (`crm.company.view` za company dokument, `contract.document.view` za ugovor, `ticket.view` + scope za attachment tiketa). Dokument bez validnog link zapisa se ne servira. Test iz `10` §15 („direktni API pozivi van dozvoljenog scope-a") mora pokriti i ovo.

## 13.2 Visoki

### SR-07 — XSS kroz HTML email body
`08` §18–19 to prepoznaje. Konkretan predlog implementacije:
- sanitizacija **na serveru pri ingestion-u** (`sanitize-html` ili DOMPurify u jsdom), sa čuvanjem i sirovog HTML-a odvojeno za „View Original";
- render sanitizovanog sadržaja u **sandboxed iframe** (`sandbox="allow-same-origin"` bez `allow-scripts`) sa `srcdoc`;
- CSP zabranjuje `script-src` i `frame-src` unutar tog konteksta;
- **remote slike blokirane po default-u** (tracking pixel; `08` §19), sa dugmetom „Prikaži slike";
- `<base>`, `<meta http-equiv>`, `<form>`, `<object>`, `<embed>`, event handleri, `javascript:` URL-ovi — uklonjeni;
- `cid:` reference prepisati na naš kontrolisani attachment endpoint.
„View Original" nikada ne renderuje sirov HTML u istom origin-u.

### SR-08 — Mail petlja kroz acknowledgement
Vidi OQ-18. Out-of-office ili tuđi ticketing sistem može ući u beskonačnu razmenu sa našim acknowledgement-om. Rezultat: stotine tiketa i potencijalno blokiran mailbox.
**Status:** nije adresirano ni u jednom dokumentu. Mitigacija predložena u OQ-18.

### SR-09 — Spoofovan `From` vodi ka pogrešnoj atribuciji firme
`08` §30 to prepoznaje: „Ne verovati automatski `From` adresi." Praktična posledica koju treba ugraditi: **acknowledgement ne sme sadržati nikakav podatak o klijentu** osim broja tiketa — što se poklapa sa `01` §19. Odgovor operatera ide na adresu iz originalne poruke, ne na „adresu kontakta koji je matchovan".

### SR-10 — Excel/CSV formula injection
Export (`06` §42) sa vrednošću koja počinje sa `=`, `+`, `-` ili `@` izvršava se kao formula pri otvaranju u Excel-u. Podaci dolaze iz email body-ja i CRM notes polja — dakle iz nepouzdanog izvora.
**Mitigacija:** prefiksovati takve ćelije apostrofom ili forsirati text format; koristiti `exceljs` sa eksplicitnim tipom ćelije umesto sirovog CSV-a.
**Status:** nije pomenuto ni u jednom dokumentu.

### SR-11 — Zip bomba / oversized attachment
Rekurzivno skeniranje arhiva bez limita može iscrpiti disk ili RAM.
**Mitigacija:** ClamAV `MaxScanSize`, `MaxFileSize`, `MaxRecursion`, `MaxFiles`; limit veličine pre skeniranja; resource limit na ClamAV containeru.

### SR-12 — Secrets u logovima
`08` §45. Mitigacija u §11.1 (pino redact). Dodatno: gitleaks u CI-ju (`08` §113) i pravilo da se Graph odgovori nikada ne logu u celini (sadrže `contentBytes`).

## 13.3 Srednji

| ID | Rizik | Mitigacija |
|---|---|---|
| SR-13 | CSRF na state-changing rutama | `SameSite=Lax` + double-submit token (§7.4); `08` §16 |
| SR-14 | Redis bez autentikacije | `requirepass`, samo interna mreža, bez port mapiranja (`08` §37) |
| SR-15 | MinIO console izložena | Konzola se ne mapira na host (`08` §24) |
| SR-16 | Mass assignment na update endpoint-ima | `whitelist: true, forbidNonWhitelisted: true` u `ValidationPipe`; nikada `data: req.body` u Prisma pozivu |
| SR-17 | Skupi search query obara bazu | `statement_timeout` na `it011_app` roli; rate limiting na search (`08` §32); paginacija sa max limitom |
| SR-18 | Audit log izmenjiv | `REVOKE UPDATE, DELETE ON audit_logs FROM it011_app` (§6.4); `08` §43 |
| SR-19 | Path traversal kroz filename | Storage key ne sadrži korisnički filename (§10.1); sanitizacija `Content-Disposition` |
| SR-20 | Supply chain (npm) | Lockfile, `pnpm audit` u CI, bez auto-major-upgrade-a (`08` §67, §69) |
| SR-21 | Session fixation | Rotacija session ID-a posle uspešnog login-a (`08` §12) |
| SR-22 | Enumeracija tiketa po ticket_number | Scope filter na `ticket.view`; rate limit; audit denied pristupa (`08` §86) |
| SR-23 | Neograničen rast PII u email body-jima | Blokira OQ-24 (retention politika) |

## 13.4 Šta dokumentacija dobro pokriva

Radi poštenja: `08` je nadprosečno temeljan dokument. Već pokriva least privilege, deny by default, backend enforcement, HTTPS-only, secrets management, attachment pipeline, audit immutability, backup deletion protection, incident runbook-e i production readiness checkliste. Rizici SR-01, SR-05, SR-08 i SR-10 su jedini **koji uopšte nisu pomenuti**; ostali su prepoznati u dokumentaciji, a ovde su samo konkretizovani.

---

# 14. Mapiranje dokumentovanih faza u development milestone-e

## 14.1 Razrešenje CD-10

`06` §68 ima 16 faza, `11` §9 ima 14 milestone-a. Predloženo mapiranje:

| Milestone (`11` §9) | Faza (`06` §68) | Naziv | Ključni acceptance |
|---|---|---|---|
| **M0** | Phase 0 | Bootstrap | `docker compose up` diže sve; health check-ovi rade (`06` §7) |
| **M1** | Phase 1 | Auth / RBAC | Korisnik bez dozvole dobija 403 i na direktan API poziv (`06` §10) |
| **M2** | Phase 2 | Company / Location / Contact | CRM E2E do kontakta (`10` §8) |
| **M3** | Phase 3 | Contracts / Services / Providers | Finance segregation test prolazi (`06` §15) |
| **M4** | Phase 4 | Technical Data / Assets | ISP i M365 šema rade; Circuit ID pretraživ |
| **M5** | Phase 5 | Client 360 | Tabovi lazy-load; Tickets tab je placeholder (`06` §18) |
| **M6** | Phase 6 | Manual Ticketing | Manual Ticket E2E (`10` §13) |
| **M7** | Phase 7 | SLA Engine | Cela SLA matrica iz `10` §29 prolazi |
| **M8** | Phase 8 | Ticketing UI | UI/UX acceptance iz `07` §78 |
| **M9** | Phase 9 | Graph Email-to-Ticket | Threading; duplicate event; failed send (`10` §22–24) |
| **M10** | Phase 10 | Provider Case | `10` §34 |
| **M11** | Phase 11 **+** Phase 12 | Events / Contract Alerts **+** Notifications | Contract expiry alert; SLA notifikacije bez duplikata |
| **M12** | Phase 13 **+** Phase 14 | Reports / Dashboard **+** Global Search | Export poštuje permissions (`10` §39); search po `10` §38 |
| **M13** | Phase 15 | Hardening / UAT / Go-Live | `10` §59 sign-off lista |

Dva milestone-a (M11, M12) svaki pokrivaju po dve faze. To je konzistentno sa oba dokumenta.

## 14.2 Kritični put i zavisnosti

```text
M0 ──► M1 ──► M2 ──► M3 ──► M4 ──► M5
                      │
                      └──► M6 ──► M7 ──► M8 ──► M9 ──► M10
                                                 │
                                   M11 ◄─────────┘
                                    │
                                   M12 ──► M13
```

Napomene:

- **M6 zavisi od M3, ne od M5.** Manual Ticketing traži Company/Contact/Location/CustomerService, ali ne traži Client 360 UI. M5 i M6 mogu ići paralelno ako ima kapaciteta.
- **M7 mora doći posle M6.** `06` §24: „SLA implementirati nakon stabilnog Ticket workflow-a."
- **M9 mora doći posle M8.** `06` §30 daje razlog: ako je osnovni Ticketing nestabilan, ne razlikuje se business bug od integration bug-a.
- **Graph PoC (§8.9) treba uraditi tokom M6/M7**, ne na početku M9 — da se rizik iz §8.6 otkrije rano.

## 14.3 Dodatni tehnički zadaci koji nemaju svoju fazu

Ovi zadaci proizlaze iz dokumentacije ali nisu eksplicitno raspoređeni u faze:

| Zadatak | Predložen milestone | Izvor |
|---|---|---|
| Transakcioni outbox infrastruktura | M6 (prvi pravi korisnik je ticket notifikacija) | `08` §84 |
| Malware scanning pipeline | M6 (attachments ulaze sa manual tiketom) | `08` §20 |
| Monitoring Varijanta A | M0 | `08` §47 |
| Monitoring Varijanta B (Loki) | pre M9 | §11.2 |
| Backup + prvi restore test | **pre prvog production go-live-a (talas 1 iz `09` §34)** | `08` §61 |
| i18n infrastruktura (sr/en) | M0/M1 (kasnije je retrofit skup) | `07` §59 |
| Design system paket | M2 (paralelno sa Claude Design) | `06` §12–13 |
| Graph PoC spike | M6–M7 | §8.9 |
| Seed podaci (role, permissions, queues, kategorije) | M1 i M6 | `09` §18 |

## 14.4 Napomena o go-live talasima

`09` §34 definiše 4 talasa. Bitno: **Wave 1 (CRM Core) ide u produkciju već posle M5**, ne posle M13. To znači da backup, restore test, monitoring i security hardening moraju biti gotovi **pre M6**, a ne u M13 kako fazna lista sugeriše.

Ovo je nesklad između `06` §68 (hardening je Phase 15) i `09` §34 (produkcija počinje mnogo ranije). Predlog: `08` §115/§116 checkliste se primenjuju na **svaki** go-live talas, a M13 je finalna verifikacija, ne prva. → traži potvrdu.

---

# 15. Odluke koje zahtevaju eksplicitno odobrenje pre coding-a

## 15.1 Blokira Phase 0 (M0)

| ID | Odluka | Preporuka | Zašto sada |
|---|---|---|---|
| **DEC-01** | ORM | **Prisma** | Određuje `packages/db` i svaku migraciju |
| **DEC-02** | Worker: zaseban entrypoint u `apps/api` vs `apps/worker` | **Zaseban entrypoint, jedan image** | Određuje repo strukturu (rešava CD-03) |
| **DEC-03** | Topologija: same-origin `portal.it011.com` sa `/api/*` proxy | **Same-origin** | Određuje Entra redirect URI, CORS, CSRF (rešava CD-12) |
| **DEC-04** | Session model | **Server-side session u Postgresu + HttpOnly cookie** | Određuje auth modul i offboarding flow |
| **DEC-10** | Reverse proxy | **Caddy** | Ulazi u `infrastructure/proxy` u Phase 0 |
| **DEC-09** | Monitoring stack | **Varijanta A sada, B pre M9** | Health/metrics endpoint-i se prave u Phase 0 |
| **DEC-15** | Zaključati permission namespace | Uskladiti `02` §7 sa `03` §14 | Seed i `packages/contracts` (rešava CD-02) |
| **OQ-21** | Portal: interni / VPN / javni | — traži poslovnu odluku | Blokira Entra konfiguraciju i Graph ingestion model |
| **OQ-26** | Default timezone | — | Ulazi u `.env.example` i SLA kalendar |

## 15.2 Blokira M1 (Auth / RBAC)

| ID | Odluka | Preporuka |
|---|---|---|
| **DEC-13** | Da li su customer finance i provider cost odvojene dozvole (CD-05 / OQ-03) | Odvojiti: `*.finance.customer.view` i `*.finance.provider.view` |
| **DEC-17** | SysAdmin ne može menjati sopstvene role + alert na finance/HR grant (SR-04) | Usvojiti |
| **GAP-06 / OQ-28** | Kako Sales vidi „svoje klijente" | Dodati `companies.account_manager_user_id` + scope `OWNED_COMPANIES` |
| **GAP-07 / DEC-20** | Export permissions | Export koristi isti read permission i isti serializer |
| **GAP-08** | `document.*` permissions | Dodati u namespace |

## 15.3 Blokira M3 (Contracts / Services)

| ID | Odluka |
|---|---|
| **OQ-01** | Da li je `customer_services.contract_id` nullable |
| **OQ-02** | Ponašanje pri obnovi ugovora |
| **OQ-09** | Marža kod različitih valuta |
| **OQ-10** | Implementacija `include_future_locations = false` |
| **OQ-11** | Da li se validira da su CS lokacije podskup ugovorenih |
| **GAP-04** | `sla_policy_id` na `companies` i `contracts` |

## 15.4 Blokira M6 (Manual Ticketing)

| ID | Odluka | Preporuka |
|---|---|---|
| **DEC-08** | Attachment download: streaming vs presigned | **Streaming kroz API** |
| **DEC-14 / CD-07** | Time tracking u MVP-u ili ne | — poslovna odluka |
| **DEC-16 / CD-01** | Tačna lista ticket kategorija (`HOSTING`?) | Usvojiti listu iz `05` §17 |
| **DEC-18** | Deny lista tipova fajlova + politika za macro-enabled Office | — poslovna odluka |
| **DEC-19 / GAP-01** | Model za attachment-e poruka | Proširiti `document_links` sa `TICKET_MESSAGE` |
| **OQ-12** | Reset ticket numeracije po godini | — |
| **OQ-23** | Da li je malware scanning blokirajući u MVP-u | Implementirati pipeline, uključivanje je flag |
| **SR-02** | Immutable `message_type` + CHECK constraint | Usvojiti |

## 15.5 Blokira M7 (SLA)

| ID | Odluka |
|---|---|
| **GAP-05** | Potvrda čitanja SLA hijerarhije (policy razrešavanje + target selekcija) |
| **OQ-13** | Šta se dešava sa deadline-om pri promeni Priority-ja |
| **OQ-14** | SLA za tiket bez firme |
| **OQ-15** | Da li SLA važi za `INTERNAL_TASK` |
| **OQ-16** | Ko označava reopen kao „novi problem" |
| **OQ-17** | Auto-close za `INTERNAL_TASK` |
| **OQ-25** | Ko održava listu praznika |

## 15.6 Blokira M9 (Email-to-Ticket)

| ID | Odluka | Preporuka |
|---|---|---|
| **DEC-05** | Delta polling vs webhook | **Delta polling** (zavisi od OQ-21) |
| **DEC-06** | Graph dozvole + obavezna `ApplicationAccessPolicy` (SR-01) | Usvojiti kao obavezan preduslov |
| **DEC-07** | Odlazni email preko `createReply` + draft/send (§8.6) | Usvojiti, uz PoC iz §8.9 |
| **DEC-12 / OQ-19** | Subject-token match samo za autorizovanog pošiljaoca (SR-05) | Usvojiti |
| **OQ-18** | Politika za auto-reply / OOO / bounce (SR-08) | Usvojiti predlog iz OQ-18 |
| **OQ-04** | Da li `companies.general_email` učestvuje u matching-u | — |
| **OQ-05** | Ponašanje kod višestrukog contact match-a | Triage, bez auto-dodele |
| **OQ-08** | Semantika `is_authorized_ticket_contact` | — |
| **SR-10** | Escaping formula injection u export-u | Usvojiti |

## 15.7 Blokira prvi production go-live

| ID | Odluka |
|---|---|
| **DEC-11 / OQ-22** | RPO/RTO vrednosti i backup alat (pgBackRest + PITR vs dnevni dump) |
| **OQ-24** | Retention politika za tikete, email poruke, attachment-e, audit, logove |
| **§14.4** | Potvrda da se `08` §115/§116 checkliste primenjuju na **svaki** go-live talas |
| **OQ-27** | Da li postoji podatak za migraciju i u kom formatu |

---

# 16. Sažetak i predložen sledeći korak

## 16.1 Zaključak review-a

Dokumentacija 01–11 je **neuobičajeno kompletna** za ovu fazu projekta. Poslovni model je konzistentan, granice sistema su jasne, security zahtevi su ozbiljni i zaključane odluke su eksplicitno navedene. Nema nijednog nalaza koji bi zahtevao promenu arhitektonskog pravca.

Nalazi u brojkama:

```text
12 kontradikcija / nedoslednosti  (CD-01 … CD-12)   — 4 kritične
28 otvorenih pitanja               (OQ-01 … OQ-28)
 9 gap-ova u modelu podataka       (GAP-01 … GAP-09)
23 security rizika                 (SR-01 … SR-23)   — 6 kritičnih, 4 nepomenuta u dokumentaciji
20 odluka za odobrenje             (DEC-01 … DEC-20)
```

Četiri rizika koja dokumentacija uopšte ne pominje, a smatram najvažnijim nalazima ovog review-a:

1. **SR-01** — Graph aplikaciona dozvola je tenant-wide bez `ApplicationAccessPolicy`;
2. **SR-05** — Ticket ID u Subject-u omogućava ubacivanje u tuđi tiket;
3. **SR-08** — mail petlja kroz acknowledgement (out-of-office / bounce);
4. **SR-10** — formula injection u Excel export-u.

Jedan tehnički rizik traži potvrdu pre nego što se M9 planira: **ograničenje Graph API-ja oko postavljanja threading headera** (§8.6). Predlažem kratak PoC tokom M6/M7.

## 16.2 Predloženi sledeći korak

Prema `11` §4:

```text
Technical Review  ← MI SMO OVDE
        ↓
Razgovor i odluke        ← sledeće: proći kroz §15, počev od 15.1
        ↓
Ažuriranje /docs         ← odluke se upisuju u 01–11, ne u kod
        ↓
Odobrenje
        ↓
Phase 0 Bootstrap
```

**Za Phase 0 je dovoljno rešiti sekciju §15.1 (9 stavki).** Ostalo može ići paralelno sa razvojem, po milestone-ima.

Ne pokrećem nikakav coding dok se §15.1 ne odobri.

---

# 17. Napomena o statusu ovog dokumenta

Ovaj dokument **nije** source-of-truth. Kada se odluke iz §15 donesu, one se upisuju u odgovarajuće dokumente 01–11 prema pravilu iz `00-DOCUMENTATION-INDEX.md`:

> Kada se poslovna odluka promeni, prvo se menja relevantan dokument, zatim kod.

Ovaj dokument tada postaje istorijski zapis review-a, a ne referenca za implementaciju.
