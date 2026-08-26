# IT011 CRM / Intranet Platforma
## 08 — Security and Operations

**Status:** Draft v0.1  
**Projekat:** IT011 Internal Business Platform  
**Oblast:** Security, Infrastructure, Operations, Backup, Monitoring i Production Readiness  
**Primarni princip:** Least Privilege + Defense in Depth + Recoverability

---

# 1. Cilj dokumenta

Ovaj dokument definiše bezbednosne i operativne zahteve za IT011 CRM/Intranet platformu.

Cilj je da produkcioni sistem bude:

- bezbedan;
- auditabilan;
- otporan na greške;
- jednostavan za održavanje;
- moguće ga je vratiti iz backup-a;
- moguće ga je nadgledati;
- moguće je brzo utvrditi uzrok problema;
- moguće ga je kontrolisano ažurirati bez nepotrebnog produkcionog rizika.

Ovaj dokument se primenjuje na:

- Web aplikaciju;
- API;
- PostgreSQL;
- Redis;
- background worker-e;
- object storage;
- Microsoft Entra ID integraciju;
- Microsoft Graph Email-to-Ticket integraciju;
- dokumente i attachment-e;
- backup;
- deployment;
- monitoring;
- logging;
- incident response.

---

# 2. Security principi

Platforma se projektuje prema sledećim principima:

```text
Least Privilege
Defense in Depth
Secure by Default
Deny by Default
Separation of Duties
Auditability
Recoverability
Minimal Exposure
No Secrets in Source Code
```

Bezbednost se ne rešava samo na frontend nivou.

Svaka kritična kontrola mora biti sprovedena na backend-u ili infrastrukturnom sloju.

---

# 3. Security boundary

Internet/browser korisnik ne treba direktno da pristupa:

- PostgreSQL;
- Redis;
- MinIO/Object Storage management endpoint-u;
- worker servisima;
- internim admin endpoint-ima.

Javno/korisnički dostupni sloj treba da bude:

```text
User Browser
     ↓
HTTPS Reverse Proxy
     ↓
Web / API
```

Interni servisi ostaju u privatnoj Docker/network zoni ili ekvivalentnoj mrežnoj segmentaciji.

---

# 4. Produkciona topologija

**Status: ZAKLJUČANO (`OQ-21`).**

Production portal **nije javno dostupan sa Interneta**.

Dostupan je iz:

- IT011 interne mreže;
- preko VPN-a.

Entra ID SSO/MFA i lokalni RBAC i dalje važe u punom obimu. Mrežna nedostupnost nije zamena za autentikaciju i autorizaciju.

```text
IT011 LAN / VPN            Internet
     │                        ✗ (nema direktnog pristupa portalu)
     ▼
 Firewall
     │
     ▼
 Caddy (Reverse Proxy, TLS)
     │
     ├── portal.it011.com/*      →  Web (Next.js)
     └── portal.it011.com/api/*  →  API (NestJS)
     │
  ┌──┴──────────────────────────┐
  │ Application Network         │
  │                             │
  │ Web                         │
  │ API      (main.http.ts)     │
  │ Worker   (main.worker.ts)   │
  │                             │
  │ PostgreSQL                  │
  │ Redis                       │
  │ Object Storage              │
  └─────────────────────────────┘
```

Same-origin model je zaključan (`DEC-03`); ne postoji zaseban `api.it011.com` origin.

## Posledica po Microsoft Graph integraciju

Pošto sistem nema javno dostupan inbound endpoint, Graph email ingestion koristi **Delta Polling** kao primarni model, a ne public webhook (`02-SYSTEM-ARCHITECTURE.md` §21, `05-TICKETING-SPECIFICATION.md` §7).

Delta polling je odlazna konekcija ka Microsoft Graph-u i ne zahteva izlaganje sistema Internetu.

## Posledica po TLS

Sertifikat za `portal.it011.com` mora se moći izdati i obnavljati bez izlaganja sistema Internetu.

---

# 5. Authentication

Primarni authentication provider:

**Microsoft Entra ID**

Aplikacija ne čuva Microsoft 365/Entra password korisnika.

User login:

```text
Browser
  ↓
Microsoft Entra ID
  ↓
Successful Authentication
  ↓
IT011 Application User Mapping
  ↓
Local Roles + Permissions + Queue Membership
```

---

# 6. MFA

MFA treba sprovoditi kroz Microsoft Entra ID / Conditional Access kada je dostupno u IT011 tenant-u.

Aplikacija ne treba da implementira sopstveni paralelni MFA sistem za Entra korisnike.

MFA politika treba da bude centralno upravljana u identity platformi.

---

# 7. User provisioning

Uspešna Entra autentikacija sama po sebi ne znači da korisnik automatski ima pristup aplikaciji.

Potrebno je:

```text
Valid Entra Identity
AND
Active Local Application User
```

Ako lokalni nalog nije aktivan:

```text
Access Denied
```

---

# 8. User offboarding

Kod odlaska zaposlenog:

1. disable/revoke pristup u Entra ID-u;
2. deaktivirati lokalni CRM profil;
3. ukloniti aktivne queue membership-e;
4. reassigned otvorene tikete;
5. sačuvati audit istoriju;
6. ne menjati istorijske `created_by` / `assigned_by` reference.

---

# 9. Authorization

Koristi se model iz:

`03-ROLES-AND-PERMISSIONS.md`

Princip:

```text
RBAC
+
Granular Permissions
+
Scope
```

Backend proverava permissions za svaku zaštićenu akciju.

Frontend sakrivanje menija ili dugmeta nije security kontrola.

---

# 10. Finansijski podaci

NOC i Servis ne dobijaju finansijske vrednosti kroz API ako nemaju permission.

Finansijski domain je podeljen na dve strane (`DEC-13`,
`03-ROLES-AND-PERMISSIONS.md` §15):

| Strana | Zaštićeni podaci | Permission |
|---|---|---|
| Customer | Customer MRC, Customer OTC | `crm.service.finance.customer.view` |
| Provider | Provider MRC, Provider OTC | `crm.service.finance.provider.view` |

