# IT011 CRM / Intranet Platforma
## 04 — CRM Data Model

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform  
**Oblast:** CRM Core Data Model  
**Baza:** PostgreSQL

---

# 1. Cilj dokumenta

Ovaj dokument definiše osnovni relacioni model CRM dela IT011 platforme.

Model mora da podrži:

- jednu firmu sa više lokacija;
- više kontakt osoba po firmi;
- kontakt osobu povezanu sa jednom, više ili svim lokacijama;
- više ugovora po firmi;
- ugovor koji može pokrivati jednu, više ili sve lokacije;
- više usluga unutar jednog ugovora;
- ISP uslugu vezanu za konkretnu lokaciju;
- IT održavanje koje može važiti za više lokacija;
- provajdere i podprovajdere;
- tehničke podatke usluga;
- MRC / OTC komercijalne podatke;
- opremu / assets;
- dokumentaciju;
- događaje;
- kasnije povezivanje sa Ticketing sistemom.

---

# 2. Osnovni principi modela

## 2.1 Interni ID i poslovni ID nisu isto

Primarni ključevi baze treba da budu interni identifikatori.

Preporuka:

```text
id UUID PRIMARY KEY
```

Poslovni identifikatori ostaju zasebna polja.

Primer:

```text
Contract:
id = 53b7...
contract_number = IT011-UG-2026-014

Ticket:
id = c8d1...
ticket_number = IT011-2026-001247
```

Korisnici u UI-u vide poslovni broj, ne UUID.

---

## 2.2 Istorijski podaci se ne brišu

Za ključne poslovne entitete koristiti:

- Active;
- Inactive;
- Archived;
- Expired;
- Terminated;

u zavisnosti od entiteta.

Fizičko brisanje treba ograničiti na podatke koji još nisu deo poslovne istorije.

---

## 2.3 Finansijski i tehnički podaci su odvojeni permission domeni

Backend mora moći da vrati osnovne podatke o usluzi bez vraćanja:

- MRC;
- OTC;
- provider cost;
- marže.

Isto važi za tehničke detalje.

---

# 3. Pregled glavnih entiteta

```text
COMPANY
│
├── COMPANY ROLES
├── CONTACTS
│    └── CONTACT ↔ LOCATION
│
├── LOCATIONS
│
├── CONTRACTS
│    ├── AMENDMENTS / VERSIONS
│    └── CUSTOMER SERVICES
│
├── CUSTOMER SERVICES
│    ├── SERVICE CATALOG
│    ├── LOCATIONS
│    ├── PROVIDERS
│    ├── TECHNICAL DATA
│    ├── SLA REFERENCE
│    └── ASSETS
│
├── DOCUMENTS
├── EVENTS
└── TICKETS
     └── definisano detaljno u 05-TICKETING-SPECIFICATION.md
```

---

# 4. Company

Tabela:

`companies`

Company predstavlja pravno ili poslovno lice u sistemu.

Može biti:

- Client;
- Prospect;
- Provider;
- Supplier;
- Partner.

Jedna kompanija može imati više uloga istovremeno.

## Predložena polja

```text
id
legal_name
short_name
tax_id
registration_number
country_code
city
address_line
postal_code
website
general_email
general_phone
account_manager_user_id
status
notes
created_at
updated_at
created_by
updated_by
```

## Status

```text
ACTIVE
INACTIVE
ARCHIVED
```

## Account Manager

**Status: ZAKLJUČANO (`GAP-06` / `OQ-28`).**

```text
account_manager_user_id   nullable FK -> users.id
```

Predstavlja **primarnog Sales / Account Manager-a** firme.

- polje je **nullable** — firma ne mora imati dodeljenog account manager-a;
- za MVP postoji **jedan primarni Account Manager po firmi**;
- **N:N account manager model se ne uvodi sada.**

Ovo polje je osnov za permission scope `OWNED_COMPANIES`
(`03-ROLES-AND-PERMISSIONS.md` §26):

```text
OWNED_COMPANIES
    ↓
companies.account_manager_user_id = current_user.id
```

Firma bez upisanog account manager-a nije vidljiva kroz `OWNED_COMPANIES` scope —
vidljiva je samo kroz `ALL`.

