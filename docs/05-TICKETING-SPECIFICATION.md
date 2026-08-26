# IT011 CRM / Intranet Platforma
## 05 — Ticketing Specification

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform  
**Modul:** Interni Ticketing sistem  
**Klijentski portal:** Nije predviđen  
**Primarni korisnici:** NOC, Servis, Team Lead, Management i drugi ovlašćeni IT011 korisnici

---

# 1. Cilj dokumenta

Ovaj dokument definiše funkcionalni i operativni model internog IT011 Ticketing sistema.

Ticketing je sastavni deo IT011 CRM/Intranet platforme i koristi zajedničke CRM podatke o:

- klijentima;
- kontaktima;
- lokacijama;
- ugovorima;
- Customer Services;
- providerima;
- SLA pravilima;
- assets/opremi.

Ticketing nije zasebna aplikacija i nema klijentski portal.

---

# 2. Osnovni poslovni princip

Klijent prijavljuje problem ili zahtev IT011 timu. IT011 zaposleni rade tiket interno.

Klijent:

- nema korisnički nalog;
- ne vidi interni status;
- ne vidi interne napomene;
- ne vidi interne dodele;
- ne vidi interne SLA/OLA detalje osim ako IT011 odluči da ih komunicira;
- komunicira prvenstveno emailom.

Ticketing predstavlja centralnu internu evidenciju kompletnog rada na zahtevu.

---

# 3. Načini kreiranja tiketa

Podržani izvori:

```text
MANUAL
EMAIL
MONITORING
API
SCHEDULED_INTERNAL
```

MVP obavezno podržava:

```text
MANUAL
EMAIL
```

Buduće faze:

- monitoring alarm automatski kreira incident;
- API integracije;
- automatski periodični zadaci;
- interne automatizacije.

---

# 4. Ticket ID

Svaki tiket dobija jedinstveni poslovni identifikator.

Predloženi format:

```text
IT011-YYYY-NNNNNN
```

Primer:

```text
IT011-2026-001247
```

Ticket ID mora biti jedinstven, koristi se u UI-u, email Subject-u i pretrazi, ali nije database primary key. Interni database ID ostaje UUID.

---

# 5. Osnovni Ticket entitet

Predložena tabela:

`tickets`

Minimalna polja:

```text
id
ticket_number
source
company_id
contact_id
primary_location_id
primary_customer_service_id

type
category_id
subcategory_id

impact
urgency
priority

queue_id
assigned_user_id

status

subject
description

first_response_sla_policy_id
resolution_sla_policy_id

created_at
created_by
updated_at
updated_by

first_responded_at
resolved_at
closed_at
cancelled_at
reopened_at
```

Dodatne relacije:

```text
ticket_affected_locations
ticket_affected_services
ticket_assets
ticket_watchers
ticket_messages
ticket_status_history
ticket_assignment_history
ticket_provider_cases
ticket_sla_events
ticket_tags
```

---

# 6. Ručno kreiranje tiketa

Zaposleni IT011 može ručno da kreira tiket.

Forma treba da podrži:

- klijenta;
- kontakt osobu;
- lokaciju;
- Primary Service;
- Affected Services;
- povezani Asset;
- Ticket Type;
- Category;
- Subcategory;
- Impact;
- Urgency;
- Priority;
- Queue;
- Assigned User opciono;
- Subject;
- Description;
- attachments;
- opciju slanja potvrde klijentu.

Kod internog zadatka može biti dozvoljeno:

```text
Send acknowledgement = false
```

---

# 7. Email-to-Ticket mailbox

Primarni mailbox:

`tickets@it011.com`

Preporučena integracija:

**Microsoft Graph API**

Mailbox treba da bude servisni/shared mailbox u Microsoft 365 okruženju.

Ticketing sistem ne treba da zavisi od Outlook desktop klijenta.

## Ingestion model

Primarni model preuzimanja poruka je **Graph Delta Polling** (`OQ-21`).

Razlog: produkcioni portal nije javno dostupan sa Interneta, već samo iz IT011 interne mreže i preko VPN-a. Graph change notification (webhook) bi zahtevao javno dostupan inbound HTTPS endpoint, pa se **ne koristi** kao primarna zavisnost.