Marža nema sopstvenu dozvolu — vraća se **samo** kada korisnik ima obe strane.

API response treba filtrirati na serveru.

Ne vraćati skrivene vrednosti frontend-u pa ih samo sakrivati CSS-om.

Kada korisnik ima samo jednu stranu, backend ne sme vratiti ni maržu ni polja iz kojih
bi se marža mogla rekonstruisati. Izostavljanje samo polja `margin` nije dovoljno.

---

# 11. HR podaci

HR podaci predstavljaju zaseban permission domain.

System Administrator nema automatski poslovni pristup HR sadržaju samo zato što tehnički administrira aplikaciju.

## Zaštita od samododele

**Status: ZAKLJUČANO (`DEC-17`).**

Segregacija Finance i HR domena bila bi prazna kada bi nosilac `admin.roles.manage`
mogao sam sebi dodeliti ta prava.

Backend zato sprovodi:

- korisnik **ne može menjati sopstvene role ni permissions** — svaka izmena gde je
  `target_user_id = current_user.id` se odbija, bez obzira na dozvole;
- System Administrator **ne može sam sebi dodeliti Finance ni HR prava**;
- izmena Finance ili HR privilegija se **auditira** (§41, §42);
- izmena Finance ili HR privilegija generiše **security alert ka Management-u** (§86).

Dodela Finance/HR prava zato zahteva drugog korisnika sa `admin.roles.manage` — što je
minimalna separation of duties.

Pun break-glass workflow nije deo MVP-a (`03-ROLES-AND-PERMISSIONS.md` §33).

---

# 12. Session Security

**Status: ZAKLJUČANO (`DEC-04`).**

Session model:

- **opaque server-side session ID** — session identifikator ne nosi sam po sebi identitet ni dozvole;
- prenosi se kroz **HttpOnly cookie**;
- **PostgreSQL je source-of-truth** za sessions;
- Redis se može koristiti isključivo kao cache, **nikada** kao source-of-truth;
- session mora moći da se **odmah revoke-uje** pri offboarding-u ili deaktivaciji korisnika.

Ne koristi se self-contained token kao jedini nosilac autorizacije, jer se takav token ne može trenutno opozvati.

Cookie zahtevi:

- `HttpOnly`;
- `Secure`;
- odgovarajući `SameSite`;
- rotacija session ID-a posle uspešnog login-a (zaštita od session fixation-a);
- sliding i apsolutni istek;
- server-side provera session validity pri svakom zahtevu.

Gubitak Redis cache-a ne sme poništiti aktivne sesije, jer sesije žive u PostgreSQL-u.

Production session nikada ne sme ići preko HTTP.

---

# 13. HTTPS

Production:

```text
HTTPS ONLY
```

HTTP:

- redirect na HTTPS;
- ili potpuno blokiran osim health/internal use gde je opravdano.

Koristiti validan TLS sertifikat.

Automatizovati renewal gde god je moguće.

---

# 14. Security Headers

Reverse proxy / aplikacija treba da podrži odgovarajuće security headers.

Najmanje razmotriti:

```text
Content-Security-Policy
X-Content-Type-Options
Referrer-Policy
Permissions-Policy
Strict-Transport-Security
frame-ancestors kroz CSP
```

Tačne vrednosti potvrditi prema stvarnoj frontend arhitekturi.

---

# 15. CORS

Aplikacija koristi **same-origin** model (`DEC-03`):

```text
portal.it011.com/*      → Web
portal.it011.com/api/*  → API
```

Browser zbog toga ne pravi cross-origin zahteve ka API-ju i **cross-origin CORS pristup se ne otvara**.

Ako bi neki budući scenario ipak zahtevao cross-origin pristup:

- CORS se nikada ne postavlja na `*` za authenticated production API;
- dozvoljavaju se samo eksplicitno navedeni origin-i;
- promena zahteva odobrenje jer menja security model.

Development konfiguracija može biti drugačija od production-a.

---

# 16. CSRF

Ako authentication/session mehanizam koristi browser cookies koji se automatski šalju, implementirati odgovarajuću CSRF zaštitu.

Ne pretpostavljati da React/Next.js sam rešava CSRF.

---

# 17. Input Validation

Svi API inputi moraju biti validirani na backend-u.

Validirati:

- required polja;
- data type;
- length;
- enum;
- date range;
- email;
- URL gde je potrebno;
- numeric ranges;
- IDs;
- file metadata.

Frontend validation služi UX-u.

Backend validation služi security-ju i integritetu podataka.

---

# 18. Output Encoding / XSS

Podaci iz:

- CRM notes;
- Ticket description;
- email body;
- Internal Notes;
- provider update-a;

ne smeju biti prikazani kao nekontrolisan HTML.

Email HTML mora proći sanitization pre bezbednog renderovanja.

---

# 19. Email HTML Security

Incoming email može sadržati:

- script pokušaje;
- tracking pixel;
- remote images;
- malicious links;
- nebezbedan HTML.

Ticketing UI treba:

- sanitizovati HTML;
- ukloniti executable sadržaj;
- kontrolisati iframe/embed;
- po potrebi blokirati remote images po default-u;
- omogućiti bezbedan "View Original" bez izvršavanja nebezbednog sadržaja.

---

# 20. Attachment Security

Attachment pipeline:

```text
Upload / Email Attachment
        ↓
Temporary Quarantine
        ↓
Validation
        ↓
Malware Scan
        ↓
Approved Object Storage
```

Fajl ne treba nuditi korisnicima pre uspešne provere ako je scanning uveden kao obavezna kontrola.

---

# 21. File Validation

Proveravati:

- maksimalnu veličinu;
- file extension;
- MIME type;
- stvarni file signature/magic bytes gde je izvodljivo;
- filename sanitization;
- checksum.

Ne oslanjati se samo na extension.

---

# 22. Zabranjeni / rizični attachment tipovi

