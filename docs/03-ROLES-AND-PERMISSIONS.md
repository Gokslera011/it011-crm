# IT011 CRM / Intranet Platforma
## 03 — Roles and Permissions

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform  
**Princip:** Least Privilege + RBAC + granular permissions

---

# 1. Cilj dokumenta

Ovaj dokument definiše način na koji se pristup sistemu kontroliše prema:

- korisniku;
- sektoru;
- timu;
- roli;
- konkretnim dozvolama;
- tipu podatka.

Cilj je da svaki korisnik vidi i menja samo ono što mu je potrebno za rad.

---

# 2. Osnovni princip

Pristup se ne određuje samo na osnovu naziva role.

Koristi se kombinacija:

```text
USER
  ↓
DEPARTMENT
  ↓
TEAM / QUEUE
  ↓
ROLE
  ↓
PERMISSIONS
```

Korisnik može imati:

- jednu primarnu rolu;
- dodatne role;
- članstvo u jednom ili više timova;
- posebne individualne permissions samo kada je opravdano.

---

# 3. Glavne role

Početne role:

- System Administrator
- Management
- Sales / Prodaja
- NOC Operator
- NOC Team Lead
- Service Operator
- Service Team Lead
- HR / Administration
- Finance / Accounting
- Read Only / Auditor

Dodatne role mogu biti uvedene kasnije bez promene osnovnog permission modela.

---

# 4. System Administrator

System Administrator upravlja tehničkim delom platforme.

Može da:

- upravlja korisnicima;
- upravlja rolama;
- upravlja permission definicijama;
- upravlja sektorima i timovima;
- upravlja queue-ovima;
- upravlja sistemskim podešavanjima;
- pregleda tehničke logove;
- rešava integracione probleme;
- upravlja Email-to-Ticket integracijom;
- upravlja Entra ID / SSO konfiguracijom;
- upravlja backup i infrastrukturnim podešavanjima kada su dostupna kroz aplikaciju.

System Administrator **ne dobija automatski pravo** da vidi:

- MRC koji klijent plaća;
- nabavne troškove;
- marže;
- HR podatke;
- poverljive management dokumente.

Ako je takav pristup potreban, dodeljuje se dodatna poslovna permission rola.

## Zabrana samododele privilegija

**Status: ZAKLJUČANO (`DEC-17`).**

System Administrator upravlja permission sistemom, ali ne sme biti u poziciji da tim
pravom zaobiđe sopstvena ograničenja.

Pravila:

- System Administrator **ne može menjati sopstvene role ni sopstvene permissions**;
- System Administrator **ne može sam sebi dodeliti Finance ni HR prava**;
- svaka izmena Finance ili HR privilegija **mora biti auditovana**;
- svaka izmena Finance ili HR privilegija **generiše security alert ka Management-u**.

Detaljno u §28a.

---

# 5. Management

Management ima širok poslovni pregled.

Podrazumevana prava:

- pregled svih klijenata;
- pregled svih lokacija;
- pregled kontakata;
- pregled svih ugovora;
- pregled Customer Services;
- pregled MRC/OTC podataka;
- pregled troškova provajdera;
- pregled marže;
- pregled svih tiketa;
- pregled SLA statistike;
- pregled izveštaja;
- pregled audit podataka u poslovnom kontekstu.

Management ne mora imati:

- administraciju korisnika;
- menjanje permission sistema;
- tehničku konfiguraciju aplikacije.

---

# 6. Sales / Prodaja

Prodaja je primarno odgovorna za CRM i komercijalne podatke.

Može da:

- kreira i menja klijente;
- kreira i menja kontakte;
- kreira i menja lokacije;
- kreira i menja ugovore;
- kreira i menja komercijalne stavke usluga;
- vidi Customer MRC/OTC (`crm.service.finance.customer.view`);
- dodaje dokumentaciju uz ugovore;
- prati ugovore pred istekom;
- vidi relevantne tikete klijenata.

## Finansijska prava Prodaje

**Status: ZAKLJUČANO.**

Prodaja po default-u ima **samo customer stranu** finansijskog izračuna:

| Dozvola | Default za Sales |
|---|---|
| `crm.service.finance.customer.view` | **Da** |
| `crm.service.finance.customer.edit` | prema postojećoj Sales odgovornosti za komercijalne stavke |
| `crm.service.finance.provider.view` | **Ne** |
| `crm.service.finance.provider.edit` | **Ne** |
| Marža | **Ne** — zahteva obe strane izračuna (§15) |

Prodaja vidi šta klijent plaća IT011, ali **ne vidi nabavnu cenu** ni maržu.

Provider finance prava mogu kasnije biti **eksplicitno dodeljena** konkretnom Sales
korisniku ili izvedenoj roli ako postoji poslovna potreba, ali **nisu deo default
Sales role**. Takva dodela ide kroz standardni permission model i auditira se kao i
svaka druga izmena Finance privilegija (§28a).

Ovo je razlog zbog kojeg je `DEC-13` podela uopšte uvedena: default Sales rola je
upravo slučaj u kome je potrebna jedna strana bez druge.

Prodaja je i nosilac vlasništva nad klijentom: korisnik iz Prodaje može biti
upisan kao `companies.account_manager_user_id` i tada radi u `OWNED_COMPANIES`
scope-u (§26, `GAP-06`).

Prodaja ne mora imati pravo da:

- menja tehničke parametre aktivnih usluga;
- zatvara NOC/Servis tikete;
- menja SLA operativna vremena bez odgovarajuće dodatne permission;
- administrira korisnike.

---

# 7. NOC Operator

NOC Operator ima pristup tehničkim i operativnim podacima potrebnim za NOC rad.

Može da vidi:

- klijenta;
- kontakte;
- lokacije;
- naziv i status ugovora;
- datum važenja ugovora;
- Customer Services;
- SLA;
- providera;
- Circuit ID;
- IP podatke;
- VLAN;
- CPE;
- druge tehničke parametre;
- povezane Assets;
- relevantne tikete;
- istoriju tehničkih intervencija.

NOC Operator ne vidi podrazumevano:

- MRC klijenta;
- MRC providera;
- OTC;
- maržu;
- druge finansijske podatke;
- HR podatke.

Može da:

- kreira tiket;
- preuzme tiket;
- radi na NOC tiketu;
- dodaje internu napomenu;
- odgovara klijentu;
- menja operativni status;
- povezuje tiket sa uslugom;
- povezuje tiket sa asset-om;
- unosi Provider Ticket ID;
- eskalira tiket;
- dodaje watcher-e kada je dozvoljeno.

---

# 8. NOC Team Lead

NOC Team Lead ima sva prava NOC Operator role, plus:

- pregled svih NOC queue-ova;
- assign tiketa;
- reassign tiketa;
- Move Queue;
- Release Ticket;
- korekcija prioriteta;
- odobreno menjanje kategorije;
- pregled SLA breach podataka;
- pregled team KPI;
- upravljanje NOC watcher-ima;
- eskalacija;
- override određenih statusnih pravila kada je opravdano.

NOC Team Lead i dalje nema finansijska prava osim ako mu nisu posebno dodeljena.

---

# 9. Service Operator

Service Operator ima pristup tehničkim podacima potrebnim za Servis.

Može da vidi:

- klijenta;
- kontakte;
- lokacije;
- Customer Services relevantne za Servis;
- tehničke parametre;
- assets;
- warranty podatke;
- servisnu istoriju;
- relevantne ugovorne/SLA informacije;
- relevantne tikete.

Ne vidi podrazumevano:

- MRC;
- provider cost;
- maržu;
- HR podatke.

Može da:

- kreira tiket;
- preuzme tiket;
- radi na Service queue tiketima;
- dodaje internu napomenu;
- odgovara klijentu;
- menja status;
- povezuje assets;
- evidentira intervenciju;
- evidentira utrošeno vreme kada se uvede time tracking;
- prosledi tiket NOC-u ili drugom queue-u.

---

# 10. Service Team Lead

Service Team Lead ima sva prava Service Operator role, plus:

- assign/reassign;
- upravljanje Service queue-om;
- pregled svih servisnih tiketa;
- korekcija prioriteta;
- pregled SLA breach podataka;
- team KPI;
- eskalacija;
- odobreno zatvaranje specifičnih tipova tiketa;
- override workflow-a kada je poslovno opravdano.

---

# 11. HR / Administration

