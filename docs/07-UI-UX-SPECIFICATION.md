# IT011 CRM / Intranet Platforma
## 07 — UI / UX Specification

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform  
**Namena:** UI/UX source-of-truth za Claude Design i frontend implementaciju  
**Primarni uređaj:** Desktop / laptop  
**Primarni korisnici:** NOC, Servis, Prodaja, Management, HR/Admin, Finance, System Administration

---

# 1. Cilj dokumenta

Ovaj dokument definiše kako IT011 CRM/Intranet platforma treba da izgleda i da se ponaša.

Primarni cilj nije dekorativni SaaS dizajn, već brz interni poslovni alat koji:

- smanjuje broj klikova;
- omogućava rad sa većim brojem tiketa;
- jasno pokazuje klijenta, lokaciju, uslugu, prioritet i SLA;
- sprečava greške u komunikaciji sa klijentom;
- prikazuje samo podatke koje korisnik sme da vidi;
- drži CRM i Ticketing kao jedan konzistentan proizvod;
- ostavlja prostor za buduće Intranet module.

---

# 2. Glavni UX principi

Prioritet dizajna:

```text
Jasnoća
→ Brzina
→ Kontekst
→ Konzistentnost
→ Estetika
```

Pravila:

- desktop-first;
- information-dense, ali ne prenatrpan;
- najčešće akcije dostupne sa minimalnim brojem klikova;
- Critical, SLA breach, Unknown Sender i failed email uvek vidljivi;
- ključni podaci ne smeju zavisiti od hover-a;
- status i priority se ne razlikuju samo bojom;
- korisnik mora u svakom trenutku da zna na kom klijentu, lokaciji i usluzi radi.

---

# 3. Ciljane rezolucije

Primarno optimizovati za:

```text
1920×1080
1600×900
1440×900
1366×768
```

Responsive ponašanje:

- `>=1440 px` — puni desktop layout;
- `1024–1439 px` — uži layout, collapsible sidebar;
- `768–1023 px` — single-pane Ticket detail, sidebar overlay;
- `<768 px` — osnovni pregled i najvažnije Ticketing akcije.

Mobilni browser nije primarno radno okruženje za NOC/Servis.

---

# 4. Vizuelni karakter

Platforma treba da izgleda:

- profesionalno;
- moderno;
- tehnički;
- čisto;
- stabilno;
- brzo;
- enterprise-oriented.

Ne treba da izgleda:

- kao marketing website;
- kao generički admin template;
- kao zastareli ERP;
- kao previše šaren SaaS dashboard;
- kao demo aplikacija.

---

# 5. Branding i semantičke boje

IT011 identitet koristiti za:

- logo;
- aktivnu navigaciju;
- primary actions;
- focus/selected states.

Semantičke boje rezervisati za:

- success;
- warning;
- danger;
- critical;
- informational states.

Critical crvena ne sme biti obična dekorativna boja.

MVP može početi sa Light Theme. Dark Mode je post-MVP funkcionalnost.

---

# 6. Globalni App Shell

Osnovni layout:

```text
┌───────────────────────────────────────────────────────────────┐
│ Top Bar                                                       │
├──────────────┬────────────────────────────────────────────────┤
│              │                                                │
│ Sidebar      │ Main Content                                   │
│              │                                                │
│              │                                                │
└──────────────┴────────────────────────────────────────────────┘
```

App Shell mora biti zajednički za CRM, Ticketing i buduće Intranet module.

---

# 7. Sidebar

Predložena struktura:

```text
Dashboard

CRM
├── Klijenti
├── Kontakti
├── Lokacije
├── Ugovori
├── Usluge
├── Provajderi
└── Oprema

Ticketing
├── Moji tiketi
├── Nedodeljeni
├── NOC
├── Servis
├── Critical
├── SLA Risk
└── Svi tiketi

Događaji
Izveštaji
Baza znanja

Intranet
├── Vehicle Diary
├── Godišnji odmori
└── HR / Administracija

System
├── Korisnici
├── Timovi
├── Queue
├── Roles & Permissions
└── Settings
```

Prikazuju se samo stavke za koje korisnik ima permission.

Sidebar:

- expanded/collapsed;
- pamti izbor korisnika;
- aktivna sekcija jasno označena;
- queue stavke mogu imati counter;
- Critical counter se posebno ističe.

---

# 8. Top Bar

Top Bar sadrži:

```text
[ Global Search ]  [+ Kreiraj]  [Notifikacije]  [User]
```

## Global Search

Placeholder:

```text
Pretraži klijente, tikete, ugovore, IP, Circuit ID...
```

Shortcut:

```text
Ctrl + K
```

Rezultati grupisani po tipu:

- Klijenti;
- Tiketi;
- Lokacije;
- Usluge;
- Oprema;
- Ugovori.

## Quick Create

Dugme:

```text
+ Kreiraj
```

Menu prema permissions:

- Novi tiket;
- Novi klijent;
- Novi kontakt;
- Nova lokacija;
- Novi ugovor;
- Nova usluga;
- Novi događaj.

---

# 9. Page Header i breadcrumbs

Standardni Page Header:

```text
Title
Short context
Primary action
Secondary actions
```

Primer:

```text
Klijenti
Pregled svih aktivnih i arhiviranih poslovnih partnera.

[+ Novi klijent]
```

Breadcrumbs koristiti na dubokim ekranima:

```text
CRM / Klijenti / CBS International / Vienna Office
```

Ticket:

```text
Ticketing / NOC / IT011-2026-001247
```

---

# 10. Table / DataGrid standard

CRM i Ticketing su table-first aplikacija.

Tabela mora da podrži:

- sticky header;
- server-side sorting;
- filters;
- pagination;
- column visibility;
- row actions;
- loading state;
- empty state;
- error state.

Density:

```text
Comfortable
Compact
```

Default:

- CRM — Comfortable;
- Ticketing — Compact.

Pagination:

```text
25 / 50 / 100
```

Ticketing default može biti `50`.

---

# 11. Badge sistem

Standardizovati:

- `StatusBadge`;
- `PriorityBadge`;
- `SlaBadge`;
- `SourceBadge`;
- `RiskBadge`.

Ticket priority:

```text
LOW
NORMAL
HIGH
CRITICAL
```

Critical mora imati:

- tekst;
- ikonu upozorenja;
- semantičku crvenu;
- dobar kontrast.

Ne koristiti potpuno crvenu pozadinu celog reda.

Predlog:

- crveni left border;
- blagi background tint;
- `CRITICAL / HITNO` badge.

---

# 12. Dashboard princip

Dashboard zavisi od role i queue membership-a.

Ne praviti jedan univerzalni dashboard sa svim mogućim widgetima.

---

# 13. NOC Dashboard

Prioritet widgeta:

```text
Critical
New / Unassigned
SLA Risk
My Tickets
Waiting Provider
Recent Activity
```

Top KPI primer:

```text
Critical        3
Unassigned      7
SLA Risk        5
My Active      11
```

Ispod:

- Critical ticket list;
- SLA Risk list;
- provider incidenti;
- workload pregled.

---

# 14. Servis Dashboard

Top KPI:

- New / Unassigned;
- My Active;
- Critical;
- Waiting Customer;
- Field Work;
- SLA Risk.

Dodatno:

- tiketi po kategoriji;
- uređaji sa ponovljenim problemima;
- današnje intervencije.

---

# 15. Sales Dashboard

Primarno:

- aktivni klijenti;
- ugovori pred istekom;
- termination deadlines;
- prospects;
- poslednje CRM aktivnosti;
- MRC/OTC podaci prema permissions.

Ticketing je sekundarni kontekst.

---

# 16. Management Dashboard

Primarni KPI:

```text
Open Tickets
Critical
SLA Breach %
Avg First Response
Avg Resolution
Contracts Expiring
Monthly MRC
Provider Cost
```

Grafikone koristiti samo kada daju stvarnu operativnu ili poslovnu vrednost.

---

# 17. CRM — Company List

Kolone:

```text
Naziv
Tip
Primary Contact
Lokacije
Aktivni ugovori
Aktivne usluge
Otvoreni tiketi
Status
Last Activity
```

Akcije:

```text
Open
Edit
Create Ticket
Add Contact
```