Korisnik se **ne briše** kada napusti IT011 (`03-ROLES-AND-PERMISSIONS.md` §30), pa
FK ostaje validan i za deaktivirane naloge. Prenos vlasništva nad firmom je poslovna
akcija, ne posledica deaktivacije naloga.

## Napomena

`legal_name` ne treba koristiti kao jedinstveni tehnički ključ.

Za Srbiju PIB može biti unique kada postoji, ali model mora podržati i strane kompanije koje nemaju isti format identifikatora.

---

# 5. Company Roles

Tabela:

`company_roles`

Definiše dostupne poslovne uloge:

```text
CLIENT
PROSPECT
PROVIDER
SUPPLIER
PARTNER
```

Veza:

`company_role_assignments`

```text
id
company_id
role_code
created_at
```

Relacija:

```text
Company N ↔ N CompanyRole
```

Ovo omogućava da, na primer, ista firma bude i dobavljač i provider.

---

# 6. Location

Tabela:

`locations`

Lokacija predstavlja fizički objekat ili poslovnu lokaciju kompanije.

## Predložena polja

```text
id
company_id
name
location_code
address_line
postal_code
city
country_code
timezone
latitude
longitude
working_hours_note
technical_note
is_primary
status
created_at
updated_at
created_by
updated_by
```

## Primeri naziva

```text
Beograd HQ
Novi Sad Office
Warehouse Dobanovci
Vienna Office
Data Center
Hotel Crystal
```

## Status

```text
ACTIVE
INACTIVE
CLOSED
```

## Relacije

```text
Company 1 → N Location
Location N ↔ N Contact
Location N ↔ N CustomerService
Location 1 → N Asset
Location 1 → N Ticket
```

---

# 7. Contact

Tabela:

`contacts`

Kontakt pripada kompaniji.

## Predložena polja

```text
id
company_id
first_name
last_name
job_title
email
secondary_email
phone
mobile
preferred_language
is_primary
is_authorized_ticket_contact
status
notes
created_at
updated_at
created_by
updated_by
```

## Status

```text
ACTIVE
INACTIVE
FORMER
```

Bivši kontakt se ne briše jer stari tiketi i email komunikacija moraju ostati povezani sa istorijskom osobom.

---

# 8. Contact Roles

Tabela:

`contact_roles`

Početne vrednosti:

```text
PRIMARY_CONTACT
IT_CONTACT
TECHNICAL_CONTACT
FINANCE
MANAGEMENT
ADMINISTRATION
EMERGENCY_24_7
```

Veza:

`contact_role_assignments`

```text
id
contact_id
role_code
created_at
```

Jedan kontakt može imati više funkcija.

---

# 9. Contact ↔ Location

Tabela:

`contact_locations`

```text
id
contact_id
location_id
is_primary_for_location
created_at
```

Relacija:

```text
Contact N ↔ N Location
```

Za kontakt koji važi za sve lokacije mogu se koristiti dva modela:

### Preporučeni model

U `contacts` dodati:

```text
location_scope = ALL | SELECTED
```

Ako je `ALL`, nije potrebno kreirati zapis za svaku lokaciju.

Ako je `SELECTED`, koriste se `contact_locations`.

Ovo sprečava potrebu da se kontakt ručno dodaje na svaku novu lokaciju kada je on globalni kontakt firme.

---

# 10. Contract

Tabela:

`contracts`

Ugovor pripada klijentu.

## Predložena polja

```text
id
company_id
contract_number
title
contract_type
status
signed_at
valid_from
valid_until
termination_notice_days
auto_renewal
auto_renewal_period_months
currency
description
internal_note
created_at
updated_at
created_by
updated_by
```

## Status

```text
DRAFT
ACTIVE
EXPIRING
EXPIRED
TERMINATED
ARCHIVED
```

`EXPIRING` može biti izračunat sistemski, a ne nužno trajno sačuvan status.

---

# 11. Contract Location Scope

Ugovor može imati:

```text
SINGLE
SELECTED
ALL
```

Polje:

```text
location_scope
```

Za `SINGLE` i `SELECTED` koristi se tabela:

`contract_locations`

```text
id
contract_id
location_id
created_at
```

Kod IT održavanja moguće je:

```text
location_scope = ALL
```

Kod ISP ugovora tipično:

```text
location_scope = SINGLE
```

Ipak, stvarna operativna veza sa lokacijom treba pre svega da bude određena kroz Customer Service.

---

# 12. Contract Amendments / Aneksi

Aneks ne treba modelovati samo kao kopiju bez veze sa originalom.

Tabela:

`contract_amendments`

```text
id
contract_id
amendment_number
title
signed_at
valid_from
description
document_id
created_at
created_by
```

Aneks može:

- menjati cenu;
- menjati lokacije;
- dodavati uslugu;
- gasiti uslugu;
- menjati SLA;
- produžiti trajanje ugovora.

Promene nad Customer Service podacima moraju ostati istorijski pratljive.

---

# 13. Contract Versions

Za ugovore gde je potrebna puna istorija izmena može se koristiti:

`contract_versions`

```text
id
contract_id
version_number
effective_from
effective_until
snapshot_data
created_at
created_by
```

Ovo nije obavezno koristiti za svaku malu izmenu u MVP-u.

Audit log ostaje primarni mehanizam za praćenje standardnih promena.

---

# 14. Service Catalog

Tabela:

`service_catalog`

Predstavlja vrstu usluge, a ne konkretnu uslugu klijenta.

## Predložena polja

```text
id
code
name
category
description
default_responsible_department
is_active
technical_schema_id
created_at
updated_at
```

## Primeri

```text
INET_DIA    Internet DIA
L2          Layer 2
L3          Layer 3
MPLS        MPLS
VPN         VPN
M365        Microsoft 365
IT_MAINT    Managed IT Support
HOSTING     Hosting
HOUSING     Housing
VOIP        VoIP
BACKUP      Backup
SECURITY    Security Service
```

---

# 15. Service Categories

Opciona tabela:

`service_categories`

Primer:

```text
CONNECTIVITY
MANAGED_IT
CLOUD
VOICE
HOSTING
SECURITY
BACKUP
OTHER
```

Ovo olakšava:

- filtriranje;
- reporting;
- ticket routing;
- UI organizaciju.

---

# 16. Customer Service

Tabela:

`customer_services`

Ovo je jedan od najvažnijih entiteta celog sistema.

Predstavlja konkretnu uslugu koju IT011 pruža konkretnom klijentu.

## Predložena polja

```text
id
company_id
contract_id
service_catalog_id
service_name
service_reference
status
activation_date
deactivation_date
location_scope
responsible_department_id
sla_policy_id
currency
customer_mrc
customer_otc
internal_note
created_at
updated_at
created_by
updated_by
```

## Status

```text
PLANNED
ACTIVE
SUSPENDED
TERMINATED
EXPIRED
ARCHIVED
```

## Primer

```text
Company:
ABC Company

Service:
Internet DIA

Service Name:
DIA 500/500 - Beograd HQ

Contract:
IT011-UG-2026-014

Status:
ACTIVE
```

---

# 17. Customer Service Location Scope

Customer Service može važiti za:

```text
SINGLE
SELECTED
ALL
```

Tabela:

`customer_service_locations`

```text
id
customer_service_id
location_id
is_primary
created_at
```

## Primer 1 — ISP

```text
Internet DIA
location_scope = SINGLE

Location:
Beograd HQ
```

## Primer 2 — IT održavanje

```text
Managed IT Support
location_scope = SELECTED

Locations:
Beograd
Novi Sad
Niš
```

ili:

```text
location_scope = ALL
```

Ako je scope `ALL`, nova lokacija firme nije automatski nužno komercijalno pokrivena ukoliko ugovor nalaže drugačije.

Zbog toga treba podržati opciju:

```text
include_future_locations = true | false
```

Podrazumevana vrednost:

```text
false
```

---

# 18. Customer Service Financial Data

Komercijalni podaci se čuvaju na Customer Service nivou gde god je moguće.

Polja:

```text
customer_mrc
customer_otc
currency
```

Provider troškovi se ne stavljaju direktno samo u Customer Service ako postoji više providera.