HR / Administration ima pristup modulima vezanim za:

- zaposlene;
- godišnje odmore;
- administrativnu dokumentaciju;
- interne evidencije;
- buduće HR module.

CRM pristup je ograničen na podatke potrebne za rad.

Početno:

- Company basic view — po potrebi;
- Contact basic view — po potrebi;
- Ticketing — samo ako je vezano za njihove zadatke;
- ugovori — bez finansijskih i tehničkih detalja osim ako je potrebno.

HR podaci nisu vidljivi NOC-u, Servisu, Prodaji ili System Administratoru samo na osnovu njihove tehničke role.

---

# 12. Finance / Accounting

Finance / Accounting ima pristup finansijskim podacima relevantnim za klijente i ugovore.

Može da vidi:

- klijente;
- ugovore;
- MRC;
- OTC;
- provider cost;
- valute;
- komercijalne stavke;
- datum početka/isteka;
- billing relevantne informacije.

Ne mora imati pristup:

- kompletnim tehničkim konfiguracijama;
- internim NOC napomenama;
- credentials;
- HR podacima koji nisu finansijski relevantni.

---

# 13. Read Only / Auditor

Read Only / Auditor nema pravo izmene.

Pristup se dodatno definiše po domenima.

Primeri:

- CRM Read Only;
- Ticketing Read Only;
- Finance Read Only;
- Audit Read Only.

Ova rola može biti korisna za:

- eksternu proveru;
- interni audit;
- management pregled;
- privremeni kontrolisani pristup.

---

# 14. Permission namespace

**Status: ZAKLJUČANO (`DEC-15`).**

Ovo je canonical permission namespace. Svi dokumenti i sav kod koriste isključivo ove stringove.

Format:

```text
<module>.<entity>.<action>
```

## Top-level namespace

| Namespace | Oblast |
|---|---|
| `crm.*` | CRM entiteti — company, contact, location, contract, service, provider, asset |
| `ticket.*` | Ticketing |
| `sla.*` | SLA politike |
| `report.*` | Izveštaji |
| `audit.*` | Audit log |
| `admin.*` | Administracija sistema |
| `vault.*` | Reference prema eksternom Password Vault sistemu |
| `hr.*` | HR / Administracija |

`hr.*` je rezervisan namespace. Konkretne `hr.*` dozvole definišu se kada se HR modul specificira.

## Namespace-i koji se NE uvode

| Namespace | Odluka |
|---|---|
| `*.export` | **Ne uvodi se** (`GAP-07` / `DEC-20`). Export koristi isti read permission, isti scope i isti serialization sloj kao API. Vidi §15a. |
| `document.*` (globalni) | **Ne uvodi se** (`GAP-08`). Dokument nasleđuje autorizacioni kontekst parent entiteta. Vidi §15b. |

## Ukinuti alias-i

Sledeći nekonzistentni oblici se **ne koriste** i ne zadržavaju se kao alias-i:

```text
contract.view          → crm.contract.view
contract.create        → crm.contract.create
contract.edit          → crm.contract.edit
contract.document.view → crm.contract.document.view
contract.finance.view  → crm.contract.finance.view
contract.finance.edit  → crm.contract.finance.edit

service.view           → crm.service.view
service.create         → crm.service.create
service.edit           → crm.service.edit
service.technical.view → crm.service.technical.view
service.technical.edit → crm.service.technical.edit
service.finance.view   → crm.service.finance.view
service.finance.edit   → crm.service.finance.edit

provider.view          → crm.provider.view
provider.edit          → crm.provider.edit

asset.view             → crm.asset.view
asset.create           → crm.asset.create
asset.edit             → crm.asset.edit
```

Takođe se ne koriste raniji oblici iz `02-SYSTEM-ARCHITECTURE.md`:

```text
crm.contract.view_limited  → crm.contract.view (bez crm.contract.finance.view)
ticket.comment_internal    → ticket.internal_note
finance.view               → crm.contract.finance.view / crm.service.finance.*.view
```

Nakon `DEC-13` ukidaju se i sledeći, sada preširoki oblici:

```text
crm.service.finance.view   → crm.service.finance.customer.view
                             + crm.service.finance.provider.view
crm.service.finance.edit   → crm.service.finance.customer.edit
                             + crm.service.finance.provider.edit
```