Delta polling koristi odlaznu konekciju ka Microsoft Graph-u i radi bez javne izloženosti sistema.

---

# 8. Email ingestion pipeline

Kada stigne email:

```text
Email received
      ↓
Ingestion
      ↓
Duplicate check
      ↓
Existing ticket detection
      ↓
Sender/contact match
      ↓
Company match
      ↓
Location suggestion
      ↓
Service suggestion
      ↓
Priority suggestion
      ↓
Queue routing
      ↓
Create or update ticket
      ↓
Acknowledgement if new ticket
      ↓
Internal notification
```

Proces mora biti idempotentan. Ponovna obrada iste email poruke ne sme kreirati duplikat.

---

# 9. Email metadata

Za svaku email poruku čuvati najmanje:

```text
graph_message_id
internet_message_id
conversation_id
in_reply_to
references
sender_email
sender_name
recipients
cc
subject
body_html
body_text
importance
received_at
sent_at
has_attachments
```

Originalni email metadata mora ostati dostupan za troubleshooting threading-a.

---

# 10. Prepoznavanje postojećeg tiketa

Odgovor klijenta na postojeći tiket ne sme kreirati novi tiket.

Redosled detekcije:

1. `In-Reply-To`
2. `References`
3. poznati `Internet Message-ID`
4. Ticket ID u Subject-u
5. dodatna heuristika samo kao poslednja pomoć

Primer Subject-a:

```text
[IT011-2026-001247] Problem sa internet vezom
```

Ne oslanjati se samo na Subject.

---

# 11. Duplicate detection

Unique vrednosti gde je moguće:

```text
internet_message_id
graph_message_id
```

Ako Microsoft Graph ponovo isporuči isti event, sistem treba da prepozna da je poruka već obrađena.

---

# 12. Prepoznavanje kontakta i firme

Prvi pokušaj:

```text
sender_email → contacts.email_normalized
```

Zatim:

```text
sender_email → contacts.secondary_email_normalized
```

Ako kontakt nije pronađen:

```text
sender domain → company_domains
```

Automatsko company matchovanje je dozvoljeno samo ako je domen eksplicitno odobren za ticket matching i postoji jednoznačna firma.

Javni domeni kao `gmail.com`, `outlook.com`, `hotmail.com`, `yahoo.com` i slični ne smeju automatski određivati firmu.

---

# 13. Neprepoznat pošiljalac

Ako sistem ne može da identifikuje firmu:

```text
Company: Unknown
Contact: Unknown
Triage Required: Yes
```

UI jasno prikazuje oznaku:

**NEPREPOZNAT POŠILJALAC**

Operater može:

- povezati sa postojećom firmom;
- povezati sa postojećim kontaktom;
- kreirati novi kontakt;
- kreirati novu firmu ako ima pravo;
- označiti spam;
- označiti da poruka nije support zahtev.

---

# 14. Predlog lokacije i Customer Service-a

Sistem može predložiti lokaciju na osnovu:

- contact-location relacije;
- sadržaja emaila;
- istorije;
- dostupnih aktivnih lokacija.

Sistem zatim prikazuje aktivne Customer Services relevantne za izabranu lokaciju.

Primer:

```text
Predložene usluge

★ Internet DIA 500/500
  Managed IT Support
  Microsoft 365
```

Operater potvrđuje `Primary Service`.

Sistem ne sme definitivno povezati uslugu kada nema dovoljno sigurnosti.

---

# 15. Multiple affected services i locations

Jedan tiket može imati:

- jednu `Primary Service`;
- više `Affected Services`;
- jednu `Primary Location`;
- više `Affected Locations` po potrebi.

Primer:

```text
Primary Service:
Internet DIA

Affected Services:
Internet DIA
Site-to-Site VPN
VoIP
```

Ovo je važno za veće incidente.

---

# 16. Ticket Type

MVP tipovi:

```text
INCIDENT
SERVICE_REQUEST
INTERNAL_TASK
```

`INCIDENT` — nešto ne radi ili je degradirano.

`SERVICE_REQUEST` — standardni korisnički zahtev.

