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
- vidi MRC/OTC;
- vidi trošak provajdera ako je poslovno potrebno;
- vidi maržu;
- dodaje dokumentaciju uz ugovore;
- prati ugovore pred istekom;
- vidi relevantne tikete klijenata.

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
finance.view               → crm.contract.finance.view / crm.service.finance.view
```

Preimenovanje je isključivo terminološko. Poslovno značenje svake dozvole ostaje nepromenjeno.

## Canonical lista

```text
crm.company.view
crm.company.create
crm.company.edit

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

crm.contract.finance.view
crm.contract.finance.edit

crm.service.view
crm.service.create
crm.service.edit

crm.service.technical.view
crm.service.technical.edit

crm.service.finance.view
crm.service.finance.edit

crm.provider.view
crm.provider.edit

crm.asset.view
crm.asset.create
crm.asset.edit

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

Finansijski podaci se tretiraju kao poseban permission domain.

Pod finansijskim podacima se smatraju najmanje:

- MRC koji klijent plaća IT011;
- OTC koji klijent plaća IT011;
- MRC koji IT011 plaća provideru;
- OTC provider cost;
- bruto razlika / marža;
- drugi komercijalni podaci označeni kao poverljivi.

Permission:

```text
crm.contract.finance.view
crm.service.finance.view
```

Bez odgovarajuće permission, polja se ne prikazuju u UI-u i backend API ih ne vraća korisniku.

Skrivanje samo u frontend-u nije dovoljno.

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

Ticket visibility treba da zavisi od:

- queue-a;
- assigned user-a;
- sektora;
- permissions;
- eventualne company/customer scope logike u budućnosti.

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

---

# 27. Predloženi default access matrix

| Oblast | System Admin | Management | Sales | NOC | Service | HR/Admin | Finance |
|---|---|---|---|---|---|---|---|
| Company basic | Da | Da | Da | Da | Da | Ograničeno | Da |
| Contacts | Tehnički po potrebi | Da | Da | Da | Da | Ograničeno | Da |
| Locations | Da | Da | Da | Da | Da | Ograničeno | Da |
| Contracts basic | Tehnički po potrebi | Da | Da | Read | Read | Ograničeno | Da |
| MRC/OTC | Ne default | Da | Da | Ne | Ne | Ne default | Da |
| Provider cost | Ne default | Da | Da | Ne | Ne | Ne | Da |
| Margin | Ne default | Da | Da | Ne | Ne | Ne | Da |
| Technical service data | Admin support | Read | Basic | Da | Da | Ne | Basic/Ne |
| Assets | Admin support | Read | Read | Da | Da | Ne | Ne |
| NOC Tickets | Admin support | Da | Relevant | Da | Relevant | Ne | Ne |
| Service Tickets | Admin support | Da | Relevant | Relevant | Da | Ne | Ne |
| SLA operational data | Admin support | Da | Read | Da | Da | Ne | Ne |
| HR data | Ne default | Po potrebi | Ne | Ne | Ne | Da | Ograničeno |
| User administration | Da | Ne | Ne | Ne | Ne | Ne | Ne |
| Roles/Permissions | Da | Ne | Ne | Ne | Ne | Ne | Ne |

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
- pristupa finansijskim poljima.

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

---

# 34. Početna projektna odluka

Zaključano pravilo:

> NOC i Servis mogu da vide ugovor, naziv usluge, SLA, provajdera i tehničke podatke potrebne za rad, ali podrazumevano ne vide MRC koji klijent plaća, trošak provajdera, OTC niti maržu.

> Management, Prodaja i Finance mogu imati pristup finansijskim vrednostima prema svojim rolama.

> System Administrator ne dobija automatski pristup poslovno-finansijskim ili HR podacima samo zato što administrira sistem.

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