`DEC-15` preimenovanja su isključivo terminološka i ne menjaju poslovno značenje.

`DEC-13` podela **jeste** poslovna promena: jedna dozvola se deli na dve, pa korisnik
koji je ranije imao `crm.service.finance.view` sada mora eksplicitno dobiti obe strane
ako mu obe zaista trebaju.

## Canonical lista

```text
crm.company.view
crm.company.create
crm.company.edit
crm.company.document.view
crm.company.document.upload
crm.company.document.delete

crm.contact.view
crm.contact.create
crm.contact.edit

crm.location.view
crm.location.create
crm.location.edit

crm.contract.view
crm.contract.create
crm.contract.edit
crm.contract.document.view
crm.contract.document.upload
crm.contract.document.delete

crm.contract.finance.view
crm.contract.finance.edit

crm.service.view
crm.service.create
crm.service.edit
crm.service.document.view
crm.service.document.upload
crm.service.document.delete

crm.service.technical.view
crm.service.technical.edit

crm.service.finance.customer.view
crm.service.finance.customer.edit
crm.service.finance.provider.view
crm.service.finance.provider.edit

crm.provider.view
crm.provider.edit

crm.asset.view
crm.asset.create
crm.asset.edit
crm.asset.document.view
crm.asset.document.upload
crm.asset.document.delete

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
ticket.attachment.view
ticket.attachment.upload
ticket.attachment.delete

sla.view
sla.manage

report.crm.view
report.ticket.view
report.finance.view

audit.view

admin.users.manage
admin.roles.manage
admin.teams.manage
admin.queues.manage
admin.settings.manage
```

---

# 15. Finansijski podaci

**Status: ZAKLJUČANO (`DEC-13`).**

Finansijski podaci se tretiraju kao poseban permission domain, i taj domain je
**podeljen na dve strane izračuna**.

## Dve strane

| Strana | Podaci | Permission |
|---|---|---|
| **Customer** | Customer MRC, Customer OTC — ono što klijent plaća IT011 | `crm.service.finance.customer.view` / `.edit` |
| **Provider** | Provider MRC, Provider OTC — ono što IT011 plaća provajderu | `crm.service.finance.provider.view` / `.edit` |

Razlog podele: postoje role kojima treba komercijalni pogled na klijenta, ali ne i
uvid u nabavnu cenu, i obrnuto. Jedna zajednička dozvola to nije mogla da izrazi.

## Ugovorni nivo

```text
crm.contract.finance.view
crm.contract.finance.edit
```

Ugovorne finansijske stavke su **customer-side** — ugovor sa klijentom ne nosi
nabavnu cenu provajdera. Provider troškovi žive na relaciji
`customer_service_providers` (`04-CRM-DATA-MODEL.md` §20), pa se štite
`crm.service.finance.provider.*` dozvolom.

## Marža

Marža se **ne čuva** kao samostalno polje i **nema sopstvenu dozvolu**
(`04-CRM-DATA-MODEL.md` §21 — marža se izračunava).

Pravilo:

> Marža se prikazuje **samo kada korisnik ima prava da vidi obe strane izračuna**.

```text
crm.service.finance.customer.view
AND
crm.service.finance.provider.view
    ↓
marža vidljiva
```

Ako nedostaje bilo koja od dve dozvole, backend **ne vraća** ni izračunatu maržu ni
polja iz kojih bi se mogla rekonstruisati. Nije dovoljno izostaviti samo polje `margin`.

## Enforcement

Bez odgovarajuće permission, polja se ne prikazuju u UI-u i backend API ih **ne vraća**
korisniku.

Skrivanje samo u frontend-u nije dovoljno.

Default raspodela po rolama (detaljno u matrici §27):

| Rola | Customer strana | Provider strana | Marža |
|---|---|---|---|
| Management | Da | Da | Da |
| Finance | Da | Da | Da |
| **Sales** | **Da** | **Ne** | **Ne** |
| NOC | Ne | Ne | Ne |
| Service | Ne | Ne | Ne |
| System Administrator | Ne default | Ne default | Ne default |

Prodaja po default-u ima samo customer stranu (§6). Provider finance prava se mogu
dodeliti eksplicitno, ali nisu deo default Sales role.

