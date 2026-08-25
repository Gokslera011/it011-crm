# IT011 CRM / Intranet Platforma
## 01 — Project Scope

**Status:** Draft v0.2  
**Projekat:** IT011 Internal Business Platform  
**Tip sistema:** Interni CRM / Intranet / Ticketing sistem  
**Primarni korisnici:** Zaposleni IT011  
**Klijentski portal:** Nije predviđen  
**Izvorna osnova:** postojeća IT011 CRM dokumentacija iz 2021. godine + projektne odluke iz konsultacija 2026.

---

# 1. Svrha projekta

Cilj projekta je razvoj centralne interne poslovne platforme za IT011 koja će objediniti:

- CRM podatke;
- klijente i poslovne partnere;
- kontakte;
- lokacije/objekte;
- ugovore i anekse;
- usluge;
- provajdere i podprovajdere;
- tehničke podatke usluga;
- opremu / assets;
- interni Ticketing sistem;
- NOC i Servis workflow;
- događaje i obaveštenja;
- izveštavanje;
- buduće Intranet module.

Sistem treba da postane centralni izvor poslovnih i operativnih informacija za IT011.

---

# 2. Osnovni ciljevi

- centralizacija podataka o klijentima;
- centralizacija kontakata, lokacija, ugovora i usluga;
- evidencija provajdera i podprovajdera;
- pregled aktivnih usluga koje IT011 pruža klijentima;
- pregled tehničkih parametara aktivnih usluga;
- evidencija povezane opreme;
- kontrola početka, trajanja i isteka ugovora;
- automatska obaveštenja o važnim datumima;
- centralni interni Ticketing sistem;
- automatsko kreiranje tiketa iz email poruka;
- organizacija rada Servis i NOC sektora;
- praćenje SLA rokova;
- istorija komunikacije i aktivnosti;
- audit značajnih promena;
- izveštavanje i analiza poslovnih podataka;
- kasnije proširenje sistema na druge sektore.

---

# 3. Koncept sistema

Sistem će biti razvijen kao jedna modularna interna web platforma.

```text
IT011 Portal
│
├── Dashboard
│
├── CRM
│   ├── Klijenti
│   ├── Kontakti
│   ├── Lokacije
│   ├── Ugovori
│   ├── Usluge
│   ├── Provajderi / Dobavljači
│   └── Oprema / Assets
│
├── Ticketing
│   ├── Novi tiketi
│   ├── Nedodeljeni
│   ├── Moji tiketi
│   ├── NOC
│   ├── Servis
│   ├── Hitni
│   ├── SLA rizik
│   └── Arhiva
│
├── Događaji / Obaveze
├── Izveštaji
├── Baza znanja
│
├── Vehicle Diary
├── Godišnji odmori
├── HR / Administracija
│
└── Administracija sistema
```

Prikaz modula i podataka zavisiće od korisničkih prava.

---

# 4. Korisnici sistema

Sistem je namenjen isključivo zaposlenima IT011.

Klijenti:

- nemaju korisničke naloge;
- nemaju pristup portalu;
- ne mogu da prate status tiketa kroz portal;
- komuniciraju sa IT011 putem emaila i drugih standardnih kanala.

Osnovne kategorije internih korisnika:

- System Administrator;
- Management;
- NOC;
- Servis;
- Prodaja;
- Administracija / HR;
- drugi sektori koji budu naknadno definisani.

Detaljan model biće definisan u `03-ROLES-AND-PERMISSIONS.md`.

---

# 5. CRM modul

CRM predstavlja centralni izvor poslovnih informacija.

Za klijenta se čuvaju najmanje:

- naziv firme;
- skraćeni naziv;
- PIB;
- matični broj;
- adresa sedišta;
- grad;
- država;
- web sajt;
- opšti email;
- opšti telefon;
- tip poslovnog partnera;
- status;
- kontakt osobe;
- poslovne lokacije;
- ugovori;
- usluge;
- oprema;
- događaji;
- tiketi;
- dokumenti;
- interne napomene.