`INTERNAL_TASK` — interna IT011 aktivnost koja ne mora imati klijentsku komunikaciju.

---

# 17. Kategorije

Početne kategorije:

```text
NETWORK
ISP
MICROSOFT_365
SERVERS
WORKSTATIONS
PRINTERS
TELEPHONY
SECURITY
BACKUP
HOSTING
OTHER
```

Subcategory zavisi od Category.

Primer:

```text
Category: NETWORK

Subcategories:
INTERNET_DOWN
PACKET_LOSS
HIGH_LATENCY
LAN
WIFI
VPN
ROUTING
SWITCHING
DNS
DHCP
OTHER
```

Kategorije treba da budu konfigurabilne kroz administraciju bez menjanja izvornog koda.

---

# 18. Queue model

Queue predstavlja operativni red rada.

Početni queue-ovi:

```text
NOC
SERVICE_DESK
INFRASTRUCTURE
```

Mogući budući:

```text
FIELD_SERVICE
SECURITY
M365
MAJOR_INCIDENTS
```

Queue nije isto što i Department.

---

# 19. Hibridni assignment model

Podržavaju se oba načina rada.

## Self-service

```text
Queue: NOC
Assigned User: NULL
```

Operater bira:

```text
Take Ticket
```

## Dispatcher / Team Lead

Ovlašćena osoba može:

- Assign;
- Reassign;
- Move Queue;
- Release;
- Add Watcher.

Svaka promena assignment-a mora biti auditovana.

---

# 20. Watchers

Watcher prati tiket bez ownership-a i dobija relevantne interne notifikacije.

Tabela:

`ticket_watchers`

```text
id
ticket_id
user_id
added_by
created_at
```

---

# 21. Collision detection

Poželjno ponašanje UI-a:

```text
Nikola trenutno pregledava ovaj tiket.
Marko trenutno piše odgovor.
```

Implementacija može koristiti Redis/WebSocket presence sloj.

Nije obavezno za prvi tehnički MVP, ali arhitektura treba da ga omogući.

---

# 22. Impact

Vrednosti:

```text
LOW
MEDIUM
HIGH
```

Primer značenja:

- Low — jedan korisnik, nekritična funkcija, postoji workaround;
- Medium — više korisnika ili značajno usporenje rada;
- High — cela lokacija, kritična usluga, veliki broj korisnika ili nema workaround-a.

---

# 23. Urgency

Vrednosti:

```text
LOW
MEDIUM
HIGH
```

- Low — može čekati bez značajnog poslovnog uticaja;
- Medium — rešavanje u standardnom SLA roku;
- High — potrebna hitna reakcija.

---

# 24. Impact × Urgency matrica

| Impact \ Urgency | Low | Medium | High |
|---|---|---|---|
| Low | Low | Low | Normal |
| Medium | Low | Normal | High |
| High | Normal | High | Critical |

Sistem predlaže Priority. Ovlašćeni operater može ručno promeniti rezultat, uz audit.

---

# 25. Priority

Vrednosti:

```text
LOW
NORMAL
HIGH
CRITICAL
```

---

# 26. Critical / Hitno ponašanje

Critical tiket mora imati:

- crveni `CRITICAL / HITNO` badge;
- jasan vizuelni indikator reda/kartice;
- prikaz pri vrhu liste;
- SLA countdown;
- internu notifikaciju;
- pojačanu eskalaciju;
- upozorenje ako nije assigned;
- posebno filtriranje na dashboard-u.

Samo boja nije dovoljna.

---

# 27. Email „Hitno“ heuristika

Sistem može koristiti kao signal:

- `Importance: High`;
- `HITNO`;
- `URGENT`;
- `DOWN`;
- `NE RADI`;
- `PREKID`;
- druge konfigurabilne reči.

Ovo utiče samo na predlog Priority vrednosti.

---

# 28. Ticket statusi

Početni statusi:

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

---

# 29. Status semantics

## NEW

Tiket je kreiran i još nije operativno obrađen.

## TRIAGE

Potrebno je potvrditi firmu, kontakt, lokaciju, uslugu, kategoriju, prioritet ili queue.

## ASSIGNED

Tiket ima odgovornog operatera.

## IN_PROGRESS