NOC i Servis po default-u ne vide nijednu stranu finansijskog izračuna.

---

# 15a. Export

**Status: ZAKLJUČANO (`GAP-07` / `DEC-20`).**

Poseban `*.export` permission namespace se **ne uvodi** u MVP-u.

Export koristi:

- **isti backend read permission** kao odgovarajući API poziv;
- **isti scope filter** (§26);
- **isti field projection / serialization sloj**.

Zaključano pravilo:

> Korisnik nikada ne sme kroz Excel/CSV export dobiti podatak koji ne sme da vidi u aplikaciji.

Posledica po implementaciju: export se **ne piše kao zaseban upit nad bazom**. Ako export
gradi sopstveni SQL ili sopstveni mapper, pravilo se ne može garantovati i regresija
prolazi nezapaženo.

Operativni zahtevi u `08-SECURITY-AND-OPERATIONS.md` §101, test u
`10-TESTING-AND-ACCEPTANCE.md` §39.

---

# 15b. Dokumenti i attachment-i

**Status: ZAKLJUČANO (`GAP-08`).**

Globalni, neograničeni `document.*` namespace se **ne uvodi**.

Dokument, odnosno attachment, **nasleđuje autorizacioni kontekst parent entiteta**.

## Canonical dozvole

```text
crm.company.document.view
crm.company.document.upload
crm.company.document.delete

crm.contract.document.view
crm.contract.document.upload
crm.contract.document.delete

crm.service.document.view
crm.service.document.upload
crm.service.document.delete

crm.asset.document.view
crm.asset.document.upload
crm.asset.document.delete

ticket.attachment.view
ticket.attachment.upload
ticket.attachment.delete
```

Entiteti koji takođe mogu nositi dokumente (`LOCATION`, `EVENT` u
`04-CRM-DATA-MODEL.md` §32) prate **isti obrazac** `<parent>.document.<action>`;
konkretne dozvole se dodaju kada se ti tokovi specificiraju.

## Pravilo pristupa

```text
zahtev za dokument
      ↓
razreši PARENT entitet iz document_links
      ↓
proveri permission tog entiteta
      ↓
proveri scope tog entiteta   (SELF / TEAM / DEPARTMENT / OWNED_COMPANIES / ALL)
      ↓
tek tada isporuči sadržaj
```

Zaključano pravilo:

> Poznavanje document UUID-a **nikada nije dovoljan uslov** za pristup.

Ovo važi i za download, i za preview, i za metapodatke dokumenta.

Dokument bez validnog `document_links` zapisa se **ne servira** — nema parent entiteta
nad kojim bi se autorizacija mogla razrešiti.

---

# 16. Tehnički podaci

Tehnički podaci se tretiraju kao poseban permission domain.

Primeri:

- Circuit ID;
- public IP;
- subnet;
- gateway;
- VLAN;
- CPE;
- serial number;
- network notes;
- Microsoft 365 Tenant ID;
- provider support podaci.

Permissions:

```text
crm.service.technical.view
crm.service.technical.edit
```

Prodaja može videti osnovni opis usluge bez prava da menja tehničku konfiguraciju.

---

# 17. Credentials i Secrets

Credentials nisu deo standardnog permission modela CRM baze.

Ako se uvede Password Vault integracija:

- CRM čuva samo reference;
- pristup tajnama kontroliše Vault;
- CRM permission može samo kontrolisati da li korisnik vidi da referenca postoji i eventualno dugme za otvaranje Vault-a.

Primer:

```text
vault.reference.view
```

---

# 18. Ticket visibility

Podrazumevano:

- NOC vidi tikete u NOC queue-u i tikete kojima ima poslovni razlog za pristup;
- Servis vidi Service queue i relevantne tikete;
- Team Lead vidi ceo svoj sektor;
- Management može videti sve;
- Prodaja može videti tikete svojih klijenata, ali bez internih tehničkih detalja ako permission to ne dozvoljava.

"Svoji klijenti" se od `GAP-06` izražavaju konkretno: to su firme kod kojih je
`companies.account_manager_user_id = current_user.id`, kroz scope `OWNED_COMPANIES` (§26).

Ticket visibility treba da zavisi od:

- queue-a;
- assigned user-a;
- sektora;
- permissions;
- scope-a, uključujući `OWNED_COMPANIES`.

---

# 19. Internal Notes

Interna napomena predstavlja poverljivu komunikaciju unutar IT011.

Pravo:

```text
ticket.internal_note
```

Može postojati dodatno ograničenje vidljivosti interne napomene:

- All Internal;
- Team Only;
- Management Only.

MVP može početi sa:

- All Internal;
- Team Only.

---

# 20. Customer Replies

Odgovor klijentu zahteva:

```text
ticket.reply_customer
```

Backend mora sprečiti da korisnik bez ove permission pošalje email klijentu.

Interna napomena i customer reply moraju biti različite backend akcije, ne samo različita UI dugmad.

---

# 21. Assignment prava

Razlikovati:

```text
ticket.take
ticket.assign
ticket.reassign
ticket.move_queue
```

Operator:

- može `Take Ticket`.

Team Lead / Dispatcher:

- može `Assign`;
- može `Reassign`;
- može `Move Queue`.

---

# 22. Priority permissions

Operator može predložiti promenu prioriteta.

Definitivna pravila mogu biti:

```text
ticket.change_priority
```

Critical override može biti ograničen na:

- Team Lead;
- Management;
- posebno ovlašćene korisnike.

MVP može dozvoliti operatoru promenu prioriteta uz obavezan audit.

---

# 23. Closing tickets

Razlikovati:

```text
ticket.resolve
ticket.close
ticket.reopen
```

Operator može tipično:

- Resolve.

Close može biti:

- automatski nakon definisanog vremena;
- ručno od Team Lead-a;
- dostupno operatoru zavisno od workflow-a.

Tačna pravila biće definisana u `05-TICKETING-SPECIFICATION.md`.

---

# 24. SLA permissions

Razlikovati:

```text
sla.view
sla.manage
```

NOC i Servis treba da vide:

- SLA target;
- countdown;
- breach stanje.

Ne treba automatski da mogu menjati SLA politiku.

SLA policy menja samo ovlašćena poslovna/administrativna rola.

---

# 25. Audit permissions

Audit log nije isto što i normalna istorija aktivnosti.

Permission:

```text
audit.view
```

System Admin vidi tehnički audit kada je potreban za administraciju.

Management / Auditor mogu imati poslovni audit pregled.

Audit zapis se ne menja kroz standardni UI.

---

# 26. Scope prava

Permission sam po sebi ne mora uvek značiti pristup svim podacima.

Sistem treba da omogući scope kao:

```text
SELF
TEAM
DEPARTMENT
OWNED_COMPANIES
ALL
```

Primer:

```text
ticket.view + TEAM
```

znači da korisnik može videti tikete svog tima.

```text
ticket.view + ALL
```

znači da korisnik može videti sve tikete.

Ovo omogućava da ista permission bude ponovo upotrebljena kroz različite role.

## OWNED_COMPANIES

**Status: ZAKLJUČANO (`GAP-06` / `OQ-28`).**

Značenje:

> Korisnik sa ovim scope-om vidi podatke i tikete firmi kod kojih je
> `companies.account_manager_user_id = current_user.id`.

Model:

- `companies.account_manager_user_id` je **nullable FK ka `users`**
  (`04-CRM-DATA-MODEL.md` §4);
- predstavlja **primarnog Sales / Account Manager-a** firme;
- za MVP postoji **jedan primarni Account Manager po firmi**;
- **N:N account manager model se ne uvodi sada.**

Ponašanje:

- firma bez upisanog account manager-a nije vidljiva kroz `OWNED_COMPANIES` scope —
  vidljiva je samo kroz `ALL`;
- `Management` i svaka rola sa `ALL` scope-om i dalje vidi sve;
- scope je **filter nad upitom**, ne filter nad rezultatom — primenjuje se u `WHERE`
  uslovu, nikada u memoriji nakon učitavanja.

Scope se kombinuje sa permission-om, ne zamenjuje ga:

```text
crm.company.view + OWNED_COMPANIES
```

znači "sme da vidi firme, ali samo one čiji je account manager".

---

# 27. Predloženi default access matrix