Početna security politika treba da blokira ili posebno tretira izvršne/rizične formate.

Primer kategorija:

- executable;
- script;
- macro-enabled content prema politici;
- disk images;
- shortcut/link fajlovi;
- drugi rizični tipovi.

Tačan allow/deny spisak definisati pred produkciju.

---

# 23. Antivirus / Malware Scanning

Predvideti scanning servis.

Moguće implementacije:

- ClamAV za self-hosted početni model;
- drugi enterprise scanning servis ako IT011 odluči.

Scan rezultat:

```text
PENDING
CLEAN
BLOCKED
FAILED
```

`FAILED` ne sme automatski značiti `CLEAN`.

---

# 24. Object Storage Security

Object storage:

- nije javno dostupan;
- bucket/container private;
- pristup samo aplikacionim servisima;
- korisniku se generiše kontrolisan download;
- management UI nije javno izložen;
- credentials su secret;
- backup obavezan.

## Autorizacija pristupa dokumentu

**Status: ZAKLJUČANO (`GAP-08`, `03-ROLES-AND-PERMISSIONS.md` §15b).**

Storage sloj nema pojam poslovne dozvole. Autorizaciju mora razrešiti aplikacija, i to
kroz **parent entitet** dokumenta:

```text
zahtev za dokument
      ↓
razreši parent iz document_links
      ↓
proveri permission parent entiteta   npr. crm.contract.document.view
      ↓
proveri scope parent entiteta
      ↓
tek tada isporuči sadržaj
```

Zaključano pravilo:

> Poznavanje document UUID-a nikada nije dovoljan uslov za pristup.

Posledice:

- ne postoji globalni `document.*` permission koji zaobilazi parent proveru;
- dokument bez validnog `document_links` zapisa se **ne servira**;
- isto pravilo važi za download, preview i metapodatke;
- ako se kasnije uvedu presigned URL-ovi, izdaju se **tek nakon** ove provere i sa
  kratkim rokom važenja.

---

# 25. Secrets Management

Ne commitovati:

```text
.env
client secrets
Graph secrets
database passwords
Redis passwords
MinIO keys
private certificates
API tokens
```

Repo sadrži samo:

```text
.env.example
```

bez stvarnih vrednosti.

---

# 26. Production secrets

Početni model može koristiti host-level protected environment/secrets mehanizam.

Dugoročno preferirati centralni secrets/vault sistem.

Production i Staging moraju imati različite secrets.

---

# 27. Microsoft Graph Authentication

Za server-to-server Graph integraciju koristiti najmanji potreban permission scope.

Preporuka:

- preferirati certificate-based credential nad dugotrajnim client secret-om kada je praktično;
- Graph permissions ograničiti na ono što Email-to-Ticket zaista koristi;
- tehnički review treba da potvrdi tačne permission-e pre implementacije.

Ne davati široke tenant permissions bez potrebe.

---

# 28. Graph App separation

Razmotriti odvojene App Registration-e za:

```text
Development/Staging
Production
```

ili najmanje jasno odvojene credentials i redirect konfiguracije.

Production Graph credential ne koristiti lokalno na development računarima.

---

# 29. tickets@it011.com mailbox security

Mailbox treba da bude kontrolisan.

Definisati:

- ko može direktno da otvara mailbox;
- ko ima Send As / Send on Behalf prava;
- da li zaposleni treba uopšte rutinski da rade iz Outlook mailbox-a nakon go-live-a;
- audit pristupa;
- forwarding pravila.

Preporuka:

Ticketing sistem postaje primarni način obrade tiketa.

Direktan mailbox pristup ostaje za administraciju/troubleshooting, ne kao paralelni svakodnevni workflow.

---

# 30. Email spoofing i phishing

Ticketing sistem ne zamenjuje Exchange Online Protection / Defender.

Ako su dostupni email authentication/security signali, sistem ih može koristiti kao dodatni indikator.

Ne verovati automatski `From` adresi kao sigurnom identitetu samo zato što liči na poznat kontakt.

Company matching je pomoć za workflow, ne security authentication klijenta.

---

# 31. Public/shared domains

Nikada automatski ne match-ovati kompaniju samo na osnovu domena:

```text
gmail.com
outlook.com
hotmail.com
yahoo.com
proton.me
```

i drugih javnih/shared email servisa.

---

# 32. Rate Limiting

API treba da ima rate limiting za:

- authentication-adjacent endpoint-e;
- search;
- expensive operations;
- upload;
- externally reachable endpoint-e;
- budući API integration layer.

Interni korisnik ne treba lako da obori aplikaciju velikim brojem zahteva.

---

# 33. Brute Force

Primarna login zaštita pripada Entra ID-u.

Aplikacija ipak treba da prati:

- neuobičajen broj unauthorized API poziva;
- ponovljene denied action pokušaje gde ima vrednost;
- anomalije na external integration endpoint-ima.

---

# 34. Database network security

PostgreSQL:

- ne izlagati direktno Internetu;
- prihvata konekcije samo iz potrebne application zone;
- koristiti zasebnog application DB korisnika;
- jak credential;
- minimalne privilegije.

---

# 35. Database roles

Razmotriti najmanje:

```text
migration/admin role
application runtime role
backup role
read-only reporting role ako kasnije bude potrebno
```

Runtime aplikacija ne treba da ima nepotrebne schema administration privilegije.

---

# 36. Database encryption

Podaci u tranzitu:

- koristiti TLS gde topologija to zahteva.

Podaci na disku:

- koristiti enkripciju storage/volume sloja gde infrastruktura to omogućava.

Posebna field-level enkripcija uvodi se samo za podatke gde postoji konkretan zahtev.

Passwords/secrets se ionako ne čuvaju u CRM bazi.

---

# 37. Redis Security

Redis:

- nije javno dostupan;
- samo internal network;
- authentication gde je podržana/konfigurisana;
- ne koristiti kao trajni source-of-truth za poslovne podatke.

Redis failure ne sme trajno izgubiti tiket.

