# IT011 CRM / Intranet Platforma
## 10 — Testing and Acceptance

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform

---

# 1. Cilj

Definisati kako proveravamo da sistem radi prema dokumentaciji, ne samo tehnički već i poslovno.

Testovi moraju pokriti:

- CRM relacije;
- permissions;
- Ticketing workflow;
- Email-to-Ticket;
- threading;
- SLA;
- audit;
- attachment security;
- backup/restore;
- deployment i rollback.

---

# 2. Nivoi testiranja

Koristiti:

- Unit Tests;
- Integration Tests;
- API Tests;
- End-to-End Tests;
- Security Tests;
- UAT;
- Operational Tests;
- Restore Tests.

---

# 3. Unit Tests

Posebno testirati:

- Impact × Urgency;
- priority calculation;
- SLA računanje;
- business hours;
- praznike;
- timezone;
- status transitions;
- permission helper-e;
- email parsing;
- Ticket ID generation;
- email/domain normalization;
- finansijske kalkulacije.

---

# 4. Integration Tests

Testirati:

- PostgreSQL;
- Prisma migrations;
- Redis;
- queue;
- object storage;
- Graph abstraction;
- auth mapping;
- session lifecycle i revoke;
- backend authorization;
- worker processing.

---

# 5. Permission matrica

Testirati najmanje role:

```text
System Admin
Management
Sales
NOC
Service
HR/Admin
Finance
Read Only
```

---

# 6. Finance segregation

NOC i Service ne smeju kroz:

- UI;
- API;
- Excel export;

dobiti:

```text
Customer MRC
Customer OTC
Provider MRC
Provider OTC
Margin
```

Ovo je obavezan regression test.

---

# 7. System Admin segregation

System Administrator bez finance role:

- može tehnički administrirati sistem;
- ne dobija automatski poslovno-finansijske podatke.

---

# 8. CRM E2E

```text
Create Company
↓
Add Domain
↓
Add Locations
↓
Add Contact
↓
Link Contact to Locations
↓
Create Contract
↓
Create Customer Service
↓
Link Provider
↓
Add Technical Data
↓
Add Asset
↓
Open Client 360
```

Sve veze moraju biti ispravne.

---

# 9. Multi-location scenario

Test klijent:

```text
Company A
├── Beograd
├── Novi Sad
└── Niš
```

Testirati:

- ISP samo na Beograd;
- IT maintenance na Beograd + Novi Sad;
- ALL scope;
- novu lokaciju;
- `include_future_locations` pravilo.

---

# 10. Contact scenario

Kontakt može važiti za:

- jednu lokaciju;
- više lokacija;
- sve lokacije.

Inactive kontakt ostaje u istoriji i ne nestaje iz starih tiketa.

---

# 11. Contract scenario

Testirati:

- Draft;
- Active;
- Expired;
- Terminated;
- amendment;
- attachment;
- location scope;
- finance permissions.

---

# 12. Customer Service scenario

Testirati:

- SINGLE;
- SELECTED;
- ALL;
- provider;
- technical data;
- asset;
- SLA;
- finance visibility.

---

# 13. Manual Ticket E2E

```text
Create Ticket
↓
Company
↓
Contact
↓
Location
↓
Primary Service
↓
Category
↓
Impact/Urgency
↓
Priority
↓
Queue
↓
Take Ticket
↓
In Progress
↓
Internal Note
↓
Customer Reply
↓
Resolve
↓
Close
```

---

# 14. Queue testovi

Testirati:

- Unassigned;
- Take;
- Assign;
- Reassign;
- Move Queue;
- Release;
- Watcher;
- Team Lead override.

---

# 15. Ticket visibility

Testirati direktne API pozive van dozvoljenog scope-a.

Frontend sakrivanje nije dovoljno.

---

# 16. Priority testovi

Svaka Impact/Urgency kombinacija mora dati očekivani priority.

Ručni override:

- permission;
- audit.

---

# 17. Critical acceptance

Critical tiket mora:

- imati tekstualni CRITICAL/HITNO indikator;
- biti u Critical filteru;
- imati SLA stanje;
- generisati predviđenu notifikaciju;
- biti jasno uočljiv i bez oslanjanja samo na boju.

---

# 18. Status transition test

Testirati dozvoljene i zabranjene transition-e.

Primer dozvoljenog:

```text
NEW → TRIAGE → ASSIGNED → IN_PROGRESS
IN_PROGRESS → WAITING_CUSTOMER → IN_PROGRESS
IN_PROGRESS → RESOLVED → CLOSED
```

---

# 19. Internal Note security

Kritičan test:

```text
Internal Note
≠
Customer Reply
```

Proveriti da interna napomena:

- ne generiše outgoing email;
- nema klijenta kao recipient;
- koristi zasebnu backend akciju;
- pravilno se prikazuje u timeline-u.

---

# 20. Customer Reply

Testirati:

- To;
- CC;
- Subject;
- Ticket ID;
- timeline;
- delivery status;
- First Response SLA.

---

# 21. Failed outgoing email

Simulirati failure.

Očekivanje:

- nije `SENT`;
- status `FAILED`;
- Retry postoji;
- failed job je vidljiv;
- događaj je logovan.

---

# 22. Email-to-Ticket E2E

```text
External Email
↓
tickets@it011.com
↓
Graph ingestion
↓
Duplicate check
↓
Contact/company match
↓
Ticket
↓
Acknowledgement
↓
Agent Reply
↓
Customer Reply
↓
Same Ticket
```

---

# 23. Duplicate Graph event

Ponoviti isti event.

Očekivanje:

```text
1 email = 1 processed message
```

Bez duplog tiketa.

---

# 24. Threading

Testirati:

- In-Reply-To;
- References;
- Internet Message-ID;
- Ticket ID fallback.

Reply na postojeći tiket ne sme otvoriti novi tiket.

---

# 25. Unknown Sender

Nepoznat email mora:

- napraviti tiket;
- biti jasno označen;
- dobiti Triage Required;
- omogućiti ručno povezivanje firme/kontakta.

---

# 26. Public Domain

`gmail.com`, `outlook.com` i slični domeni ne smeju automatski identifikovati firmu samo domain match-om.

Tačan contact email match i dalje može prepoznati osobu.

---

# 27. Location suggestion

Jedna moguća lokacija:
- predlog je dozvoljen.

Više lokacija:
- sistem ne zaključava proizvoljno.

---

# 28. Service suggestion

Predlog usluge nije finalna poslovna veza dok operater ne potvrdi.

---

# 29. SLA matrica

Testirati:

```text
24/7
Business Hours
Weekend
Holiday
Timezone
Waiting Customer
Waiting Provider pause=true
Waiting Provider pause=false
First Response
Resolution
Breach
Reopen
```

---

# 30. First Response

Automatski acknowledgement:

```text
ne zadovoljava First Response
```

Prvi stvarni odgovor zaposlenog:

```text
zadovoljava First Response
```

---

# 31. SLA pause

`WAITING_CUSTOMER` treba da radi prema policy-ju.

`WAITING_PROVIDER` se testira i sa pause i bez pause.

---

# 32. SLA timezone

Default aplikaciona timezone je `Europe/Belgrade` (`OQ-26`).

Testirati:

- SLA računanje sa default timezone-om;
- SLA policy/calendar sa eksplicitnom timezone vrednošću koja se razlikuje od default-a;
- korisnika čiji je browser u drugoj timezone.

Browser timezone korisnika ne sme menjati poslovni SLA rezultat.

---

# 33. Reopen / Auto-close

Testirati:

- Resolved;
- auto-close period;
- odgovor pre zatvaranja;
- odgovor nakon zatvaranja;
- reopen window.

---

# 34. Provider Case

Testirati:

- Provider;
- Provider Ticket ID;
- status;
- update;
- close;
- Waiting Provider;
- audit.

---

# 35. Related / Major Incident

Testirati:

- Related;
- Duplicate;
- Parent/Child;
- više klijenata vezanih za isti glavni incident.

---

# 36. Attachment Security

Testirati:

- dozvoljen fajl;
- zabranjen tip;
- oversized;
- fake extension;
- CLEAN;
- BLOCKED;
- scanner FAILED.

`FAILED` se ne tretira kao `CLEAN`.

---

# 37. Email HTML / XSS

Test email sa:

- script;
- event handler;
- iframe;
- remote image;
- malicious URL.

Ticket UI ne izvršava nebezbedan sadržaj.

---

# 38. Global Search

Testirati:

- Company;
- Contact;
- Ticket ID;
- Contract;
- Customer Service;
- Circuit ID;
- IP;
- Asset serial;
- Provider Ticket ID.

---

# 39. Excel Export

Export mora poštovati iste permissions kao API/UI.

---

# 40. Audit

Za kritične akcije proveriti:

- actor;
- timestamp;
- entity;
- old/new;
- action.

Audit ne sme sadržati secret/token.

---

# 41. User lifecycle

```text
Active → Disabled
```

Očekivanje:

- pristup odbijen;
- **postojeća aktivna sesija se odmah poništava** (`DEC-04`);
- audit istorija ostaje;
- stari zapisi ostaju;
- otvoreni tiketi mogu biti reassigned.

Test mora pokriti korisnika koji je već ulogovan u trenutku deaktivacije, ne samo novi login pokušaj.