---

# 6. Klijenti i lokacije

Jedna firma može imati neograničen broj fizičkih lokacija / objekata.

Lokacija može sadržati:

- naziv lokacije;
- adresu;
- grad;
- državu;
- radno vreme;
- lokalne kontakt osobe;
- tehničke napomene;
- aktivne usluge;
- opremu;
- tikete;
- dokumentaciju.

Lokacija se ne briše ako postoje istorijski podaci, već prelazi u `Inactive` status.

---

# 7. Kontakti

Kontakt pripada klijentu.

Kontakt može biti povezan sa:

- jednom lokacijom;
- više lokacija;
- svim lokacijama klijenta.

Kontakt može imati više funkcija:

- Primary Contact;
- IT Contact;
- Technical Contact;
- Finance;
- Management;
- Administration;
- 24/7 Emergency Contact.

Čuvaju se najmanje:

- ime;
- prezime;
- funkcija;
- email;
- telefon;
- mobilni;
- jezik komunikacije;
- interne napomene;
- status Active/Inactive.

Bivši kontakti se ne brišu iz istorije.

---

# 8. Client 360° pregled

Svaki klijent treba da ima centralni detaljni ekran.

Predloženi tabovi:

```text
Pregled
Kontakti
Lokacije
Ugovori
Usluge
Tiketi
Oprema
Događaji
Dokumenti
Komunikacija
```

Cilj je da zaposleni sa jednog mesta može da vidi kompletnu poslovnu i operativnu istoriju klijenta.

---

# 9. Ugovori

Ugovor pripada klijentu.

Ugovor nije strogo vezan za jednu lokaciju.

Može pokrivati:

- jednu lokaciju;
- više odabranih lokacija;
- sve lokacije klijenta.

Kod ISP usluga tipičan slučaj je jedna usluga / jedna lokacija.

Kod IT održavanja jedan ugovor može obuhvatiti više lokacija.

Ugovor treba da sadrži najmanje:

- broj ugovora;
- klijenta;
- datum početka;
- datum isteka;
- trajanje;
- status;
- otkazni rok;
- period automatskog produženja;
- MRC;
- OTC;
- valutu;
- opis;
- dokument ugovora;
- povezane usluge;
- povezane lokacije;
- povezane provajdere;
- anekse / verzije.

Sistem treba da upozorava odgovorne zaposlene o približavanju isteka ili otkaznog roka.

---

# 10. Service Catalog i Customer Service

Razdvajaju se:

## Service Catalog

Definiše vrstu usluge.

Primeri:

- Internet DIA;
- L2;
- L3;
- MPLS;
- VPN;
- Hosting;
- Housing;
- VoIP;
- Microsoft 365;
- Managed IT Support;
- Backup;
- Security;
- održavanje;
- druge IT usluge.

## Customer Service / Service Instance

Predstavlja konkretnu uslugu koju IT011 pruža konkretnom klijentu.

Customer Service može biti vezan za:

- jednu lokaciju;
- izabrane lokacije;
- sve lokacije.

---

# 11. Tehnički podaci usluga

Različite usluge imaju različite tehničke podatke.

Primer ISP / connectivity usluge:

- bandwidth;
- Circuit ID;
- tip veze;
- WAN/Public IP;
- subnet;
- gateway;
- VLAN ID;
- CPE;
- model uređaja;
- serial number;
- demarcation point;
- provider;
- SLA;
- datum aktivacije;
- MRC klijent;
- MRC provajder;
- OTC.

Primer Microsoft 365 usluge:

- Tenant ID;
- tenant name;
- primary domain;
- broj licenci;
- tip licenci;
- renewal date;
- odgovorni tim.

Sistem mora podržati dinamička tehnička polja prema tipu usluge.

---

# 12. Provajderi / podprovajderi

Za provajdera se mogu čuvati:

- naziv;
- PIB;
- adresa;
- NOC email;
- NOC telefon;
- emergency telefon;
- account manager;
- tehnički kontakt;
- support portal;
- način prijave kvara;
- radno vreme;
- napomene.

Customer Service može biti povezan sa provajderom.

---

# 13. Oprema / Assets

Oprema se vodi kao poseban entitet, ne kao slobodno tekstualno polje.

Asset može sadržati:

- proizvođača;
- model;
- serial number;
- asset tag;
- IP adresu;
- MAC adresu;
- lokaciju;
- vlasništvo;
- status;
- datum instalacije;
- warranty;
- povezane usluge;
- povezane tikete.

Ownership:

- IT011;
- Client;
- Provider;
- Other.

---

# 14. Bezbednost credentials podataka

CRM nije password manager.

Ne čuvaju se kao obična CRM polja:

- administratorske lozinke;
- VPN private keys;
- API secrets;
- recovery codes;
- drugi poverljivi credentials.

Sistem može čuvati referencu prema eksternom Password Vault sistemu.

---

# 15. Ticketing sistem

Ticketing je potpuno interni IT011 modul.

Tiket može nastati:

- ručno;
- emailom;
- kasnije monitoring integracijom;
- kasnije API integracijom;
- internim scheduled procesima.

MVP obuhvata:

- Manual;
- Email.

---

# 16. Email-to-Ticket

Mailbox:

`tickets@it011.com`

Kada stigne email sistem treba da:

1. preuzme sender-a;
2. preuzme Subject;
3. preuzme body;
4. preuzme attachments;
5. proveri da li poruka pripada postojećem tiketu;
6. pokuša da identifikuje kontakt;
7. identifikuje firmu;
8. predloži lokaciju;
9. predloži moguće usluge;
10. proceni početni prioritet;
11. odredi queue;
12. kreira tiket ako je nova prijava;
13. dodeli Ticket ID;
14. pošalje acknowledgement;
15. pošalje internu notifikaciju.

Primer Ticket ID:

`IT011-2026-001247`

---

# 17. Prepoznavanje firme i kontakta

Redosled:

1. tačna email adresa poznate kontakt osobe;
2. domen povezan sa firmom;
3. prethodno definisana pravila;
4. ručna trijaža.

Ako pošiljalac nije prepoznat:

- tiket se ipak kreira;
- dobija oznaku `Neprepoznat pošiljalac`;
- operater ga može povezati sa postojećom firmom/kontaktom;
- operater može kreirati novi kontakt;
- poruka može biti označena kao spam.

---

# 18. Lokacija i usluga na tiketu

Sistem može automatski predložiti lokaciju i potencijalne usluge.

Konačnu odluku potvrđuje IT011 operater.

Sistem ne sme da nagađa kada nema dovoljno podataka.

Jedan tiket može imati:

- jednu `Primary Service`;
- više `Affected Services`;
- jednu ili više pogođenih lokacija kada je potrebno.

---

# 19. Automatska potvrda klijentu

Po kreiranju tiketa klijent dobija samo potvrdu prijema.

Potvrda sadrži:

- informaciju da je zahtev primljen;
- Ticket ID;
- informaciju da će se neko iz IT011 javiti u najkraćem mogućem roku.

Klijent ne dobija:

- portal link;
- interni status;
- interne komentare;
- internu organizaciju dodele.

Automatski acknowledgement se ne računa kao First Response SLA.

---

# 20. Email threading

Odgovor klijenta na postojeći tiket ne kreira novi tiket.

Povezivanje se vrši pomoću kombinacije:

- Message-ID;
- In-Reply-To;
- References;
- Ticket ID iz Subject-a.

Primer:

`[IT011-2026-001247] Problem sa internet vezom`

---

# 21. Interna i eksterna komunikacija

Poruke na tiketu se klasifikuju kao:

- Incoming Customer Email;
- Outgoing IT011 Email;
- Internal Note;
- System Activity;
- NOC/Service record.