Aktivno se radi na rešavanju.

## WAITING_CUSTOMER

IT011 čeka informaciju ili akciju klijenta.

## WAITING_PROVIDER

IT011 čeka provider/podprovajdera.

## RESOLVED

IT011 smatra da je zahtev rešen.

## CLOSED

Tiket je administrativno završen.

## CANCELLED

Tiket je poništen.

## REOPENED

Rešeni/zatvoreni tiket je ponovo aktiviran.

---

# 30. Preporučeni workflow

```text
NEW
  ↓
TRIAGE
  ↓
ASSIGNED
  ↓
IN_PROGRESS
  ├── WAITING_CUSTOMER
  │         ↓
  │    IN_PROGRESS
  │
  ├── WAITING_PROVIDER
  │         ↓
  │    IN_PROGRESS
  │
  ↓
RESOLVED
  ↓
CLOSED
```

Reopen:

```text
RESOLVED / CLOSED
        ↓
     REOPENED
        ↓
   IN_PROGRESS
```

---

# 31. Resolved vs Closed

`RESOLVED` znači da IT011 smatra da je zahtev tehnički rešen.

`CLOSED` znači da je tiket administrativno završen.

Predlog:

- automatski `RESOLVED → CLOSED` nakon konfigurabilnog perioda bez odgovora klijenta;
- početni predlog: 48 sati;
- vrednost mora biti configurable.

---

# 32. Reopen

Ako klijent odgovori na `RESOLVED` tiket:

```text
RESOLVED → REOPENED
```

Ako odgovori na `CLOSED` tiket:

- unutar konfigurabilnog reopen window-a → REOPEN;
- nakon reopen window-a → NEW TICKET + relacija prema starom.

Početni predlog reopen window-a:

```text
7 dana
```

---

# 33. Ticket Messages

Tabela:

`ticket_messages`

Tipovi:

```text
CUSTOMER_INCOMING
CUSTOMER_OUTGOING
INTERNAL_NOTE
SYSTEM_EVENT
```

Predložena polja:

```text
id
ticket_id
message_type
author_user_id
author_contact_id
email_message_id
subject
body_html
body_text
visibility
created_at
```

---

# 34. Internal Note

Interna napomena nikada ne sme biti poslata klijentu.

Backend akcija mora biti odvojena od customer reply akcije.

MVP visibility:

```text
ALL_INTERNAL
TEAM_ONLY
```

Kasnije:

```text
MANAGEMENT_ONLY
```

---

# 35. Odgovor klijentu iz sistema

Operater odgovara direktno iz tiketa.

Email se šalje sa:

`tickets@it011.com`

Subject:

```text
[IT011-2026-001247] Originalni naslov
```

Odgovor se automatski evidentira u timeline-u.

Pre slanja mora jasno biti prikazano kome se poruka šalje.

---

# 36. Automatski acknowledgement

Nakon novog Email-to-Ticket zahteva sistem šalje potvrdu.

Primer:

```text
Poštovani,

Vaš zahtev je uspešno primljen i evidentiran pod brojem IT011-2026-001247.

Naš tim će Vas kontaktirati u najkraćem mogućem roku.

IT011 podrška
```

Tekst mora biti template i treba podržati najmanje SR i EN varijantu.

Automatski acknowledgement se **ne računa kao First Response SLA**.

---

# 37. Canned Responses / Templates

Podržati response template-e.

Primeri:

- potrebne su dodatne informacije;
- prosleđeno provideru;
- intervencija je u toku;
- problem je rešen;
- planirana intervencija.

Template može biti:

- globalni;
- team-specific;
- language-specific.

---

# 38. Attachments

Tiket i poruke mogu imati attachment-e.

Čuvanje:

- object storage;
- metadata u bazi.

Predvideti:

- file size limit;
- MIME allow/deny pravila;
- antivirus/malware scanning;
- checksum;
- safe filename handling.

## Autorizacija

**Status: ZAKLJUČANO (`GAP-08`, `03-ROLES-AND-PERMISSIONS.md` §15b).**

Attachment nasleđuje autorizacioni kontekst **tiketa** kome pripada:

```text
zahtev za attachment
      ↓
razreši tiket kome attachment pripada
      ↓
proveri ticket.attachment.view
      ↓
proveri ticket visibility scope (§18 u dokumentu 03)
      ↓
tek tada isporuči sadržaj
```

> Poznavanje attachment UUID-a nikada nije dovoljan uslov za pristup.

Isto važi za download, preview i metapodatke.

---

# 39. SLA koncept

Ticketing mora imati najmanje dva osnovna SLA targeta:

```text
FIRST_RESPONSE
RESOLUTION
```

Kasnije se mogu dodati:

```text
ASSIGNMENT
UPDATE_FREQUENCY
PROVIDER_ESCALATION
```

---

# 40. First Response SLA

Meri:

```text
Ticket Created
      ↓
First real outgoing reply from IT011 employee
```

Ne računa:

- acknowledgement;
- internu napomenu;
- automatsku notifikaciju;
- status promenu.

---

# 41. Resolution SLA

Meri dozvoljeno vreme do `RESOLVED`, uz definisana pause pravila.

---

# 42. SLA hijerarhija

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

# 43. SLA Policy

Tabela:

`sla_policies`

Primer:

```text
id
name
calendar_id
is_active
created_at
updated_at
```

Tabela:

`sla_targets`

```text
id
sla_policy_id
ticket_type
priority
first_response_minutes
resolution_minutes
pause_waiting_customer
pause_waiting_provider
created_at
updated_at
```

---

# 44. SLA Calendar

Tabela:

`sla_calendars`

Tipovi:

```text
24X7
BUSINESS_HOURS
CUSTOM
```

Podržati:

- timezone;
- weekdays;
- working periods;
- praznike;
- posebne neradne dane.

## Timezone

Default aplikaciona timezone je **`Europe/Belgrade`** (`OQ-26`).

SLA policy / calendar može imati sopstvenu eksplicitnu timezone vrednost, koja tada ima prednost nad default vrednošću.

Browser timezone korisnika **nije** autoritet za SLA računanje.

---

# 45. SLA Pause pravila

Podrazumevano:

```text
WAITING_CUSTOMER
→ pause Resolution SLA

WAITING_PROVIDER
→ configurable

RESOLVED
→ stop Resolution SLA
```

First Response SLA se ne pauzira običnim menjanjem ticket statusa.

---

# 46. Waiting Provider

Ne treba automatski skrivati loš provider performance.

`WAITING_PROVIDER` ponašanje određuje SLA policy.

Mogući modeli:

```text
Pause customer Resolution SLA
Do not pause customer Resolution SLA
Pause internal OLA only
```

MVP može početi sa boolean policy opcijom.

---

# 47. SLA warning pragovi

Početni predlog:

```text
50% → Informational
75% → Warning
90% → Critical Warning
100% → Breached
```

UI treba da prikazuje i preostalo vreme i jasno stanje:

```text
SAFE
WARNING
CRITICAL
BREACHED
```

---

# 48. Critical unassigned escalation

Critical tiket ne sme dugo ostati nedodeljen.

Predvideti:

```text
Critical ticket created
      ↓
unassigned timer
      ↓
warning
      ↓
Team Lead escalation
```

Tačan period mora biti konfigurabilan.

---

# 49. OLA

Arhitektura mora podržati Operational Level Agreement.

Primer:

```text
Customer SLA:
Resolution 4h

NOC OLA:
Initial diagnosis 30m

Provider OLA:
Escalation 60m
```

OLA nije obavezan MVP feature.

---

# 50. Provider Case

Ako IT011 prijavi problem podprovajderu, provider tiket se vezuje za IT011 tiket.

Tabela:

`ticket_provider_cases`

```text
id
ticket_id
provider_company_id
customer_service_provider_id
provider_ticket_id
status
opened_at
last_update_at
closed_at
notes
created_by
created_at
updated_at
```

UI prikazuje providera, Provider Ticket ID, status i poslednji update.

---

# 51. Provider komunikacija

MVP ne mora automatski komunicirati sa svakim provider sistemom.

Početno:

- operater ručno prijavljuje provideru;
- unosi Provider Ticket ID;
- beleži update-e.

Kasnije:

- provider email integration;
- API integration;
- automatsko čitanje statusa.