Za provider troškove koristi se relacija `customer_service_providers`.

Backend permission (`DEC-13`, `03-ROLES-AND-PERMISSIONS.md` §15):

```text
crm.service.finance.customer.view     customer_mrc, customer_otc
crm.service.finance.customer.edit

crm.service.finance.provider.view     provider_mrc, provider_otc
crm.service.finance.provider.edit
```

Customer i provider strana su **odvojene dozvole**. Polja iz `customer_services`
(`customer_mrc`, `customer_otc`) štiti customer strana; polja iz
`customer_service_providers` (`provider_mrc`, `provider_otc`) štiti provider strana.

---

# 19. Provider

Provider se ne modeluje kao potpuno odvojena vrsta firme.

Provider je:

```text
Company + PROVIDER role
```

Provider-specific profil:

`provider_profiles`

```text
id
company_id
noc_email
noc_phone
emergency_phone
support_portal_url
fault_reporting_method
support_hours
account_manager_name
account_manager_email
technical_contact_note
notes
created_at
updated_at
```

---

# 20. Customer Service ↔ Provider

Tabela:

`customer_service_providers`

Omogućava više providera za jednu uslugu.

## Polja

```text
id
customer_service_id
provider_company_id
provider_role
provider_service_reference
provider_circuit_id
provider_account_number
provider_mrc
provider_otc
currency
sla_note
support_note
is_primary
valid_from
valid_until
created_at
updated_at
```

## Provider Role primer

```text
PRIMARY_CARRIER
BACKUP_CARRIER
LAST_MILE
HOSTING_PROVIDER
LICENSE_PROVIDER
OTHER
```

---

# 21. Marža

Marža se prvenstveno izračunava, ne unosi ručno.

Marža **nema sopstvenu dozvolu**. Prikazuje se samo kada korisnik ima **obe** strane
izračuna — `crm.service.finance.customer.view` i `crm.service.finance.provider.view`
(`DEC-13`, `03-ROLES-AND-PERMISSIONS.md` §15).

Ako nedostaje bilo koja od dve dozvole, backend ne vraća ni izračunatu maržu ni polja
iz kojih bi se mogla rekonstruisati.

Primer:

```text
Monthly Gross Difference =
Customer MRC
-
SUM(Active Provider MRC)
```

Ne treba čuvati izračunatu maržu kao jedini izvor istine.

Reporting sloj može koristiti:

- customer_mrc;
- provider_mrc;
- dodatne troškove kada budu definisani.

---

# 22. Technical Schema

Različiti tipovi usluga imaju različita tehnička polja.

Predlog entiteta:

`technical_schemas`

```text
id
name
version
service_catalog_id
is_active
created_at
```

Tabela:

`technical_field_definitions`

```text
id
technical_schema_id
field_key
label
data_type
is_required
is_searchable
is_sensitive
display_order
validation_rule
options
```

Primer:

```text
field_key: circuit_id
label: Circuit ID
data_type: STRING
is_searchable: true
```

---

# 23. Customer Service Technical Data

Tabela:

`customer_service_technical_data`

Moguća implementacija:

```text
id
customer_service_id
schema_version
data JSONB
created_at
updated_at
```

JSONB omogućava fleksibilnost, ali searchable tehnička polja kao:

- Circuit ID;
- public IP;
- serial number;

moraju imati odgovarajuće indekse ili izdvojene kolone/index projection kada bude potrebno.

---

# 24. Primer ISP tehničke šeme

```text
bandwidth_down
bandwidth_up
bandwidth_unit
connection_type
circuit_id
public_ip
subnet
gateway
vlan_id
cpe_vendor
cpe_model
cpe_serial
demarcation_point
activation_reference
```

---

# 25. Primer Microsoft 365 tehničke šeme

```text
tenant_id
tenant_name
primary_domain
license_summary
renewal_date
support_model
```

Credentials se ne čuvaju u ovoj strukturi.

---

# 26. Asset

Tabela:

`assets`

Predstavlja fizičku ili logičku opremu relevantnu za klijenta.

## Polja