---

# 38. Background Jobs

Critical jobs:

- Email ingestion;
- outgoing email;
- SLA;
- notifications;
- auto-close;
- alerts.

Moraju imati:

- retry;
- backoff;
- failed state;
- observability;
- manual retry gde je potrebno.

---

# 39. Idempotency

Email ingestion i drugi integration job-ovi moraju biti idempotentni.

Isti Graph događaj/poruka:

```text
1 email
=
max 1 business processing result
```

Ponovni event ne pravi dupli tiket.

---

# 40. Failed Job Handling

Failed job mora biti vidljiv.

Ne dozvoliti:

```text
job failed
→ silently disappeared
```

Potrebno:

- log;
- status;
- reason;
- retry count;
- last failure;
- manual retry;
- alert za kritične integracije.

---

# 41. Audit Log

Audit predstavlja poslovnu/security istoriju.

Auditovati:

- permission izmene;
- role izmene;
- **izmene Finance privilegija** (`DEC-17`);
- **izmene HR privilegija** (`DEC-17`);
- **odbijene pokušaje izmene sopstvenih rola/permissions** (`DEC-17`);
- **izmenu `companies.account_manager_user_id`** — menja ko vidi firmu kroz
  `OWNED_COMPANIES` scope (`GAP-06`);
- user enable/disable;
- Company critical izmene;
- Contract izmene;
- financial izmene;
- Customer Service izmene;
- Priority;
- Queue;
- Assignment;
- SLA override;
- Ticket resolve/close/reopen;
- Provider Case;
- druge značajne akcije.

---

# 42. Audit sadržaj

Minimalno:

```text
timestamp
actor_user_id
entity_type
entity_id
action
old_value
new_value
request_id / correlation_id gde je korisno
source_ip gde je opravdano
```

Ne zapisivati tajne u audit log.

---

# 43. Audit immutability

Standardni korisnički UI:

```text
READ ONLY
```

Audit zapis se ne menja niti briše kroz običnu administraciju.

Tačan retention se definiše posebnom politikom.

---

# 44. Application Logs

Application log nije audit log.

Application logs beleže:

- errors;
- warning;
- integration failures;
- worker status;
- request correlation;
- startup/shutdown;
- health failures.

---

# 45. Log sadržaj i privacy

Ne zapisivati u plain text log:

- access tokens;
- refresh tokens;
- passwords;
- Graph credentials;
- database passwords;
- kompletne session cookies;
- privatne ključeve.

Email body i attachment sadržaj ne treba rutinski dump-ovati u tehničke logove.

---

# 46. Correlation / Request ID

Svaki API request treba da može dobiti correlation/request ID.

Primer:

```text
Request ID: a12f...
```

Korisnički error može prikazati reference ID bez stack trace-a.

To olakšava troubleshooting.

---

# 47. Monitoring — osnovni servisi

Pratiti najmanje:

```text
Reverse Proxy
Web
API
Worker
PostgreSQL
Redis
Object Storage
Graph Integration
Backup Jobs
Disk Usage
```

---

# 48. Health Checks

Predvideti:

```text
/health/live
/health/ready
```

ili ekvivalent.

`live`:

- proces radi.

`ready`:

- aplikacija može da služi zahtev;
- potrebne kritične dependency veze rade prema definiciji.

---

# 49. Graph monitoring

Pratiti:

- last successful ingestion;
- failed ingestion count;
- pending queue;
- duplicate events;
- outgoing mail failures;
- last successful outgoing email;
- Graph auth failure.

---

# 50. SLA Worker monitoring

Pratiti:

- last successful SLA processing cycle;
- failed jobs;
- backlog;
- worker offline;
- threshold events.

Ako SLA worker ne radi, tiket UI ne sme lažno predstavljati da je sve zdravo.

---

# 51. Infrastructure metrics

Minimalno:

- CPU;
- RAM;
- disk usage;
- disk latency gde je dostupno;
- DB connections;
- PostgreSQL size;
- Redis memory;
- object storage size;
- container/service restart count.

---

# 52. Alerting

Operativna upozorenja treba slati za:

- API down;
- DB down;
- disk skoro pun;
- backup failure;
- Graph ingestion failure;
- outgoing email queue failure;
- worker stopped;
- malware scanner unavailable ako blokira upload pipeline;
- SSL certificate problem;
- repeated application errors.

---

# 53. Alert severity

Predlog:

```text
INFO
WARNING
CRITICAL
```

Critical:

- production unavailable;
- DB unavailable;
- backup repeatedly failed;
- email ingestion stopped;
- disk near exhaustion;
- data integrity risk.

---

# 54. Monitoring tools

**Status: ZAKLJUČANO (`DEC-09`).**

## Od M0 / Phase 0

```text
Pino            structured JSON logging
Prometheus      metrike
Grafana         dashboards
Alertmanager    alerting
Uptime Kuma     blackbox provera + SSL expiry
Docker          log rotation
```

## Pre M9 / Email-to-Ticket

```text
Loki + Promtail   centralizovani logovi
```

Centralizovani logovi se uvode pre Email-to-Ticket faze jer dijagnostika threading i ingestion problema zahteva pretragu logova kroz više servisa.

Ne uvoditi nepotrebno kompleksan observability stack izvan ovog seta bez odobrenja.

---

# 55. Backup ciljevi

Backup mora obuhvatiti:

```text
PostgreSQL
Object Storage
Critical Configuration
Deployment files
Secrets recovery procedure
```

Git nije backup za production bazu niti attachment-e.

---

# 56. Database Backup

Minimalno:

- dnevni full/logical ili odgovarajući backup;
- mogućnost češćeg backup/PITR modela ako poslovni zahtev to opravda;
- retention;
- off-host kopija;
- monitoring uspešnosti.

---

# 57. Object Storage Backup

Attachment-i i dokumenti su poslovni podaci.

Backup mora obuhvatiti object storage.

DB backup bez object storage backup-a nije kompletan backup sistema.