---

# 52. Related Tickets i Major Incident

Relacije:

```text
DUPLICATE_OF
RELATED_TO
CHILD_OF
PARENT_OF
CAUSED_BY
```

Kada više klijenata ima isti root cause može postojati Parent/Major Incident.

Primer:

```text
Parent Incident:
Provider optical outage

Child tickets:
Client A
Client B
Client C
```

Sistem može upozoriti da već postoji otvoren sličan tiket, ali ne treba automatski spajati bez potvrde operatera.

---

# 53. Tags

Opcionalni tagovi:

```text
VIP
MAJOR_INCIDENT
RECURRING
FIELD_VISIT
SECURITY
```

Tag nije zamena za Category, Priority ili Status.

---

# 54. Time Tracking

Preporučuje se podrška za utrošeno vreme.

Tabela:

`ticket_time_entries`

```text
id
ticket_id
user_id
minutes
work_type
description
is_billable
worked_at
created_at
```

Work type:

```text
REMOTE
ONSITE
ADMIN
TRAVEL
OTHER
```

Ovo je posebno korisno za Servis i kasniju analizu ugovora.

---

# 55. Audit

Auditovati najmanje:

- kreiranje tiketa;
- promenu firme;
- promenu kontakta;
- promenu lokacije;
- promenu Primary Service;
- promenu Priority;
- promenu Impact/Urgency;
- status;
- Queue;
- assignment;
- customer reply;
- internal note metadata;
- Provider Case;
- SLA override;
- resolve;
- close;
- reopen.

---

# 56. Ticket timeline

Detaljni prikaz tiketa treba da ima centralni hronološki timeline.

Timeline objedinjuje:

- incoming email;
- outgoing email;
- internal note;
- assignment;
- status change;
- priority change;
- provider update;
- attachment;
- SLA event;
- system event.

Primer:

```text
10:42  Ticket created from email
10:42  Acknowledgement sent
10:44  Company matched: ABC Company
10:45  Marko took ticket
10:47  Priority changed Normal → Critical
10:50  Customer reply sent
11:05  Provider case A1-INC-981223 added
```

---

# 57. Ticket list

Glavni Ticketing ekran treba da podrži kolone:

- Priority;
- Ticket ID;
- Company;
- Location;
- Subject;
- Category;
- Queue;
- Assigned To;
- Status;
- Age;
- Last Activity;
- SLA;
- Provider status opciono.

---

# 58. Filteri i Quick Views

Minimalni filteri:

```text
Queue
Assigned To
Status
Priority
Company
Location
Service
Category
Ticket Type
Created Date
SLA State
Source
```

Quick filters:

```text
My Tickets
Unassigned
Critical
SLA Risk
Waiting Customer
Waiting Provider
Resolved Today
```

Saved Views mogu doći odmah nakon osnovnog MVP-a.

---

# 59. Ticket detail layout

Predlog:

```text
HEADER
Ticket ID | Priority | Status | Queue | Assigned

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

# 60. Client context panel

Sa tiketa mora biti lako videti:

- firmu;
- kontakt;
- telefon;
- lokaciju;
- aktivni ugovor;
- aktivnu uslugu;
- SLA;
- providera;
- Circuit ID;
- relevantne IP podatke;
- povezane Assets;
- prethodne tikete.

Cilj je da NOC/Servis ne mora da otvara više nepovezanih ekrana.

---

# 61. Quick actions

Predložene akcije:

```text
Take Ticket
Assign
Move Queue
Change Priority
Reply Customer
Internal Note
Waiting Customer
Waiting Provider
Add Provider Case
Add Asset
Resolve
Close
Reopen
Add Watcher
Link Related Ticket
```

Akcije se prikazuju prema permissions.

---

# 62. Global Search

Ticketing pretraga treba da nalazi tiket po:

- Ticket ID;
- Subject-u;
- Company;
- Contact;
- email adresi;
- Circuit ID-u;
- IP adresi;
- Provider Ticket ID-u;
- Asset serial number-u.

---

# 63. Notifications

Triggeri:

```text
NEW_TICKET
CRITICAL_TICKET
ASSIGNED_TO_ME
REASSIGNED
CUSTOMER_REPLY
INTERNAL_MENTION
SLA_WARNING
SLA_CRITICAL
SLA_BREACH
PROVIDER_UPDATE
TICKET_REOPENED
```

Kanali:

```text
IN_APP
EMAIL
TEAMS (later)
```

Notification sistem mora sprečiti duplo slanje istog SLA threshold upozorenja.

---

# 64. Dashboard metrike

Ticketing dashboard:

- New;
- Unassigned;
- Critical;
- SLA Warning;
- SLA Breached;
- Waiting Customer;
- Waiting Provider;
- Resolved Today;
- Closed Today.

Team Lead dodatno:

- tickets per operator;
- current workload;
- First Response performance;
- Resolution performance;
- SLA breaches.

---

# 65. Reporting

Osnovni report-i:

- broj tiketa po periodu;
- po klijentu;
- po lokaciji;
- po Customer Service-u;
- po Category;
- po operateru;
- po Queue-u;
- prosečan First Response;
- prosečan Resolution;
- SLA breach rate;
- provider-related incidents;
- recurring incidents;
- time spent.

---

# 66. Background workers

Worker procesi obrađuju:

- Email ingestion;
- acknowledgement;
- outgoing mail;
- SLA timers;
- SLA threshold events;
- auto-close;
- notification dispatch;
- scheduled reporting;
- retry poslova.

---

# 67. Retry i Failed Processing

Privremeni integration failure ne sme izgubiti tiket ili email.

Background job mora podržati:

- retry;
- exponential backoff;
- failed state;
- admin pregled grešaka;
- ručni retry.

Ako email ne može da se obradi, mora postojati vidljiv `Processing Failed` zapis. Email ne sme tiho nestati.

Ako outgoing odgovor ne može da se pošalje:

- ne prikazuje se kao uspešno poslat;
- timeline stavka dobija `FAILED`;
- operater dobija upozorenje;
- moguć je retry.

---

# 68. Automation rules

Arhitektura treba da podrži jednostavna routing pravila.

Primer:

```text
IF Category = ISP
AND Priority = Critical
THEN Queue = NOC
AND Notify NOC Lead
```

Drugi primer:

```text
IF Customer Service responsible_department = SERVICE
THEN Queue = SERVICE_DESK
```

MVP ne zahteva grafički workflow designer.

---

# 69. Auto-routing redosled

Preporučeni redosled:

```text
1. Explicit Customer Service routing
2. Category/Subcategory rule
3. Client-specific rule
4. Default queue
```

Ako sistem nije siguran:

```text
Requires Triage
```

---

# 70. Resolution data

Kod `RESOLVED` operater treba da unese:

```text
resolution_summary
resolution_code
```

Početni Resolution Codes:

```text
FIXED
CONFIGURATION_CHANGE
USER_GUIDANCE
PROVIDER_RESOLVED
NO_FAULT_FOUND
DUPLICATE
WORKAROUND
OTHER
```

Za Critical/Major incidente može postojati i:

```text
root_cause_summary
```

---

# 71. Permissions

Relevantne permissions:

```text
ticket.view
ticket.create
ticket.take
ticket.assign
ticket.reassign
ticket.move_queue
ticket.update
ticket.change_priority
ticket.reply_customer
ticket.internal_note
ticket.resolve
ticket.close
ticket.reopen
ticket.provider_case.edit
ticket.watchers.manage
ticket.relations.manage

ticket.attachment.view
ticket.attachment.upload
ticket.attachment.delete