```text
id
company_id
location_id
asset_type_id
manufacturer
model
serial_number
asset_tag
hostname
ip_address
mac_address
ownership
status
installed_at
warranty_until
provider_company_id
notes
vault_reference
created_at
updated_at
created_by
updated_by
```

## Ownership

```text
IT011
CLIENT
PROVIDER
OTHER
```

## Status

```text
IN_STOCK
ACTIVE
SPARE
FAULTY
REPAIR
RETIRED
LOST
ARCHIVED
```

---

# 27. Asset Types

Tabela:

`asset_types`

Primeri:

```text
FIREWALL
ROUTER
SWITCH
ACCESS_POINT
SERVER
WORKSTATION
LAPTOP
PRINTER
UPS
NAS
PHONE
MODEM
CPE
OTHER
```

---

# 28. Asset ↔ Customer Service

Jedan asset može podržavati više usluga.

Jedna usluga može imati više asset-a.

Tabela:

`asset_customer_services`

```text
id
asset_id
customer_service_id
relation_type
created_at
```

Primer `relation_type`:

```text
PRIMARY_DEVICE
CPE
ROUTER
FIREWALL
DEPENDENCY
OTHER
```

---

# 29. Service Contacts

Pored opštih kontakata firme, određena usluga može imati specifične kontakt osobe.

Tabela:

`customer_service_contacts`

```text
id
customer_service_id
contact_id
contact_role
is_primary
created_at
```

Primer:

```text
TECHNICAL_CONTACT
ESCALATION_CONTACT
BILLING_CONTACT
EMERGENCY_CONTACT
```

Ovo je posebno korisno kod velikih klijenata.

---

# 30. Documents

Tabela:

`documents`

Metadata:

```text
id
original_filename
stored_filename
storage_key
mime_type
size_bytes
checksum
document_type
uploaded_by
uploaded_at
status
```

Binary fajl se čuva u object storage-u.

---

# 31. Document Types

Primer:

```text
CONTRACT
AMENDMENT
OFFER
TECHNICAL_DOCUMENT
NETWORK_DIAGRAM
INVOICE_REFERENCE
SERVICE_REPORT
PHOTO
OTHER
```

---

# 32. Document Links

Jedan dokument može biti vezan za različite poslovne entitete.

Predlog:

`document_links`

```text
id
document_id
entity_type
entity_id
relation_type
created_at
```

Primer `entity_type`:

```text
COMPANY
LOCATION
CONTRACT
CUSTOMER_SERVICE
ASSET
TICKET
EVENT
```

Napomena:

Ovo je polymorphic relacija i nema klasičan FK prema svim mogućim tabelama.

Backend mora strogo validirati target entitet.

Ako tokom razvoja želimo maksimalnu DB referencijalnu kontrolu, mogu se koristiti posebne link tabele po entitetu.

## Autorizacija dokumenta

**Status: ZAKLJUČANO (`GAP-08`, `03-ROLES-AND-PERMISSIONS.md` §15b).**

`document_links` nije samo relacija — to je **nosilac autorizacionog konteksta**
dokumenta.

Dokument nasleđuje permission i scope svog parent entiteta:

```text
zahtev za dokument
      ↓
razreši parent iz document_links (entity_type + entity_id)
      ↓
proveri permission tog entiteta   npr. crm.contract.document.view
      ↓
proveri scope tog entiteta        SELF / TEAM / DEPARTMENT / OWNED_COMPANIES / ALL
      ↓
tek tada isporuči sadržaj
```

Zaključano pravilo:

> Poznavanje `documents.id` nikada nije dovoljan uslov za pristup.

Dokument bez validnog `document_links` zapisa se **ne servira** — ne postoji parent
entitet nad kojim bi se autorizacija razrešila. Zbog toga je konzistentnost ove tabele
security zahtev, ne samo zahtev integriteta podataka.

---

# 33. Events

Tabela:

`events`

Događaj nije tiket.

Predstavlja:

- podsetnik;
- poslovnu obavezu;
- kontrolu ugovora;
- sastanak;
- zakazanu intervenciju;
- administrativni događaj.

## Polja

```text
id
event_type
title
description
status
priority
start_at
due_at
completed_at
assigned_user_id
assigned_team_id
company_id
location_id
contract_id
customer_service_id
ticket_id
created_at
updated_at
created_by
```