Search:

- naziv;
- short name;
- PIB;
- email domen.

---

# 18. Client 360

Header:

```text
CBS International                            ACTIVE
PIB • Beograd • Primary Contact

[Create Ticket] [Add Contact] [More]
```

Tabs:

```text
Overview
Contacts
Locations
Contracts
Services
Tickets
Assets
Events
Documents
Communication
```

---

# 19. Client 360 — Overview

Overview je sažetak, ne potpuna baza podataka.

Sekcije:

- Company Information;
- Primary Contacts;
- Locations;
- Active Contracts;
- Active Services;
- Open Tickets;
- Upcoming Events;
- Recent Activity.

Critical open ticket mora biti odmah uočljiv.

---

# 20. Contacts UX

Tabela:

```text
Name
Role
Email
Phone
Locations
Primary
Status
```

Quick actions:

- Email;
- Edit;
- Create Ticket.

Bivši kontakti ostaju vidljivi kada korisnik uključi `Inactive/Former` filter.

---

# 21. Locations UX

Tabela:

```text
Location
Address
Contacts
Active Services
Open Tickets
Status
```

Quick action:

```text
Create Ticket for Location
```

Location detail prikazuje:

- adresu;
- kontakte;
- usluge;
- assets;
- tikete;
- technical notes;
- dokumente.

---

# 22. Contracts UX

Lista:

```text
Contract Number
Title
Client
Valid From
Valid Until
Status
Location Scope
Services
```

Finansijske kolone samo prema permission-u:

```text
MRC
OTC
```

Contract Detail tabs:

```text
Overview
Services
Locations
Amendments
Documents
History
```

---

# 23. Customer Service UX

Customer Service je jedan od centralnih tehničkih ekrana.

Lista:

```text
Service
Client
Location Scope
Primary Location
Provider
Service Reference
Status
SLA
```

Finance kolone conditional:

```text
Customer MRC
Provider MRC
Difference
```

---

# 24. Customer Service Detail

Header:

```text
Internet DIA 500/500
CBS International · Vienna Office
ACTIVE
```

Quick facts:

```text
Provider
Circuit ID
SLA
Responsible Team
```

Tabs:

```text
Overview
Technical
Locations
Providers
Assets
Tickets
Documents
History
```

---

# 25. Technical Data UX

Key-value grid:

```text
Bandwidth        500/500 Mbps
Circuit ID       A1-AT-000123
Public IP        x.x.x.x
Subnet           /29
Gateway          x.x.x.x
VLAN             210
CPE              Fortigate 60F
```

Copy-to-clipboard:

- Circuit ID;
- IP;
- subnet;
- serial.

Restricted finance podatke ne maskirati kao `****` ako nema razloga — polje se uglavnom potpuno skriva.

---

# 26. Assets UX

Lista:

```text
Type
Manufacturer / Model
Hostname
Serial
Location
IP
Ownership
Status
```

Quick filters:

- Active;
- Faulty;
- Repair;
- Client Owned;
- Provider Owned.

Asset Detail:

- identity;
- location;
- technical data;
- ownership;
- warranty;
- linked services;
- ticket history;
- documents.

Quick action:

```text
Create Ticket for Asset
```

---

# 27. Ticketing — osnovni UX koncept

Ticketing mora omogućiti obradu velikog broja tiketa bez stalnog otvaranja novih stranica.

Desktop treba razmotriti kao split-view:

```text
┌─────────────┬──────────────────────────┬──────────────────────┐
│ Queue       │ Ticket List              │ Ticket Preview       │
│ Navigation  │                          │ / Detail             │
└─────────────┴──────────────────────────┴──────────────────────┘
```

Na 1366×768 split-view mora biti testiran; ako nema dovoljno prostora, detail se otvara kao puna stranica.

---

# 28. Ticket Queue Navigation

Stavke:

```text
My Tickets
Unassigned
Critical
SLA Risk

NOC
Service
Infrastructure

Waiting Customer
Waiting Provider
Resolved Today
All Tickets
```

Svaka relevantna stavka može imati counter.

---

# 29. Ticket List

Minimalne kolone:

```text
Priority
Ticket ID
Company
Location
Subject
Queue
Assigned
Status
Age
SLA
```

Opcionalne:

- Category;
- Service;
- Last Activity;
- Provider;
- Source.

Najvažnija vizuelna hijerarhija:

```text
Priority
Subject
Company / Location
SLA
```

---

# 30. Ticket Quick Filters

Uvek lako dostupni:

```text
My Tickets
Unassigned
Critical
SLA Risk
Waiting Customer
Waiting Provider
```

Filter bar:

- Queue;
- Assigned To;
- Status;
- Priority;
- Company;
- Location;
- Service;
- Category;
- Type;
- Source;
- SLA State;
- Created Date.

Aktivni filteri kao chips:

```text
[NOC ×] [Critical ×] [SLA Risk ×]
```

---

# 31. Ticket Detail Header

Header mora da prikaže:

```text
IT011-2026-001247
CRITICAL · IN PROGRESS
Internet ne radi
CBS International · Vienna Office
```

Desno:

```text
Queue: NOC
Assigned: Marko
Resolution SLA: 00:42 remaining
```

Primary actions:

```text
Reply Customer
Internal Note
```

Secondary:

```text
Take / Assign
Move Queue
Waiting Customer
Waiting Provider
Resolve
More
```

---

# 32. Ticket Detail layout

```text
┌──────────────────────────────────────────┬──────────────────────┐
│                                          │ Client Context       │
│ Timeline                                 │                      │
│                                          │ SLA                  │
│ Incoming / Outgoing / Internal           │ Service              │
│                                          │ Provider             │
│ Composer                                 │ Assets               │
│                                          │ Related Tickets      │
└──────────────────────────────────────────┴──────────────────────┘
```

Client Context panel treba da ostane lako dostupan tokom rada na timeline-u.

---

# 33. Ticket Timeline

Timeline tipovi:

```text
Customer Incoming
IT011 Outgoing
Internal Note
System Event
Provider Update
```

Primer:

```text
10:42 Ticket created from email
10:42 Acknowledgement sent
10:44 Company matched: ABC Company
10:45 Marko took ticket
10:47 Priority changed Normal → Critical
10:50 Customer reply sent
11:05 Provider Case A1-INC-981223 added
```

---

# 34. Incoming Email Card

Prikazati:

- sender;
- email;
- vreme;
- recipients po potrebi;
- body;
- attachments.

Opcija:

```text
View Original Email
```

za threading/troubleshooting.

---

# 35. Outgoing Reply Card

Prikazati:

- autora;
- To/CC;
- vreme;
- body;
- delivery state.

Delivery states:

```text
Pending
Sent
Failed
```

`Failed` mora imati vidljiv `Retry`.

Failed poruka nikada ne sme izgledati kao uspešno poslata.

---

# 36. Internal Note UX

Internal Note mora biti očigledno drugačiji od customer emaila.

Header:

```text
INTERNAL NOTE
Visible to IT011 only
```

Može imati drugačiji neutralni/background treatment, ali mora ostati lako čitljiv.

---

# 37. Reply vs Internal Note composer

Koristiti jasno razdvojena dva moda:

```text
[ Reply Customer ] [ Internal Note ]
```

Kada je `Internal Note` aktivan:

```text
Klijent ovo ne vidi.
```

Kada je `Reply Customer` aktivan:

- To;
- CC;
- Subject;
- body;
- signature preview.

Ako korisnik napiše tekst kao Internal Note pa promeni mod u Reply Customer, tekst se ne prenosi automatski bez potvrde.

---

# 38. Client Context panel

Sekcije:

```text
Client
Contact
Location
Primary Service
Affected Services
Assets
Provider
SLA
Watchers
Related Tickets
```

## Client

```text
CBS International
Primary Contact
Phone
[Open Client 360]
```

## Location

```text
Vienna Office
Address
[Open Location]
```

## Service

```text
Internet DIA 500/500
Provider: A1
Circuit ID: A1-AT-00122
SLA: 4h
[Open Service]
```

Circuit ID i IP podaci imaju quick copy.

---

# 39. SLA UX

SLA prikaz ne sme biti samo jedan countdown.