sla.view
sla.manage
```

Detaljno definisano u `03-ROLES-AND-PERMISSIONS.md`.

Attachment dozvole su uvedene sa `GAP-08` — attachment nasleđuje autorizacioni
kontekst tiketa (`03-ROLES-AND-PERMISSIONS.md` §15b).

---

# 72. NOC default view

```text
Critical
New / Unassigned
My Tickets
Waiting Provider
SLA Risk
All NOC
```

Kolone:

```text
Priority
Ticket ID
Company
Location
Service
Subject
Assigned
Status
Age
SLA
```

---

# 73. Service default view

```text
New / Unassigned
My Tickets
Critical
Field Work
Waiting Customer
SLA Risk
All Service
```

Povezani Asset treba da bude lako vidljiv.

---

# 74. Management view

Management dashboard:

- ukupno otvorenih;
- Critical;
- SLA breach;
- trend;
- top clients by ticket volume;
- recurring categories;
- workload;
- provider incidents.

---

# 75. Security

Obavezno:

- backend permission enforcement;
- HTML sanitization;
- bezbedan prikaz email body-ja;
- attachment malware scanning;
- MIME validacija;
- file size limits;
- rate limiting;
- audit;
- secure Microsoft Graph credentials;
- secrets u vault/secret store-u.

Ticketing nije zamena za Exchange Online Protection/Defender email security.

---

# 76. Spam / Non-ticket

Operater može označiti poruku kao:

```text
SPAM
NOT_A_TICKET
```

Takvi zapisi se izuzimaju iz standardnih Ticketing KPI report-a.

Ne preporučuje se odmah fizičko brisanje.

---

# 77. MVP — obavezne Ticketing funkcije

MVP mora imati:

1. ručno kreiranje tiketa;
2. Email-to-Ticket;
3. Message-ID / References threading;
4. automatski acknowledgement;
5. prepoznavanje kontakta;
6. prepoznavanje firme;
7. Unknown Sender flow;
8. predlog lokacije;
9. predlog Customer Service-a;
10. ručnu potvrdu usluge;
11. Ticket Type;
12. Category/Subcategory;
13. Impact/Urgency;
14. Priority;
15. Critical vizuelni prikaz;
16. Queue;
17. Take Ticket;
18. Assign/Reassign;
19. NOC i Service queue;
20. statuse;
21. incoming/outgoing customer messages;
22. interne napomene;
23. attachments;
24. First Response SLA;
25. Resolution SLA;
26. SLA warnings;
27. Waiting Customer pause;
28. configurable Waiting Provider pause;
29. Provider Ticket ID / Provider Case;
30. Watchers;
31. audit;
32. ticket timeline;
33. osnovne filtere;
34. globalnu pretragu;
35. osnovni dashboard;
36. osnovne report-e;
37. outgoing email failure handling;
38. failed ingestion/retry mehanizam.

---

# 78. Faza odmah nakon MVP-a

Visoko prioritetne sledeće funkcije:

- Saved Views;
- mentions;
- time tracking ako ne uđe odmah u MVP;
- Teams notifikacije;
- Major/Parent Incident UX;
- monitoring integration;
- collision detection;
- response templates ako ne uđu odmah;
- provider email automation;
- field service/work order.

---

# 79. Acceptance principles

Ticketing MVP se ne smatra spremnim za produkciju ako:

- isti email može napraviti dupli tiket;
- odgovor klijenta kreira novi tiket umesto thread-a;
- interna napomena može slučajno otići klijentu;
- tiket može nestati zbog Graph/API greške;
- SLA calculation nije determinističan;
- permissions postoje samo u frontend-u;
- nije moguće videti ko je promenio status/priority/assignment;
- provider case se ne može povezati sa tiketom;
- nije moguće pronaći tiket po Ticket ID-u;
- Critical tiket nije jasno izdvojen;
- nije moguće razlikovati `Resolved` i `Closed`.

---

# 80. Osnovna projektna odluka

Ticketing sistem se razvija kao:

> Interni operativni sistem IT011 u kome email predstavlja kanal komunikacije sa klijentom, dok je CRM/Ticketing platforma jedini interni source-of-truth za status, istoriju, dodelu, SLA, tehničke podatke i obradu zahteva.

Klijent komunicira emailom.

IT011 zaposleni rade iz Ticketing sistema.

---

# 81. Sledeći dokument

Nakon potvrde ove specifikacije prelazi se na:

`06-MVP-IMPLEMENTATION-PLAN.md`

Taj dokument definiše:

- faze razvoja;
- redosled implementacije;
- šta prvo radi Claude Code;
- šta radi Claude Design;
- database migrations;
- API milestone-e;
- UI milestone-e;
- Email-to-Ticket milestone;
- testing;
- staging;
- production readiness;
- acceptance kriterijume;
- deployment redosled.