---

# 34. Event Status

```text
OPEN
IN_PROGRESS
WAITING
COMPLETED
CANCELLED
```

Stari statusi iz prvobitne CRM dokumentacije mogu se mapirati u ovaj model.

---

# 35. Notes

Ne preporučuje se jedno generičko `notes` polje kao zamena za istoriju.

Za kratke trenutne napomene mogu postojati `notes` polja.

Za istorijski niz internih zapisa predvideti:

`entity_notes`

```text
id
entity_type
entity_id
visibility
content
created_by
created_at
```

Visibility:

```text
INTERNAL
TEAM
MANAGEMENT
```

MVP može ovaj model uvoditi samo tamo gde je potreban.

---

# 36. Ticket veze sa CRM-om

Detaljan Ticket model definiše se u `05-TICKETING-SPECIFICATION.md`.

CRM mora omogućiti sledeće FK / veze:

```text
Ticket → Company
Ticket → Contact
Ticket → Primary Location
Ticket → Primary Customer Service

Ticket ↔ Affected Locations
Ticket ↔ Affected Customer Services
Ticket ↔ Assets
```

Time Ticketing koristi CRM kao source-of-truth.

---

# 37. Prepoznavanje firme iz emaila

Za Email-to-Ticket potrebno je indeksirati:

```text
contacts.email
contacts.secondary_email
companies.general_email
```

Domen firme može biti poseban entitet:

`company_domains`

```text
id
company_id
domain
is_primary
is_ticket_matching_enabled
created_at
```

Primer:

```text
company:
ABC Company

domain:
abc.com
```

Na ovaj način domen se ne izvlači ad-hoc iz general_email polja.

---

# 38. Company Domains

Tabela:

`company_domains`

Polja:

```text
id
company_id
domain
is_primary
is_ticket_matching_enabled
status
created_at
```

Unique constraint:

```text
normalized domain
```

Izuzeci moraju biti mogući za shared/public domene gde automatsko matchovanje nije bezbedno.

Primer:

```text
gmail.com
outlook.com
yahoo.com
```

takvi domeni nikada ne treba automatski da identifikuju firmu.

---

# 39. Addresses

Za MVP može se adresa čuvati direktno u `companies` i `locations`.

Ako kasnije nastane potreba za kompleksnim adresnim modelom, može se izdvojiti `addresses` tabela.

Ne uvoditi dodatnu kompleksnost unapred bez potrebe.

---

# 40. Phone i Email normalizacija

Email:

- čuvati originalnu vrednost;
- za match koristiti lowercase normalized vrednost.

Telefon:

- čuvati format za prikaz;
- opciono čuvati normalized E.164 vrednost za pretragu.

---

# 41. Currency

Currency treba čuvati kao ISO 4217 code.

Primer:

```text
EUR
RSD
USD
CHF
```

Ne čuvati slobodan tekst poput:

```text
euro
din
€
```

u database poslovnim poljima.

---

# 42. Money polja

Ne koristiti floating-point tip za novac.

Preporuka:

```text
NUMERIC(18, 4)
```

ili drugi odgovarajući PostgreSQL `NUMERIC`.

---

# 43. Datumi i vreme

Za timestamp događaje koristiti timezone-aware timestamp.

PostgreSQL:

```text
TIMESTAMPTZ
```

Za čiste ugovorne datume bez vremena:

```text
DATE
```

Primer:

```text
valid_from DATE
valid_until DATE
created_at TIMESTAMPTZ
```

## Timezone

Default aplikaciona timezone je **`Europe/Belgrade`** (`OQ-26`).

SLA policy / calendar može imati sopstvenu eksplicitnu timezone vrednost.

Browser timezone korisnika nije autoritet za poslovno računanje vremena.

---

# 44. Audit fields

Ključni entiteti treba da imaju:

```text
created_at
created_by
updated_at
updated_by
```

Detaljna promena vrednosti ide u centralni Audit sistem.

---

# 45. Soft delete

Ne koristiti automatski `deleted_at` na svakoj tabeli.

Za poslovne entitete preferirati domain status.