Primer:

```text
First Response
Met in 00:18

Resolution
01:42 remaining
75% used
```

Stanja:

```text
SAFE
WARNING
CRITICAL WARNING
BREACHED
PAUSED
COMPLETED
```

Ako je paused:

```text
Paused — Waiting Customer
```

SLA state mora imati tekst + semantički vizuelni indikator.

---

# 40. Assignment UX

Unassigned:

```text
Unassigned
[Take Ticket]
```

Team Lead:

```text
[Assign ▼]
```

Assignee list može prikazati:

- ime;
- team;
- broj aktivnih tiketa opciono.

`Move Queue` dialog:

```text
Destination Queue
Reason
Assign User optional
```

---

# 41. Priority UX

Promena prioriteta:

```text
Low
Normal
High
Critical
```

Manual override mora biti auditovan.

Kod promene na/from Critical može se tražiti razlog ako se to kasnije potvrdi kao poslovno pravilo.

---

# 42. Waiting Customer

Akcija:

```text
Wait for Customer
```

Status prikazuje:

```text
WAITING CUSTOMER
SLA PAUSED
```

ako policy pauzira Resolution SLA.

UI može upozoriti ako nije poslat prethodni customer reply, ali to ne mora uvek blokirati akciju.

---

# 43. Waiting Provider

Akcija:

```text
Wait for Provider
```

Ako Provider Case nije vezan:

```text
No provider case linked.
[Add Provider Case]
```

---

# 44. Provider Case UX

Panel:

```text
Provider
A1

Provider Ticket
A1-INC-981223

Status
Open

Last Update
11:15
```

Akcije:

- Add Provider Case;
- Update;
- Close;
- Copy Technical Summary.

---

# 45. Resolve Ticket UX

Akcija:

```text
Resolve Ticket
```

Forma:

```text
Resolution Code
Resolution Summary
Optional Internal Note
```

Resolution Codes:

- Fixed;
- Configuration Change;
- User Guidance;
- Provider Resolved;
- No Fault Found;
- Duplicate;
- Workaround;
- Other.

`Close` treba da bude sekundarna akcija.

---

# 46. Unknown Sender UX

Mora biti vrlo jasno:

```text
⚠ NEPREPOZNAT POŠILJALAC
```

Context:

```text
Sender
name@example.com

Company
Not identified

[Link Existing Company]
[Create Contact]
[Mark as Spam]
```

Unknown Sender tiket ostaje u operativnom workflow-u.

---

# 47. Triage UX

Checklist:

```text
Company              ✓
Contact               ✓
Location              !
Primary Service       !
Category              ✓
Priority              ✓
Queue                 ✓
```

Cilj je da operator odmah vidi šta nedostaje pre punog rada na incidentu.

---

# 48. Service Suggestion UX

Predlog mora biti označen kao predlog:

```text
Suggested Service
★ Internet DIA 500/500
Based on client/location context

[Confirm] [Select Another]
```

Ne prikazivati AI/heuristički predlog kao konačnu činjenicu.

---

# 49. Related / Duplicate Ticket UX

Ako postoji potencijalni duplikat:

```text
Possible related open ticket

IT011-2026-001210
Internet outage — same location/service

[View] [Link as Related] [Mark Duplicate]
```

Nema automatskog merge-a bez potvrde operatera.

---

# 50. Major Incident UX

Parent incident:

```text
MAJOR INCIDENT
Provider optical outage
```

Child tiket:

```text
Linked to Major Incident
MI-2026-004
```

Prikaz:

- broj affected clients;
- broj child tickets;
- provider;
- current status.

---

# 51. Notifications UX

Notification drawer grupisati:

```text
Today
Yesterday
Earlier
```

Tipovi:

- Critical Ticket;
- Assigned to Me;
- Customer Reply;
- SLA Warning;
- SLA Breach;
- Contract Expiry;
- Mention.

Važne greške ne smeju postojati samo kao kratki toast.

---

# 52. Toast, empty, loading i error states

## Toast

Za kratke potvrde:

```text
Ticket assigned successfully.
Internal note added.
Customer reply queued for sending.
```

## Empty State

Primer:

```text
Nema nedodeljenih tiketa.
```

Bez nepotrebnih infantilnih ilustracija.

## Loading

- skeleton za list/detail;
- spinner za kratku akciju;
- bez prazne bele stranice.

## Error

Prikazati:

- šta nije uspelo;
- Retry;
- reference/request ID gde postoji.

Ne prikazivati raw stack trace.

---

# 53. Forms

Forme grupisati u logične sekcije.

Primer Company:

```text
Basic Information
Contact Information
Address
Business Roles
Status
Notes
```

Required polja jasno označiti.

Validation prikazati uz konkretno polje.

Standard:

```text
Save
Cancel
```

Autosave se ne koristi kao default za kritične poslovne podatke.

---

# 54. Destructive i rizične akcije

Preferirati:

```text
Deactivate
Archive
Terminate
```

umesto fizičkog Delete-a.

Confirmation dialog za:

- deactivate company;
- terminate service;
- cancel ticket;
- disable user;
- remove role;
- delete attachment gde je dozvoljeno.

---

# 55. Drawer / Modal / Page pravilo

## Drawer

- quick edit;
- create contact;
- assignment;
- Provider Case;
- filter panel.

## Modal

- confirmation;
- Resolve Ticket;
- simple selection;
- kratka destruktivna akcija.

## Full Page

- Company Detail;
- Contract Detail;
- Customer Service Detail;
- Ticket Detail;
- kompleksne edit forme.

---

# 56. Accessibility

Minimalno:

- keyboard navigation;
- jasan focus state;
- semantic HTML;
- input labels;
- dovoljno veliki click targeti;
- statusi ne zavise samo od boje;
- dobar kontrast;
- aria label/tooltip za icon-only kontrole.

---

# 57. Keyboard shortcuts

MVP obavezno razmotriti:

```text
Ctrl + K → Global Search
```

Post-MVP power-user shortcuts:

```text
C → Create Ticket
R → Reply Customer
N → Internal Note
A → Assign
```

Ne aktivirati shortcut dok korisnik piše u input/textarea/editor.

---

# 58. Date i vreme

Default prikaz:

```text
25.08.2026 14:32
```

Relativno:

```text
pre 4 min
```

Tooltip može prikazati pun timestamp.

Default aplikaciona timezone je **`Europe/Belgrade`** (`OQ-26`).

SLA koristi timezone definisan SLA policy-jem, ne browser timezone kao poslovni source-of-truth.

Ako se prikazano vreme razlikuje od SLA timezone-a, UI to mora jasno da naznači.

---

# 59. Jezik

Primarni UI može biti srpski.

Arhitektura treba da omogući English UI kasnije.

Email template MVP:

```text
SR
EN
```

Tekstove ne hardcode-ovati proizvoljno kroz komponente ako se može koristiti centralni translation model.

---

# 60. Konzistentna terminologija

Koristiti konzistentno:

```text
Klijent
Kontakt
Lokacija
Ugovor
Usluga
Provajder
Oprema
Tiket
Queue / Red
Dodeljen
Interna napomena
Odgovor klijentu
SLA
```

Tehnički termini mogu ostati na engleskom kada su jasniji IT011 timu.

---

# 61. Cross-module navigation

Iz ključnih entiteta omogućiti kontekstualno kretanje:

```text
Ticket
→ Client
→ Location
→ Service
→ Asset
```

i obrnuto:

```text
Asset
→ Ticket History
```

Svaki entitet treba da ima stabilan URL.

Primer:

```text
/companies/{id}
/locations/{id}
/services/{id}
/tickets/{ticketNumber}
```

Aplikacija koristi same-origin model (`DEC-03`):

```text
portal.it011.com/*      → aplikacione rute
portal.it011.com/api/*  → API
```

`/api/*` je rezervisan prefiks i ne koristi se za aplikacione rute.

---

# 62. URL i view state

Filteri i search state poželjno čuvati u URL-u:

```text
/tickets?queue=NOC&priority=CRITICAL
```

Browser Back mora raditi očekivano.

Ovo omogućava i deljenje linka ka konkretnom filtriranom prikazu.

---

# 63. Permission-sensitive UI