Gubitak Redis cache-a ne sme poništiti validne sesije, jer je PostgreSQL source-of-truth.

---

# 42. Entra mapping

Valid Entra identitet bez aktivnog lokalnog user-a:

```text
Authentication successful
Authorization denied
```

---

# 43. Backup Test

Nije dovoljno da backup fajl postoji.

Testirati:

- DB restore;
- Object Storage restore;
- sample attachment.

---

# 44. Full Restore Test

```text
Isolated Environment
↓
Restore DB
↓
Restore Object Storage
↓
Start App
↓
Verify Company
↓
Verify Ticket
↓
Verify Attachment
```

---

# 45. Deployment Test

Na Staging-u:

- migration;
- deploy;
- health;
- smoke;
- rollback.

---

# 46. Performance

Testirati realne količine podataka.

Fokus:

- Ticket list;
- Client 360;
- global search;
- timeline;
- pagination.

Ne učitavati kompletne istorije u listama.

---

# 47. Browser / Resolution

MVP najmanje:

- aktuelni Chrome;
- aktuelni Edge.

Rezolucije:

```text
1920×1080
1600×900
1440×900
1366×768
1024
mobile basic
```

---

# 48. Accessibility

Proveriti:

- keyboard;
- focus;
- labels;
- contrast;
- status nije samo boja;
- modal focus;
- icon label.

---

# 49. UAT

Realni IT011 korisnici:

- System Administrator;
- NOC;
- Servis;
- Sales;
- Management.

---

# 50. NOC UAT

NOC potvrđuje:

- queue preglednost;
- Critical vidljivost;
- SLA;
- Circuit ID/provider context;
- Take Ticket;
- Reply/Internal Note;
- Waiting Provider;
- timeline.

---

# 51. Servis UAT

Servis potvrđuje:

- Asset;
- asset history;
- lokacija;
- Managed IT/SLA;
- intervencija;
- prosleđivanje NOC-u.

---

# 52. Sales UAT

Sales potvrđuje:

- klijenti;
- kontakti;
- lokacije;
- ugovori;
- Customer Services;
- MRC/OTC;
- provider cost;
- expiry alerts.

---

# 53. Management UAT

Management potvrđuje:

- Critical;
- SLA KPI;
- ticket trend;
- contracts expiring;
- komercijalni pregled;
- report.

---

# 54. Severity

```text
BLOCKER
HIGH
MEDIUM
LOW
UX
IDEA
```

`IDEA` nije automatski MVP scope.

---

# 55. Blocker primeri

- login ne radi;
- permission leak;
- pogrešan recipient;
- Internal Note ode klijentu;
- threading duplira tiket;
- pogrešan SLA;
- data loss;
- restore ne radi.

---

# 56. Regression Suite

Pre ozbiljnog release-a:

- auth;
- permissions;
- Company;
- Customer Service;
- Manual Ticket;
- status;
- SLA;
- Email-to-Ticket;
- threading;
- outgoing reply;
- audit.

---

# 57. Definition of Done — feature

Feature je Done kada ima:

```text
Business rule
Backend permission
Validation
Audit gde treba
UI
Error state
Tests
Updated documentation
Staging verification
```

---

# 58. Definition of Done — Ticketing MVP

MVP nije završen dok ne rade:

- Manual Ticket;
- Email-to-Ticket;
- acknowledgement;
- threading;
- outgoing reply;
- failed reply;
- Unknown Sender;
- assignment;
- status workflow;
- Critical;
- SLA;
- Provider Case;
- audit;
- permissions;
- backup/restore.

---

# 59. Production Sign-off

```text
[ ] UAT Blocker = 0
[ ] Auth passed
[ ] Permission regression passed
[ ] Finance segregation passed
[ ] Ticket E2E passed
[ ] Email-to-Ticket passed
[ ] Threading passed
[ ] SLA passed
[ ] Attachment security passed
[ ] Audit passed
[ ] Backup passed
[ ] Restore passed
[ ] Staging deploy passed
[ ] Rollback plan confirmed
[ ] Monitoring active
[ ] Runbooks available
```

---

# 60. Claude Code test obaveza

Za svaki task Claude Code treba da navede:

- koje testove je dodao;
- koje je pokrenuo;
- rezultate;
- šta nije testirano;
- šta zahteva manual/UAT.

Ne prihvatati samo tvrdnju `should work`.

---

# 61. Finalna smernica

Testiranje mora dokazati:

> da korisnik može da završi posao, da neovlašćeni korisnik ne može do zabranjenih podataka, da integracione greške ne gube podatke i da se sistem može vratiti nakon ozbiljnog kvara.