`deleted_at` koristiti samo kada postoji jasna potreba da se objekat ukloni iz standardnog prikaza bez gubitka tehničkog zapisa.

---

# 46. Unique Constraints

Predvideti najmanje:

```text
companies:
tax_id + country kada je primenljivo

contacts:
ne forsirati global unique email
ali napraviti index na normalized email

contracts:
company_id + contract_number

service_catalog:
code

company_domains:
normalized domain

assets:
serial_number gde je primenljivo
ili company_id + asset_tag

customer_service_providers:
odgovarajući business uniqueness prema potrebi
```

Email ne treba globalno forsirati kao unique jer ista osoba može teoretski postojati u posebnim poslovnim kontekstima ili istorijskim zapisima.

---

# 47. Indexing — minimalni zahtevi

Indeksirati:

```text
companies.legal_name
companies.short_name
companies.tax_id
companies.account_manager_user_id

contacts.email_normalized
contacts.last_name

locations.company_id
locations.name

contracts.company_id
contracts.contract_number
contracts.valid_until
contracts.status

customer_services.company_id
customer_services.contract_id
customer_services.service_catalog_id
customer_services.status

customer_service_providers.provider_circuit_id

assets.serial_number
assets.asset_tag
assets.ip_address

company_domains.domain
```

Ticket indeksi biće definisani u Ticketing dokumentu.

---

# 48. Global Search

CRM model mora omogućiti globalnu pretragu po:

- nazivu firme;
- PIB-u;
- kontaktu;
- emailu;
- lokaciji;
- broju ugovora;
- Customer Service nazivu;
- Circuit ID-u;
- javnoj IP adresi;
- asset tag-u;
- serial number-u.

---

# 49. Client 360 Query Model

Client 360 ekran treba da može efikasno da dobije:

```text
Company
├── Contacts
├── Locations
├── Active Contracts
├── Active Customer Services
├── Assets
├── Open Tickets
├── Recent Tickets
├── Events
├── Documents
└── Recent Activity
```

Ne treba učitavati kompletne istorijske kolekcije odjednom.

Koristiti:

- pagination;
- lazy loading;
- tab-specific API endpoints.

---

# 50. Primer kompletnog odnosa — ISP

```text
Company
ABC Company

└── Location
    Beograd HQ

    └── Contract
        ISP-2026-014

        └── Customer Service
            Internet DIA 500/500

            ├── Provider
            │   Telekom Srbija
            │   Circuit ID: TS-998172
            │   Provider MRC: 280 EUR
            │
            ├── Customer Commercial
            │   Customer MRC: 450 EUR
            │
            ├── Technical Data
            │   Public IP
            │   Subnet
            │   Gateway
            │   VLAN
            │
            ├── Assets
            │   Fortigate 60F
            │
            └── Tickets
                IT011-2026-001247
```

---

# 51. Primer kompletnog odnosa — IT održavanje

```text
Company
ABC Company

└── Contract
    IT-MAINT-2026-003

    └── Customer Service
        Managed IT Support

        Location Scope:
        SELECTED

        ├── Beograd HQ
        ├── Novi Sad
        └── Niš

        SLA:
        Critical → 1h First Response
        High → 2h First Response
        Normal → 4h First Response
```

---

# 52. Obavezne projektne relacije

Zaključane relacije:

```text
Company N → 0..1 User          (account_manager_user_id)

Company 1 → N Location

Company 1 → N Contact

Contact N ↔ N Location

Company 1 → N Contract

Contract 1 → N CustomerService

ServiceCatalog 1 → N CustomerService

CustomerService N ↔ N Location

CustomerService N ↔ N Provider

Company 1 → N Asset

Location 1 → N Asset

Asset N ↔ N CustomerService

CustomerService N ↔ N Contact

Company 1 → N Event
```

Ticket relacije:

```text
Ticket N → 1 Company
Ticket N → 0..1 Contact
Ticket N → 0..1 Primary Location
Ticket N → 0..1 Primary CustomerService

Ticket N ↔ N Affected Locations
Ticket N ↔ N Affected CustomerServices
Ticket N ↔ N Assets
```

---