NOC / Servis ne vide:

- Customer MRC;
- Provider MRC;
- OTC;
- maržu.

Sales / Management / Finance mogu videti finansijske sekcije prema permission-u.

System Administrator ne dobija automatski poslovno-finansijski ili HR pregled.

Permission mora biti enforced na backend-u; UI samo reflektuje dozvolu.

---

# 64. Client 360 po roli

Isti ekran, različita vidljivost sekcija.

NOC fokus:

```text
Services
Technical Data
Assets
Tickets
SLA
```

Sales fokus:

```text
Contracts
Commercial Data
Contacts
Services
```

Ne praviti dve odvojene aplikacije za različite sektore.

---

# 65. Documents UX

Upload:

- drag & drop;
- file picker.

Lista:

```text
Filename
Type
Size
Uploaded By
Date
Status
```

Scan state:

```text
Scanning...
Clean
Blocked
```

Blocked fajl nije dostupan za otvaranje/download.

---

# 66. Reports UX

Reports su filter-first.

Primer:

```text
Period
Client
Queue
Priority
Status
```

Rezultat:

- KPI;
- tabela;
- jednostavan chart kada je koristan;
- Excel export.

Excel export mora poštovati permissions.

---

# 67. Chart pravila

Koristiti samo kada vizuelizacija daje jasnu vrednost.

Dobro:

- ticket volume over time;
- SLA breach trend;
- tickets by category.

Izbegavati:

- dekorativne grafikone;
- mnogo pie chart-ova;
- grafikone koji ponavljaju broj već prikazan kao KPI.

---

# 68. Performance UX

Obavezno:

- server-side pagination;
- debounced search;
- lazy load Client 360 tabova;
- ne učitavati sve istorijske podatke odjednom;
- background email send;
- cache reference podataka gde je bezbedno.

Aplikacija ne treba da čeka email slanje da bi vratila UI kontrolu operateru.

---

# 69. Saved Views — post-MVP

Sačuvati:

- filtere;
- sorting;
- kolone;
- density.

Primer:

```text
NOC Critical
Moji otvoreni
CBS incidenti
Provider Waiting
```

---

# 70. Design Component Library

Claude Design treba da definiše najmanje:

```text
AppShell
Sidebar
TopBar
GlobalSearch
PageHeader
Breadcrumbs

Button
IconButton
Badge
StatusBadge
PriorityBadge
SlaBadge

Input
Textarea
Select
Combobox
MultiSelect
DatePicker
Checkbox
Radio
Switch

Table
DataGrid
Pagination
FilterBar
FilterChip

Card
StatCard
InfoPanel
Alert
Toast
EmptyState

Tabs
Drawer
Modal
DropdownMenu
Tooltip

Timeline
TimelineItem
EmailMessageCard
InternalNoteCard
SystemEventCard

TicketContextPanel
AssignmentControl
QueueSelector
SlaPanel
ProviderCaseCard
```

---

# 71. Design tokens

Centralno definisati:

- spacing;
- typography;
- font sizes;
- line heights;
- border radius;
- shadows;
- surfaces;
- semantic colors;
- focus ring;
- transition durations.

Ne hardcode-ovati proizvoljne vrednosti u svakoj komponenti.

---

# 72. Ikonografija

Koristiti jednu konzistentnu icon biblioteku.

Ikone su podrška tekstu, ne zamena za tekst kod kritičnih akcija.

Dobro:

```text
[icon] Reply Customer
```

Loše:

```text
samo nejasna ikona
```

za važnu operativnu akciju.

---

# 73. UI states koje dizajn mora obraditi

Za svaki ključni ekran:

```text
Normal
Loading
Empty
Error
Permission Denied
Partial Data
Warning/Critical
```

Za Ticket Detail posebno:

```text
Unassigned
Critical
Waiting Customer
Waiting Provider
Resolved
Failed Outgoing Email
Unknown Sender
```

---

# 74. Prototype priority za Claude Design

Ne dizajnirati sve ekrane odjednom.

Redosled:

```text
1. Global App Shell
2. NOC Ticket List
3. Ticket Detail
4. Client 360 Overview
5. Customer Service Detail
6. Dashboard
7. CRM Lists / Forms
8. Admin Screens
```