---

# 58. Off-host backup

Najmanje jedna backup kopija mora biti van primarnog application host-a.

Primer:

```text
Production VM
     ↓
Backup repository on separate infrastructure
```

Po mogućnosti dodatna kopija na geografski/logički odvojenu lokaciju.

---

# 59. Backup retention — početni predlog

Tačnu politiku potvrditi pre go-live-a.

Početni radni predlog:

```text
Daily      14–30 dana
Weekly     8–12 nedelja
Monthly    12 meseci
```

Ako poslovni/compliance zahtevi nalažu drugačije, politika se menja.

---

# 60. RPO i RTO

Pre produkcije IT011 mora eksplicitno prihvatiti:

## RPO

Koliko podataka je prihvatljivo izgubiti.

## RTO

Koliko dugo sistem može biti nedostupan.

Početni predlog za diskusiju:

```text
RPO: 24h nije idealan za Ticketing
RTO: nekoliko sati
```

Za aktivni Ticketing preporučuje se bolji RPO od jednog dnevnog backup-a.

Konačne vrednosti moraju biti poslovno dogovorene pre produkcije.

---

# 61. Restore test

Backup nije pouzdan dok restore nije testiran.

Najmanje periodično:

```text
Restore database
Restore object storage sample/full set
Start isolated test environment
Verify referential integrity
Verify sample attachments
Verify login/application startup gde je moguće
```

---

# 62. Restore runbook

Napraviti zasebnu operativnu proceduru pre go-live-a:

```text
RUNBOOK-RESTORE.md
```

Treba da sadrži:

- lokaciju backup-a;
- potrebne credentials procedure;
- restore redosled;
- DB restore;
- object storage restore;
- application config;
- validation;
- rollback/stop conditions.

---

# 63. Disaster Recovery

Početni MVP ne zahteva active-active HA.

Ali treba imati dokumentovan recovery plan za:

- gubitak VM-a;
- corruption baze;
- gubitak storage-a;
- neuspešan deployment;
- Graph credential failure;
- ransomware/compromise sumnju.

---

# 64. High Availability

HA nije obavezan MVP uslov ako poslovni zahtevi to ne zahtevaju.

Ne uvoditi cluster kompleksnost bez potrebe.

Arhitektura treba da omogući kasnije:

- odvojeni DB;
- više application instance-i;
- external object storage;
- HA Redis;
- load balancer.

---

# 65. Deployment model

Production deployment treba da bude automatizovan koliko je praktično.

Ne preporučuje se:

- ručno editovanje produkcionih fajlova;
- ručno kopiranje random foldera;
- direktno menjanje source koda na serveru.

Koristiti:

```text
versioned artifact/image
+
documented deployment procedure
```

---

# 66. Docker Security

Container principi:

- minimal base images;
- ne pokretati kao root gde nije potrebno;
- read-only filesystem gde je praktično;
- minimalno mount-ova;
- secrets ne bake-ovati u image;
- health checks;
- resource limits gde ima smisla.

---

# 67. Image / Dependency Scanning

Preporučljivo:

- dependency vulnerability scanning;
- container image scanning;
- lockfile;
- redovni update-i.

Ne raditi nekontrolisan automatic major upgrade production dependency-a.

---

# 68. Patching

Definisati redovan patch ciklus za:

- Linux host;
- Docker/Container runtime;
- reverse proxy;
- PostgreSQL;
- Redis;
- Node runtime;
- aplikacione dependency-je.

Critical security update može zahtevati vanredni patch.

---

# 69. Dependency Management

Koristiti lockfile.

Dependency upgrade:

```text
Development
→ Tests
→ Staging
→ Production
```

Ne raditi `latest` upgrade direktno na production-u.

---

# 70. CI/CD

Poželjno uvesti pipeline.

Minimalno:

```text
Lint
Type Check
Unit Tests
Build
Integration Tests where practical
Artifact/Image Build
```

Production deployment treba da ima kontrolisanu approval tačku.

---

# 71. Database migrations u deployment-u

Migracije se izvršavaju kroz **Prisma** versioned migration sistem (`DEC-01`).

Migration:

- versioned;
- review-ovana;
- testirana na staging-u;
- backup pre rizične production migracije;
- ne izvršavati nekontrolisano iz svakog application instance-a — migracija je odvojen, kontrolisan deployment korak.

Kod destruktivnih promena koristiti multi-step migration.

---

# 72. Rollback

Deployment plan mora odgovoriti:

```text
Šta ako nova verzija ne radi?
```

Predvideti:

- prethodni application image/artifact;
- DB compatibility;
- backup pre rizične migration;
- rollback procedure.

Migration koja uništi podatke ne može se rešiti samo vraćanjem starog container-a.

---

# 73. Feature Flags

Za rizične funkcije koristiti:

```text
email_ingestion_enabled
automatic_acknowledgement_enabled
sla_worker_enabled
auto_close_enabled
provider_automation_enabled
```

Omogućava da se funkcionalnost isključi bez kompletnog rollback-a.

---

# 74. Environment separation

Development, Staging i Production moraju biti logički odvojeni.

Ne koristiti:

- isti DB;
- isti Redis namespace bez jake izolacije;
- isti object bucket;
- iste production secrets.

---

# 75. Test Data

Staging ne treba rutinski da koristi kompletnu kopiju production podataka.

Koristiti synthetic/test podatke kada je moguće.

Ako je production kopija potrebna za troubleshooting:

- minimalizovati podatke;
- kontrolisati pristup;
- anonimizovati gde je praktično;
- obrisati nakon svrhe.

---

# 76. Production access

Server/DB production access dati samo korisnicima kojima je potreban.

Razdvojiti:

- application user;
- admin operator;
- backup service;
- monitoring service.

Ne deliti jedan administratorski nalog između više ljudi.

---

# 77. SSH / Server Access

Ako se koristi SSH:

- individualni nalozi/ključevi;
- bez shared password-a;
- ograničiti source pristup gde je moguće;
- disable direct root login gde je praktično;
- audit pristupa;
- key rotation/offboarding.