| Oblast | System Admin | Management | Sales | NOC | Service | HR/Admin | Finance |
|---|---|---|---|---|---|---|---|
| Company basic | Da | Da | Da | Da | Da | Ograničeno | Da |
| Contacts | Tehnički po potrebi | Da | Da | Da | Da | Ograničeno | Da |
| Locations | Da | Da | Da | Da | Da | Ograničeno | Da |
| Contracts basic | Tehnički po potrebi | Da | Da | Read | Read | Ograničeno | Da |
| Customer MRC/OTC | Ne default | Da | Da | Ne | Ne | Ne default | Da |
| Provider cost (MRC/OTC) | Ne default | Da | **Ne default** | Ne | Ne | Ne | Da |
| Margin (izvedeno) | Ne default | Da | **Ne default** | Ne | Ne | Ne | Da |
| Technical service data | Admin support | Read | Basic | Da | Da | Ne | Basic/Ne |
| Assets | Admin support | Read | Read | Da | Da | Ne | Ne |
| NOC Tickets | Admin support | Da | Relevant | Da | Relevant | Ne | Ne |
| Service Tickets | Admin support | Da | Relevant | Relevant | Da | Ne | Ne |
| SLA operational data | Admin support | Da | Read | Da | Da | Ne | Ne |
| HR data | Ne default | Po potrebi | Ne | Ne | Ne | Da | Ograničeno |
| User administration | Da | Ne | Ne | Ne | Ne | Ne | Ne |
| Roles/Permissions | Da* | Ne | Ne | Ne | Ne | Ne | Ne |

`*` uz ograničenje iz §28a — System Administrator ne može menjati sopstvene role ni
sam sebi dodeliti Finance/HR prava.

Redovi `Customer MRC/OTC`, `Provider cost` i `Margin` odgovaraju podeli iz §15
(`DEC-13`). `Margin` nije zasebna dozvola — vidljiva je samo kada rola ima **obe**
finansijske strane.

**Sales u MVP-u ima samo customer stranu.** Zato su `Provider cost` i `Margin` za
Sales označeni kao `Ne default` — provider prava se mogu dodeliti eksplicitno konkretnom
korisniku ili izvedenoj roli, ali nisu deo default Sales role (§6).

---

# 28. Permission enforcement

Permissions se moraju proveravati na backend-u.

Nije dozvoljeno oslanjati se samo na:

- sakrivanje menija;
- sakrivanje dugmeta;
- frontend route protection.

Backend mora proveriti permission pre:

- čitanja podataka;
- kreiranja;
- izmene;
- brisanja / deaktivacije;
- slanja emaila;
- promene statusa;
- pristupa finansijskim poljima;
- isporuke dokumenta ili attachment-a (§15b);
- svakog export-a (§15a).

---

# 28a. Zaštita od samododele privilegija

**Status: ZAKLJUČANO (`DEC-17`).**

## Problem

System Administrator ima `admin.roles.manage`. Bez dodatne kontrole, ta dozvola mu
omogućava da sam sebi dodeli Finance ili HR prava i time poništi segregaciju iz §4 i §34.

Kontrola koja postoji samo kao organizaciono pravilo nije kontrola.

## Pravila

1. **Korisnik ne može menjati sopstvene role ni sopstvene permissions.**
   Backend odbija svaku izmenu gde je `target_user_id = current_user.id`, bez obzira
   na to koje dozvole korisnik ima.

2. **System Administrator ne može sam sebi dodeliti Finance ni HR prava.**
   Ovo je posledica pravila 1 i važi bezuslovno.

3. **Svaka izmena Finance ili HR privilegija mora biti auditovana.**
   Audit zapis sadrži actor-a, ciljnog korisnika, staru i novu vrednost, i vreme
   (`08-SECURITY-AND-OPERATIONS.md` §41, §42).

4. **Svaka izmena Finance ili HR privilegija generiše security alert ka Management-u.**
   Alert nije zamena za audit — audit je zapis, alert je obaveštenje
   (`08-SECURITY-AND-OPERATIONS.md` §86).

## Posledica

Dodela Finance ili HR prava zahteva **drugog korisnika** sa `admin.roles.manage`.
Time je uvedena minimalna separation of duties bez pune break-glass mašinerije.

## Šta se NE uvodi