UI mora jasno odvojiti:

- `Odgovori klijentu`
- `Dodaj internu napomenu`

Interna napomena nikada ne sme biti poslata klijentu.

---

# 22. Ticket Type i kategorije

Početni Ticket Type:

- Incident;
- Service Request;
- Internal Task.

Početne kategorije:

- Network;
- ISP;
- Microsoft 365;
- Servers;
- Workstations;
- Printers;
- Telephony;
- Security;
- Backup;
- Other.

Subcategory zavisi od kategorije.

---

# 23. Queue model

NOC i Servis koriste isti Ticketing sistem.

Tiket pripada Queue-u i ne mora odmah imati konkretnog operatera.

Primeri:

- NOC;
- Service Desk;
- Infrastructure;
- kasnije dodatni queue-ovi.

Podržava se hibridni način rada:

- zaposleni može koristiti `Take Ticket`;
- Team Lead/Dispatcher/Admin može ručno dodeliti tiket;
- tiket se može prebaciti drugom timu;
- tiket se može reassigned;
- korisnici mogu biti Watchers.

---

# 24. Statusi tiketa

Osnovni workflow:

```text
Novi
↓
Trijaža
↓
Dodeljen
↓
U radu
↓
Rešen
↓
Zatvoren
```

Dodatni statusi:

- Čeka klijenta;
- Čeka provajdera;
- Otkazan;
- Ponovo otvoren.

Kompletna istorija statusa mora ostati sačuvana.

---

# 25. Prioritet

Prioriteti:

- Low;
- Normal;
- High;
- Critical.

Prioritet može biti predložen na osnovu:

- Impact;
- Urgency;
- email Importance;
- ključnih reči;
- klijenta;
- usluge;
- SLA pravila;
- monitoring alarma u budućnosti.

Automatska procena je predlog.

Ovlašćeni operater može ručno promeniti prioritet.

Critical tiket mora imati:

- crvenu oznaku;
- jasan HITNO badge;
- prioritetno sortiranje;
- SLA countdown;
- internu eskalaciju;
- upozorenje ako ostane nedodeljen.

---

# 26. SLA

Svaki relevantan tiket ima najmanje dva SLA targeta:

## First Response SLA

Vreme od kreiranja tiketa do prvog stvarnog odgovora zaposlenog klijentu.

Automatski acknowledgement nije First Response.

## Resolution SLA

Vreme do rešavanja problema.

SLA može zavisiti od:

- klijenta;
- ugovora;
- Customer Service-a;
- prioriteta;
- radnog vremena.

SLA hijerarhija:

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

# 27. SLA kalendari

Podržati:

- 24/7;
- Business Hours;
- Custom Calendar.

Custom Calendar treba da podrži:

- radne dane;
- radno vreme;
- praznike;
- posebne neradne dane.

---

# 28. SLA pause

Početna pravila:

- `Čeka klijenta` → pauzira Resolution SLA;
- `Čeka provajdera` → podesivo;
- `Rešen` → zaustavlja Resolution SLA;
- reopen nastavlja postojeći Resolution SLA osim kada se radi o novom problemu.

---

# 29. SLA upozorenja

Početni pragovi:

- 50% → informational;
- 75% → warning;
- 90% → critical warning;
- 100% → breached.

Critical tiket koji ostane nedodeljen dobija dodatnu internu eskalaciju.

---

# 30. Provider Ticket ID

Ako IT011 otvori prijavu kod podprovajdera, naš tiket može biti povezan sa njihovim Incident/Ticket ID-em.

Primer:

```text
IT011 Ticket: IT011-2026-001247
Provider: A1
Provider Ticket: A1-INC-981223
Status: Čeka provajdera
```

---

# 31. Događaji

Događaji su poseban koncept od tiketa.

Mogu predstavljati:

- podsetnik;
- poslovnu obavezu;
- kontrolu ugovora;
- sastanak;
- zakazanu intervenciju;
- administrativni zadatak.