# 53. Šta se ne modeluje kao običan CRM podatak

Ne čuvati direktno u standardnim CRM tabelama:

- passwords;
- private keys;
- API secrets;
- recovery codes;
- kompletne mailbox credentials;
- druge tajne.

Za to se koristi eksterni Vault.

---

# 54. Migracija postojeće dokumentacije / podataka

Stara IT011 CRM dokumentacija predviđa:

- poslovne partnere;
- više tipova partnera;
- kontakte;
- ugovore;
- anekse;
- usluge;
- MRC / OTC;
- provider troškove;
- lokacije;
- opremu;
- događaje;
- Excel eksport.

Novi model zadržava ove poslovne koncepte, ali ih razdvaja u normalizovane entitete i dodaje:

- više lokacija po firmi;
- Customer Service kao poseban entitet;
- dinamičke tehničke podatke;
- više providera po usluzi;
- Asset model;
- granularne permissions;
- vezu sa Ticketing sistemom.

---

# 55. ER dijagram — konceptualni prikaz

```text
                          ┌──────────────────┐
                          │     COMPANY      │
                          └────────┬─────────┘
                                   │
                ┌──────────────────┼──────────────────┐
                │                  │                  │
                ▼                  ▼                  ▼
          ┌──────────┐       ┌──────────┐       ┌──────────┐
          │ CONTACT  │       │ LOCATION │       │ CONTRACT │
          └────┬─────┘       └────┬─────┘       └────┬─────┘
               │                   │                  │
               └───────N:N─────────┘                  │
                                                      ▼
                                           ┌──────────────────┐
                                           │ CUSTOMER SERVICE │
                                           └───────┬──────────┘
                                                   │
                       ┌───────────────────────────┼──────────────────────┐
                       │                           │                      │
                       ▼                           ▼                      ▼
                ┌────────────┐             ┌────────────┐         ┌──────────┐
                │  PROVIDER  │             │ TECH DATA  │         │  ASSET   │
                └────────────┘             └────────────┘         └────┬─────┘
                                                                       │
                                                                       ▼
                                                                  ┌──────────┐
                                                                  │  TICKET  │
                                                                  └──────────┘
```

Ticket ima direktnu vezu i sa Company, Contact, Location i Customer Service entitetima.

---

# 56. MVP obavezne CRM tabele

Za prvu funkcionalnu verziju obavezne su najmanje:

```text
companies
company_roles
company_role_assignments
company_domains

locations

contacts
contact_roles
contact_role_assignments
contact_locations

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

technical_schemas
technical_field_definitions
customer_service_technical_data

asset_types
assets
asset_customer_services

documents
document_links

events
```

Ticketing tabele biće navedene u sledećem dokumentu.

---

# 57. Šta ostavljamo za kasniju iteraciju

Nije neophodno zaključati pre MVP implementacije:

- kompleksan contract versioning engine;
- multi-currency conversion;
- automatski billing;
- invoicing;
- CMDB dependency graph;
- GIS prikaz lokacija;
- napredni custom field designer;
- BI warehouse;
- data retention po različitim kategorijama.

Arhitektura ne treba da blokira njihovo kasnije dodavanje.

---

# 58. Osnovna projektna odluka

CRM source-of-truth nije sam ugovor niti sama firma.

Operativni centar CRM modela čini:

```text
COMPANY
  ↓
CONTRACT
  ↓
CUSTOMER SERVICE
  ↓
LOCATION + PROVIDER + TECHNICAL DATA + ASSETS
  ↓
TICKETING
```

`Customer Service` je ključna veza između komercijalnog CRM dela i tehničkog Ticketing/NOC/Servis dela sistema.

---

# 59. Sledeći dokument

Nakon potvrde ovog modela prelazi se na:

`05-TICKETING-SPECIFICATION.md`

Taj dokument će detaljno definisati:

- Ticket entitete i tabele;
- Email-to-Ticket;
- threading;
- queue model;
- assignment;
- priority;
- Impact × Urgency;
- statuse;
- SLA;
- Provider Case;
- comments/messages;
- internal notes;
- notifications;
- automatske eskalacije;
- audit;
- Ticketing UI workflow.