Pun break-glass workflow (privremena eskalacija sa razlogom i automatskim isticanjem)
**nije deo MVP-a** i ostaje kako je opisano u §33.

---

# 29. Soft delete i istorija

Za poslovne entitete sa istorijom preferirati:

- Active;
- Inactive;
- Archived;

umesto fizičkog brisanja.

Ovo posebno važi za:

- kompanije;
- kontakte;
- lokacije;
- ugovore;
- Customer Services;
- assets;
- korisnike.

---

# 30. User lifecycle

Korisnik u aplikaciji može imati:

- Active;
- Disabled;
- Suspended.

Kada zaposleni napusti IT011:

1. pristup se ukida u Entra ID-u;
2. lokalni CRM profil se deaktivira;
3. istorijski audit ostaje sačuvan;
4. njegovi otvoreni tiketi se reassigned;
5. njegovo ime ostaje u istorijskim zapisima.

---

# 31. Team / Department model

Department predstavlja organizacioni sektor.

Primeri:

- NOC;
- Service;
- Sales;
- Management;
- HR/Admin;
- Finance.

Team predstavlja operativnu grupu unutar sektora.

Primer:

```text
Department: Service

Teams:
- Service Desk
- Field Service
- Infrastructure
```

MVP ne mora imati mnogo timova, ali model mora to podržati.

---

# 32. Queue membership

Queue nije isto što i Department.

Korisnik može pripadati jednom sektoru, ali biti član više queue-ova.

Primer:

```text
User: Marko

Department:
NOC

Queues:
- NOC
- Infrastructure
- Major Incidents
```

Queue membership utiče na:

- prikaz tiketa;
- notifikacije;
- Take Ticket;
- assignment.

---

# 33. Break-glass pristup

Ne uvoditi rutinski "superuser koji vidi sve poslovne podatke".

Za vanredne slučajeve može postojati posebno kontrolisan break-glass model u budućnosti.

Ako se uvede:

- mora biti eksplicitno aktiviran;
- mora imati razlog;
- mora biti auditovan;
- mora biti vremenski ograničen.

Nije obavezan deo MVP-a.

Minimalna zaštita koja **jeste** deo MVP-a je zabrana samododele privilegija iz §28a
(`DEC-17`). Ona ne zamenjuje break-glass model, već sprečava najjednostavniji način
zaobilaženja segregacije.

---

# 34. Početna projektna odluka

Zaključano pravilo:

> NOC i Servis mogu da vide ugovor, naziv usluge, SLA, provajdera i tehničke podatke potrebne za rad, ali podrazumevano ne vide MRC koji klijent plaća, trošak provajdera, OTC niti maržu.

> Management i Finance mogu imati pristup obema stranama finansijskog izračuna prema svojim rolama.

> Prodaja po default-u ima samo customer stranu — vidi Customer MRC/OTC, ali ne vidi trošak provajdera ni maržu. Provider finance prava se mogu dodeliti eksplicitno, ali nisu deo default Sales role.

> System Administrator ne dobija automatski pristup poslovno-finansijskim ili HR podacima samo zato što administrira sistem.

> Finansijske dozvole su podeljene na customer i provider stranu. Marža se prikazuje samo kada korisnik ima obe (`DEC-13`).

> System Administrator ne može menjati sopstvene role niti sam sebi dodeliti Finance/HR prava; takve izmene se auditiraju i alertuju (`DEC-17`).

> "Svoji klijenti" se izražavaju kroz `companies.account_manager_user_id` i scope `OWNED_COMPANIES`; jedan primarni Account Manager po firmi u MVP-u (`GAP-06`).

> Export ne dobija zaseban permission namespace — koristi isti read permission, scope i serialization sloj kao API (`GAP-07`).

> Dokument nasleđuje autorizaciju parent entiteta; poznavanje UUID-a nije uslov pristupa (`GAP-08`).

---

# 35. Sledeći dokument

Nakon potvrde ovog modela prelazi se na:

`04-CRM-DATA-MODEL.md`

Taj dokument će detaljno definisati entitete, relacije i ključna polja za:

- Company;
- Contact;
- Location;
- Contract;
- Contract Amendment;
- Service Catalog;
- Customer Service;
- Provider;
- Asset;
- Document;
- Event;
- povezivanje sa Ticketing sistemom.