Ticket List, Ticket Detail i Client 360 su najvažniji UX centri proizvoda.

---

# 75. Dokumenti koje Claude Design mora dobiti

Primarni input:

```text
01-PROJECT-SCOPE.md
03-ROLES-AND-PERMISSIONS.md
04-CRM-DATA-MODEL.md
05-TICKETING-SPECIFICATION.md
07-UI-UX-SPECIFICATION.md
```

Tehnički kontekst:

```text
02-SYSTEM-ARCHITECTURE.md
06-MVP-IMPLEMENTATION-PLAN.md
```

---

# 76. Claude Design guardrails

Claude Design ne sme samostalno da:

- menja Ticket statuse;
- menja Priority model;
- menja SLA logiku;
- spaja Internal Note i Customer Reply;
- uklanja Unknown Sender flow;
- izmišlja klijentski portal;
- prikazuje finansije NOC/Servis korisnicima;
- menja CRM relacije;
- skriva Critical/SLA stanje iza hover-a;
- uklanja poslovno obavezna polja zato što vizuelno smetaju.

Ako UX predlog zahteva poslovnu promenu, promena se prvo odobrava i upisuje u odgovarajući `.md` dokument.

---

# 77. Predlog prvog Claude Design prompt-a

```text
Analiziraj kompletnu dokumentaciju IT011 CRM/Intranet projekta,
sa posebnim fokusom na:

- 01-PROJECT-SCOPE.md
- 03-ROLES-AND-PERMISSIONS.md
- 04-CRM-DATA-MODEL.md
- 05-TICKETING-SPECIFICATION.md
- 07-UI-UX-SPECIFICATION.md

Ne menjaj poslovnu logiku.

Prvo napravi UI/UX design review i predlog design sistema.

Zatim dizajniraj samo sledeće ekrane:

1. Global App Shell
2. NOC Ticket List
3. Ticket Detail sa timeline-om i desnim Client Context panelom
4. Client 360 Overview
5. Customer Service Detail

Dizajn mora biti desktop-first, data-dense, profesionalan i optimizovan
za svakodnevni rad zaposlenih IT011.

Posebno obradi sledeća stanja:

- Critical Ticket
- SLA Risk
- Waiting Provider
- Unknown Sender
- Failed Outgoing Email
- Internal Note vs Reply Customer
- permission-sensitive finansijski podaci

Pre finalnog dizajna navedi svaku UX odluku koja bi mogla promeniti
poslovni workflow i traži odobrenje umesto da je samostalno menjaš.
```

---

# 78. UI/UX acceptance kriterijumi

Dizajn se ne smatra odobrenim ako:

- Critical tiket nije odmah uočljiv;
- firma i lokacija nisu vidljive bez dodatnog klika;
- nije jasno da li korisnik piše Internal Note ili Customer Reply;
- SLA nije vidljiv na Ticket Detail-u;
- NOC mora da otvara više stranica samo da pronađe Circuit ID ili provider;
- finansijski podaci se prikazuju NOC/Servis roli;
- Unknown Sender nije jasno označen;
- failed outgoing email izgleda kao uspešno poslat;
- Ticket ID se teško pronalazi;
- nije jasno razlikovan `Resolved` od `Closed`;
- UI se oslanja samo na boju za status/priority;
- ticket lista ne može da prikaže najmanje 25–50 korisnih redova na standardnom desktop ekranu;
- context navigation između Company/Location/Service/Asset/Ticket nije jasna;
- responsive dizajn narušava desktop produktivnost.

---

# 79. Finalna UI/UX odluka

IT011 CRM/Intranet platforma treba da se ponaša kao:

> brz interni operativni alat u kome korisnik u svakom trenutku zna gde se nalazi, na kom klijentu radi, koja lokacija i usluga su pogođene, koji je prioritet, koji SLA važi i koja mu je sledeća dozvoljena akcija.

Najvažniji UX centri sistema su:

```text
Ticket List
Ticket Detail
Client 360
Customer Service Detail
Global Search
Dashboard
```

Vizuelni dizajn podržava poslovni workflow; ne menja ga.