Mogu biti povezani sa:

- klijentom;
- ugovorom;
- uslugom;
- lokacijom;
- korisnikom;
- tiketom.

---

# 32. Notifikacije

Kanali:

- In-App;
- Email;
- Microsoft Teams kasnije.

Primeri:

- novi tiket;
- Critical tiket;
- dodeljen tiket;
- novi odgovor klijenta;
- SLA warning;
- SLA breach;
- ugovor pred istekom;
- otkazni rok;
- interni mention.

---

# 33. Audit log

Sve značajne poslovne promene moraju biti evidentirane.

Audit sadrži najmanje:

- korisnika;
- datum/vreme;
- entitet;
- akciju;
- staru vrednost;
- novu vrednost.

Audit se ne menja kroz standardni korisnički interfejs.

---

# 34. Dashboard

Dashboard se prilagođava sektoru i pravima.

Primeri widget-a:

- novi tiketi;
- hitni tiketi;
- moji otvoreni tiketi;
- SLA rizik;
- tiketi po statusu;
- tiketi po klijentima;
- događaji za danas;
- ugovori pred istekom;
- poslednje aktivnosti;
- sektorski KPI.

---

# 35. Globalna pretraga

Pretraga treba da obuhvati najmanje:

- firmu;
- kontakt;
- lokaciju;
- ugovor;
- Customer Service;
- Ticket ID;
- sadržaj tiketa;
- asset;
- Circuit ID;
- IP adresu.

---

# 36. Izveštaji

## CRM

- aktivni klijenti;
- aktivni ugovori;
- ugovori pred istekom;
- usluge po klijentu;
- prihod po klijentu;
- trošak provajdera;
- MRC razlika.

## Ticketing

- otvoreni/zatvoreni tiketi;
- tiketi po klijentu;
- tiketi po operateru;
- tiketi po queue-u;
- tiketi po prioritetu;
- First Response prosečno vreme;
- Resolution prosečno vreme;
- SLA breach.

Podaci treba da imaju Excel export.

---

# 37. Ostali Intranet moduli

Planirani budući moduli:

- Vehicle Diary;
- Godišnji odmori;
- HR / Administracija;
- interna dokumentacija;
- baza znanja;
- evidencija interne IT opreme;
- dodatni sektorski moduli.

---

# 38. MVP

Prva produkciona verzija obuhvata:

## Core

- autentikaciju;
- korisnike;
- sektore;
- timove;
- role i prava;
- audit;
- notifikacije.

## CRM

- klijente;
- kontakte;
- lokacije;
- ugovore;
- Customer Services;
- provajdere;
- Assets;
- osnovni Client 360°.

## Ticketing

- ručno kreiranje;
- Email-to-Ticket;
- acknowledgement;
- prepoznavanje klijenta;
- predlog lokacije i usluge;
- prioritete;
- kategorije;
- statuse;
- NOC/Servis queue;
- Take/Assign/Reassign;
- interne napomene;
- email komunikaciju;
- attachments;
- osnovni SLA;
- Provider Ticket ID;
- audit istoriju;
- globalnu pretragu.

---

# 39. Van MVP-a

Nisu obavezni u prvoj verziji:

- klijentski portal;
- mobilna aplikacija;
- AI automatsko rešavanje tiketa;
- Problem Management;
- Change Management;
- workflow designer;
- kompletan HR sistem;
- obračun zarada;
- kompletan DMS;
- kompleksan BI.

Arhitektura ne sme onemogućiti kasnije proširenje.

---

# 40. Osnovna projektna odluka

IT011 sistem se razvija kao:

> Jedinstvena modularna interna poslovna platforma u kojoj CRM predstavlja centralni izvor podataka o klijentima, a Ticketing centralni operativni sistem za NOC i Servis.

Ticketing nije zasebna aplikacija.

CRM, ugovori, usluge, klijenti, lokacije, assets i Ticketing koriste zajednički model podataka.