---

# 78. Firewall

Production host treba da izlaže samo potrebne portove.

Tipično:

```text
443
```

i eventualno administrativne portove samo iz trusted management mreže/VPN-a.

PostgreSQL, Redis i MinIO management port ne izlagati Internetu.

---

# 79. Reverse Proxy

Reverse proxy je **Caddy** (`DEC-10`).

Reverse proxy odgovoran za:

- TLS;
- request size limits;
- security headers deo;
- routing po same-origin modelu (`DEC-03`):
  - `portal.it011.com/*` → Web,
  - `portal.it011.com/api/*` → API;
- timeout politike;
- access logs;
- eventualni rate limit deo.

Sertifikat mora biti obnovljiv bez izlaganja sistema Internetu (§4).

---

# 80. Upload Limits

Definisati:

- maksimalnu veličinu pojedinačnog attachment-a;
- maksimalnu ukupnu veličinu poruke;
- prihvatljive tipove.

Vrednosti ne hardcode-ovati bez konfiguracije.

---

# 81. Database Connection Pooling

API treba da koristi kontrolisan connection pool.

Ne dozvoliti da svaka aplikaciona operacija nekontrolisano otvara novu DB konekciju.

Pratiti:

- active;
- idle;
- max connections;
- timeout.

---

# 82. Data Integrity

Koristiti:

- foreign keys;
- unique constraints;
- transactions;
- server-side validation.

Audit log nije zamena za database constraints.

---

# 83. Transaction Boundaries

Operacije koje moraju biti atomske:

Primer Email-to-Ticket:

```text
Create Ticket
+
Create initial message
+
Store email linkage
```

ne treba da ostanu u polovičnom stanju ako deo kritične transakcije ne uspe.

External side effects poput email slanja obrađuju se kroz job/outbox model.

---

# 84. Outbox Pattern

Za pouzdane spoljne akcije preporučuje se transakcioni outbox ili ekvivalentan pouzdan job model.

Primer:

```text
User sends customer reply
        ↓
DB stores outgoing message + job intent
        ↓
Worker sends email
        ↓
Status SENT / FAILED
```

Ne označavati email kao poslat pre stvarnog uspeha.

---

# 85. Email failure state

Timeline:

```text
Outgoing Reply
Status: FAILED
```

Korisnik dobija:

```text
Retry
```

Failure se loguje i može generisati alert ako je sistemski problem.

---

# 86. Security Events

Posebno pratiti:

- repeated permission denied;
- admin role changes;
- **dodelu ili oduzimanje Finance privilegija** — alert ka Management-u (`DEC-17`);
- **dodelu ili oduzimanje HR privilegija** — alert ka Management-u (`DEC-17`);
- **pokušaj izmene sopstvenih rola/permissions** (`DEC-17`);
- **pristup dokumentu bez validnog parent konteksta** (`GAP-08`);
- Entra user mapping changes;
- suspicious upload blocks;
- failed Graph auth;
- unexpected production config changes;
- backup disable/failure;
- audit pipeline failure.

---

# 87. Incident Response

Pre produkcije napraviti osnovni:

```text
RUNBOOK-SECURITY-INCIDENT.md
```

Scenario:

- kompromitovan korisnik;
- kompromitovan Graph credential;
- kompromitovan server;
- sumnja na data exfiltration;
- malware attachment incident;
- ransomware.

---

# 88. Incident Response — osnovni koraci

Generički:

```text
Detect
↓
Contain
↓
Preserve Evidence
↓
Eradicate
↓
Recover
↓
Review
```

Detalji zavise od incidenta.

---

# 89. Graph credential compromise

Ako postoji sumnja:

1. revoke/disable credential;
2. stop email ingestion feature flag po potrebi;
3. izdati novi credential/certificate;
4. pregledati Graph audit/sign-in podatke;
5. proveriti neočekivane mailbox akcije;
6. ponovo uključiti integration tek nakon potvrde.

---

# 90. Application compromise

Ako postoji sumnja:

- izolovati host;
- sačuvati logove;
- ne uništavati dokaz pre procene;
- rotirati secrets;
- proveriti DB pristup;
- proveriti object storage;
- deploy iz clean trusted build-a;
- restore iz poznate dobre kopije ako je potrebno.

---

# 91. Backup Security

Backup sadrži iste ili skoro iste osetljive poslovne podatke kao production.

Zato backup mora imati:

- kontrolisan pristup;
- enkripciju gde je moguće;
- odvojene credentials;
- zaštitu od brisanja/ransomware rizika gde infrastruktura omogućava;
- retention.

---

# 92. Backup deletion protection

Poželjno je imati kopiju koju production application/admin credential ne može lako da obriše.

Cilj:

```text
Compromised production
≠
automatski izgubljen backup
```

---

# 93. Operational Runbooks

Pre go-live-a napraviti najmanje:

```text
RUNBOOK-DEPLOYMENT.md
RUNBOOK-ROLLBACK.md
RUNBOOK-BACKUP.md
RUNBOOK-RESTORE.md
RUNBOOK-EMAIL-FAILURE.md
RUNBOOK-GRAPH-AUTH.md
RUNBOOK-SECURITY-INCIDENT.md
RUNBOOK-USER-OFFBOARDING.md
```

Ne moraju biti dugački, ali moraju biti izvršivi.

---

# 94. Daily Operations

Administrator treba brzo da vidi:

- application health;
- failed jobs;
- Graph ingestion health;
- outgoing mail failures;
- backup status;
- disk usage;
- critical application errors.

Cilj nije da administrator svaki dan ručno proverava deset servera.

---

# 95. Weekly Operations

Preporuka:

- pregled failed jobs;
- backup success;
- storage trend;
- security alert pregled;
- unusual audit events;
- pending application updates;
- certificate status.

---

# 96. Monthly Operations

Preporuka:

- restore test ili prema definisanoj periodici;
- dependency/security update review;
- permission review za privilegovane naloge;
- inactive user review;
- capacity trend;
- audit/log retention health;
- runbook update gde je potrebno.

---

# 97. Privileged Access Review

Periodično pregledati:

- System Administrators;
- role managers;
- finance access;
- HR access;
- queue leads;
- production server access;
- DB admin access.

Princip:

```text
No longer needed
→ remove
```

---

# 98. Data Retention

Tačan retention za:

- Tickets;
- email messages;
- attachments;
- audit;
- application logs;
- backups;

nije još formalno definisan.

Ne implementirati automatsko brisanje poslovnih podataka bez potvrđene politike.

---

# 99. Log Retention

Application log retention može biti kraći od poslovnog audit retention-a.

Primer koncepta:

```text
Application logs → operativni retention
Audit logs       → duži poslovni/security retention
Tickets          → poslovna istorija
Backups          → zasebna retention politika
```

Tačne brojke se definišu pre production-a.

---

# 100. Privacy / Personal Data

CRM sadrži poslovne kontakt podatke fizičkih lica.

Primeniti data minimization:

- čuvati ono što je potrebno za poslovnu svrhu;
- ne unositi nepotrebne privatne podatke;
- ograničiti HR i finansijske podatke permissions modelom;
- kontrolisati export.

---

# 101. Excel Export Security

**Status: ZAKLJUČANO (`GAP-07` / `DEC-20`, `03-ROLES-AND-PERMISSIONS.md` §15a).**

Zaseban `*.export` permission namespace se **ne uvodi**.

Export koristi:

- isti backend read permission kao odgovarajući API poziv;
- isti scope filter;
- isti field projection / serialization sloj.

> Korisnik nikada ne sme kroz Excel/CSV export dobiti podatak koji ne sme da vidi u aplikaciji.

Primer:

NOC korisnik:

```text
Export Customer Services
```

ne dobija skrivene:

- Customer MRC / OTC;
- Provider MRC / OTC;
- margin.

Export endpoint radi server-side filtering.

Implementaciono ograničenje: export **ne sme** graditi sopstveni upit ni sopstveni
mapper. Ako zaobiđe zajednički serialization sloj, pravilo se ne može garantovati i
regresija prolazi nezapaženo.

---

# 102. Bulk Operations

Bulk akcije su visokorizične.

Ako se uvedu:

- permission;
- preview;
- confirmation;
- audit;
- ograničenje broja objekata;
- background job za velike promene.

---

# 103. Admin UI Security

Admin ekrani:

- Users;
- Roles;
- Permissions;
- Queue;
- Settings;
- Integration;

moraju imati stroži access control.

Ekrani za role i permissions moraju sprovoditi `DEC-17` (§11): sopstveni nalog se ne
može menjati, a izmene Finance/HR privilegija se auditiraju i alertuju. Ograničenje je
backend kontrola — nije dovoljno onemogućiti dugme u UI-u.

Ne prikazivati Graph secret u UI nakon inicijalnog unosa.

---

# 104. Configuration Management

Konfiguraciju podeliti na:

## Source-controlled config

- non-secret defaults;
- schema;
- feature definitions.

## Environment config

- URLs;
- environment name;
- non-sensitive deployment parametri.

## Secrets

- credentials;
- keys;
- certificates.

---

# 105. Production configuration changes

Kritične izmene:

- Graph integration;
- feature flags;
- SLA global defaults;
- authentication;
- storage;

treba auditovati gde aplikacija njima upravlja.

---

# 106. Maintenance Mode

Poželjno podržati kontrolisan maintenance mode.

Primer:

```text
Sistem je trenutno u planiranom održavanju.
```

Ne prikazivati raw 502/stack trace korisnicima tokom planiranog održavanja.

---

# 107. Graceful Shutdown

API/Worker container treba da podrži graceful shutdown.

Worker ne treba prekinuti aktivni email processing usred operacije bez retry mehanizma.

---

# 108. Resource Limits

Production container-i treba da imaju razumna ograničenja/monitoring za:

- memory;
- CPU;
- queue concurrency.

Cilj je sprečiti da jedan runaway servis obori ceo host.

---

# 109. Capacity Planning

Pratiti rast:

- Ticket count;
- email messages;
- attachment storage;
- audit table;
- DB size;
- object storage;
- job volume.

Arhitektura treba da skalira vertikalno u početku.

Ne uvoditi distribuiranu arhitekturu bez realnog razloga.

---

# 110. Database Maintenance

Planirati:

- VACUUM/autovacuum health;
- index health;
- statistics;
- DB growth;
- backup size;
- long-running queries.

Koristiti PostgreSQL standardne mehanizme i monitoring.

---

# 111. Application Performance

Pratiti:

- API latency;
- slow endpoints;
- error rate;
- DB query latency;
- queue processing time;
- global search latency.

Client 360 i Ticket list ne smeju učitavati nepotrebne kompletne istorije.

---

# 112. Security Testing

Pre go-live-a najmanje:

- auth bypass test;
- permission bypass test;
- IDOR/object access test;
- XSS test;
- upload test;
- malicious filename test;
- oversized file test;
- CORS review;
- CSRF review;
- rate limit test;
- security header review;
- sensitive data exposure test.

---

# 113. Dependency / SAST scanning

Poželjno u CI-u:

- dependency vulnerability scan;
- static analysis;
- secret scanning.

Secret scanning treba da spreči slučajan commit credential-a.

---

# 114. Penetration Test

Nije obavezan uslov za prvi interni development milestone.

Pre šire produkcione upotrebe preporučuje se:

- interni security review;
- a zatim eksterni penetration test ako rizik/budžet opravdava.

Posebno testirati:

- permissions;
- file upload;
- email rendering;
- Graph integration;
- admin funkcije.

---

# 115. Production Readiness Security Checklist

Pre go-live-a mora biti potvrđeno:

```text
[ ] Entra SSO radi
[ ] MFA/Conditional Access policy potvrđena
[ ] Lokalni unauthorized users blokirani
[ ] Backend permissions testirani
[ ] Finance data segregation testirana
[ ] HR segregation testirana
[ ] HTTPS only
[ ] Security headers
[ ] CORS
[ ] CSRF prema auth modelu
[ ] Input validation
[ ] HTML/email sanitization
[ ] Attachment limits
[ ] Malware scanning ili formalno prihvaćen privremeni rizik
[ ] Secrets van Git-a
[ ] Graph least-privilege review
[ ] DB nije javno izložena
[ ] Redis nije javno izložen
[ ] Object storage nije public
[ ] Audit radi
[ ] Backup radi
[ ] Restore test uspešan
[ ] Failed jobs vidljivi
[ ] Graph failures alertovani
[ ] Outgoing mail failure nije prikazan kao SENT
[ ] Production monitoring aktivan
[ ] Deployment procedure dokumentovana
[ ] Rollback procedure dokumentovana
```

---

# 116. Production Readiness Operations Checklist

```text
[ ] Development odvojen
[ ] Staging odvojen
[ ] Production odvojen
[ ] Git repository postoji
[ ] CI testovi prolaze
[ ] DB migrations versioned
[ ] Production backup automatizovan
[ ] Object storage backup automatizovan
[ ] Off-host backup postoji
[ ] Backup retention podešen
[ ] RPO/RTO prihvaćeni
[ ] Health checks rade
[ ] Disk monitoring radi
[ ] API monitoring radi
[ ] Worker monitoring radi
[ ] Graph ingestion monitoring radi
[ ] Backup monitoring radi
[ ] SSL renewal praćen
[ ] Admin access dokumentovan
[ ] Runbooks dostupni
```

---

# 117. Security acceptance kriterijumi

Sistem se ne smatra bezbednim za produkciju ako:

- permissions postoje samo u frontend-u;
- NOC može API pozivom dobiti MRC;
- Graph credential je u Git-u;
- DB je javno dostupna;
- attachment može izvršiti script u Ticket UI-u;
- interna napomena može postati customer email zbog frontend flag greške;
- failed outgoing email izgleda kao poslat;
- audit može običan admin da obriše bez traga;
- nema backup-a attachment-a;
- backup nikada nije restore-testiran;
- email ingestion može tiho prestati bez alarma;
- production i development dele iste secrets/podatke bez opravdanja.

---

# 118. Operations acceptance kriterijumi

Production operacija nije spremna ako administrator ne može brzo da odgovori na pitanja:

```text
Da li aplikacija radi?
Da li baza radi?
Da li Email-to-Ticket radi?
Da li outbound email radi?
Da li worker radi?
Da li SLA worker radi?
Da li backup od sinoć postoji?
Koliko je disk popunjen?
Da li postoje failed jobs?
Koja verzija aplikacije je trenutno u produkciji?
Kako da vratim prethodnu verziju?
Kako da restore-ujem bazu?
```

---

# 119. Tehničke odluke koje Claude Code treba da potvrdi

Technical Review je izvršen — `12-TECHNICAL-IMPLEMENTATION-REVIEW.md`.

Status pojedinačnih stavki:

| # | Odluka | Status |
|---|---|---|
| 1 | ORM za PostgreSQL | **ZAKLJUČANO** — Prisma (`DEC-01`) |
| 2 | Migration mehanizam | **ZAKLJUČANO** — Prisma versioned migracije, uz `DEC-01` |
| 3 | Entra/OIDC biblioteka | OTVORENO |
| 4 | Session/token model | **ZAKLJUČANO** — `DEC-04`, §12 |
| 5 | Tačne Microsoft Graph permissions | OTVORENO |
| 6 | Certificate vs client secret pristup | OTVORENO |
| 7 | Queue/outbox implementacija | OTVORENO |
| 8 | Malware scanning model | OTVORENO |
| 9 | Minimalni monitoring stack | **ZAKLJUČANO** — `DEC-09`, §54 |
| 10 | Logging format | **ZAKLJUČANO** — Pino, `DEC-09`, §54 |
| 11 | Secrets management za MVP | OTVORENO |
| 12 | Backup alat/procedura | OTVORENO |
| 13 | Deployment pipeline | OTVORENO |
| 14 | Reverse proxy | **ZAKLJUČANO** — Caddy (`DEC-10`), §79 |
| 15 | Production topology | **ZAKLJUČANO** — internal/VPN (`OQ-21`), §4 |

Otvorene stavke se rešavaju po milestone-ima, prema `12-TECHNICAL-IMPLEMENTATION-REVIEW.md` §15.

Ne sme se menjati poslovna security pravila bez odobrenja.

---

# 120. Preporučeni sledeći dokumenti / runbooks

Posle početne implementacije napraviti:

```text
09-DEPLOYMENT-AND-ENVIRONMENTS.md
10-TESTING-AND-ACCEPTANCE.md
```

i operativne runbook fajlove:

```text
RUNBOOK-DEPLOYMENT.md
RUNBOOK-ROLLBACK.md
RUNBOOK-BACKUP.md
RUNBOOK-RESTORE.md
RUNBOOK-EMAIL-FAILURE.md
RUNBOOK-GRAPH-AUTH.md
RUNBOOK-SECURITY-INCIDENT.md
RUNBOOK-USER-OFFBOARDING.md
```

Runbook dokumenti treba da opisuju stvarnu implementaciju tek kada ona postoji.

---

# 121. Finalna Security / Operations smernica

IT011 CRM/Intranet platforma mora biti projektovana tako da:

> kompromitovanje jednog sloja ne daje automatski pristup svim drugim slojevima, kritične akcije ostavljaju audit trag, integracione greške nisu tihe, poslovni podaci mogu biti vraćeni iz proverene backup kopije i administrator može brzo da utvrdi stanje sistema.

Bezbednost, backup i monitoring nisu aktivnosti koje se dodaju nakon završetka aplikacije.

Oni su deo MVP arhitekture od prvog produkcionog deployment-a.
