# FON Raspored

Personalizovani pregled rasporeda nastave, ispita i kolokvijuma za Fakultet organizacionih nauka (FON).

**https://www.fonraspored.rs/**

## Funkcionalnosti

- **Raspored nastave** - filtriran po godini, programu i grupi; lista ili nedeljni prikaz; na desktopu ravnopravan prekidač između Rasporeda i Rokova
- **Skrivanje termina** - swipe na mobilnom ili klik na termin ga sakriva iz rasporeda (i iz Rokova); bira se koji termini su relevantni; čuva se u localStorage, uz mogućnost vraćanja
- **Ispiti i kolokvijumi** - jedan prikaz (lista ili kalendar) sa filterom za vrstu; prikazuju se samo predmeti koje student sluša; aplikacija se pri otvaranju sama postavlja na Raspored ili Rokove u zavisnosti da li je u toku/blizu stvaran ispitni period
- **Kalendar aktivnosti** - kalendar u Rokovima je obojen po FON kalendaru aktivnosti: ispitni rokovi, kolokvijumske nedelje, neradni dani i dani bez nastave, uz oznaku za onlajn nastavu
- **Inicijali predmeta u kalendaru** - ćelija kalendara u Rokovima pokazuje inicijale predmeta (isto kao PNG slika roka), svaki predmet jednom po ćeliji; puno ime je u listi predmeta ispod kalendara, a svi termini tog dana u detaljima dana. Predmeti istih inicijala dobiju duže oznake (npr. UProj i UProm)
- **Sopstveni događaji u Rokovima** - dodavanje, izmena i brisanje ličnih ispita/kolokvijuma/dogovora koji nisu na FON sajtu (npr. dogovor sa profesorom), sa sopstvenim datumom, vremenom i salom
- **Rokovi kroz oba semestra** - septembarski i oktobarski rok mešaju predmete oba semestra; aplikacija pamti izbor po semestru i (u letnjem) nudi dodavanje zimskih predmeta radi ponavljanja u septembru
- **Promena semestra** - kad se objavi raspored za novi semestar, aplikacija podseća studenta da ponovo izabere predmete, a kad se promeni grupa (npr. ISiT grupe u zimskom su po prezimenu, a u letnjem po modulu) sama nađe novu po modulu i prezimenu; na početku nove školske godine vraća studenta na izbor godine, uz zapamćeno prezime
- **Čekamo raspored** - između kraja ispitnog roka i objave novog rasporeda početna jasno kaže da raspored još nije objavljen, umesto da prikazuje stari, i nudi uključivanje notifikacija da student sazna čim izađe
- **Obavezni i izborni po modulu** - pri izboru predmeta čekirani su samo obavezni predmeti za studentov modul, po planu sa sajta modula; ako FON još nije objavio raspored nekog izbornog bloka, aplikacija to napomene; u Mojim predmetima su obavezni i izborni u odvojenim odeljcima
- **Izborni, preneseni i drugosemestralni predmeti** - tok pri onboardingu za izbor izbornih predmeta, dodavanje prenesenih predmeta iz prethodnih godina i štikliranje predmeta iz drugog semestra (radi tačnih rokova); sve se kasnije može menjati i iz Izmena taba ("Moji predmeti"), ne samo pri onboardingu; tu je i red "Grupa" za promenu grupe (godina, smer i prezime su već popunjeni)
- **Izmena** - ručno biranje termina (predavanje/vežbe) za prenesene predmete ili alternativnog termina za tekući predmet, uz predlog termina bez preklapanja (algoritam bira, AI objasni izbor); dodati termini prate FON-ove izmene, pa pomeren termin sam dobije novo vreme i salu
- **Onboarding tur** - posle prvog izbora predmeta, kratki slajdovi (Izmena, deljenje i izvoz, korisne sitnice), a na kraju korak za početni ekran ili, u instaliranoj aplikaciji, uključivanje notifikacija; ako korisnik ima prenesene predmete, dodatni slajd ga upućuje da im ručno podesi termin
- **Navigacija** - Raspored i Rokovi su glavni tabovi, a Izmena je odvojeno okruglo dugme pored njih, isto na telefonu (donji meni) i na računaru (zaglavlje); izabrani prikazi (lista, kalendar, filter) se pamte
- **Tema** - svetla, tamna ili automatski po telefonu, bira se u Izmeni
- **Glass dizajn** - responzivni "liquid glass" UI, mobilni donji navbar i jasnije razdvojene akcije za raspored, rokove i izmenu termina; font je Jost, i u aplikaciji i na PNG slikama
- **Notifikacija o prijavi** - baner na stranici ispita/kolokvijuma koji se prikazuje kada se bliži ili otvori period prijave; sadrži datume prijave i reklamacija, a dok prijava traje i dugme za eStudent; može se odbaciti za sesiju
- **Push notifikacije (PWA)** - aplikacija se može instalirati na home screen (iOS 16.4+, Android, desktop) i primati Web Push obaveštenja: kada scraper doda nov ispitni/kolokvijumski rok, kad FON ponovo okači rok sa promenjenim terminima („Izmenjen raspored ispita", samo onima koji prate promenjen predmet), na dan početka i poslednjeg dana prijave (ujutru, od 9h, sa linkom ka eStudentu), kad izađe raspored nastave, i kad se izmeni raspored (samo onima kojima se promenio predmet koji prate ili termin koji su dodali, uz naziv predmeta u poruci). Telefonu u browseru aplikacija posle izbora predmeta pokaže kako se dodaje na početni ekran, a instalirana sama ponudi notifikacije; ko odloži, podseti ga još nekoliko puta na Rokovima
- **Izmene rokova** - kad FON promeni termine u roku, na vrhu Rokova se pojavi prozor sa onim što se promenilo za studentove predmete, isti kao „Raspored je izmenjen" na Rasporedu; telefon pamti rok onakav kakav ga je student video, pa server ne čuva stare termine
- **Offline rad** - posle prve posete raspored i rokovi se učitavaju i bez interneta; service worker čuva ljusku aplikacije i podatke, a sveže podatke uvek prvo traži sa mreže kad je veza dostupna
- **Onboarding** - pri prvom posetu student bira godinu, program i grupu; aplikacija pamti izbor
- **Export u sliku i iCal** - raspored ili rokovi se mogu sačuvati kao PNG slika ili uvesti u Google Calendar, Apple Calendar i sl.
- **Deljenje putem linka** - dugme „Podeli" pravi link (`/deli`) sa enkodiranom grupom i izborom predmeta, uz opciju da pošiljalac uključi i prenesene/drugosemestralne predmete; ko ga otvori dobija taj raspored posle potvrde, bez onboardinga
- **Automatsko ažuriranje** - GitHub Actions svaki dan proverava ispite, kolokvijume i kalendar aktivnosti, a u mesecima kad se objavljuje raspored nastave proverava ga na svakih 30 minuta; posle automatske provere podataka izmene se objavljuju same

## Struktura projekta

```
app/
  page.tsx            # Onboarding (godina, program, grupa) + nalepi deljeni link
  izborni/page.tsx     # Izbor izbornih/prenesenih/drugosemestralnih predmeta (pri onboardingu i kasnije, iz "Moji predmeti")
  deli/page.tsx        # Primena deljenog rasporeda sa /deli?s=... linka
  manifest.ts          # PWA manifest (instalacija na home screen)
  (tabs)/
    layout.tsx         # Layout za tabove - donji navbar + first-run popup-ovi
    raspored/page.tsx  # Nedeljni raspored (lista/sedmica), export, deljenje, onboarding tur
    rokovi/page.tsx    # Rokovi (ispiti i kolokvijumi sa filterom, kalendar/lista), sopstveni događaji, notifikacije
    preneseni/page.tsx # Izmena - grupa i predmeti, izmene na Rasporedu i Rokovima, notifikacije i tema

functions/api/         # Serverski deo (Cloudflare Pages Functions)
  push.ts              # Upis/brisanje push pretplata, uz godinu i grupu (Upstash Redis)
  feedback.ts          # Feedback na mejl (Resend)
  stat.ts              # Brojanje posetilaca i ekrana po danu, bez ličnih podataka (Redis)
  preneseni.ts         # AI obrazloženje predloga termina (Groq)

components/
  OfflineNotice.tsx       # Kartica kad podaci nisu keširani, a nema veze
  BottomNav.tsx           # Mobilni donji navbar za glavne tabove
  NotificationBell.tsx    # Red „Notifikacije“ u Izmeni (uključi/isključi) + iOS uputstvo
  NotificationIntro.tsx   # Ponuda za notifikacije kao zaseban prozor, za one koji su tur već prošli
  usePonudaSlajd.tsx      # Slajd sa ponudom za notifikacije (tur i NotificationIntro)
  AppTour.tsx             # Generički multi-slajd popup (koristi ga onboarding tur)
  FirstRunOverlays.tsx    # Na svakom tabu osvežava podatke push pretplate
  Tutorial.tsx            # Story-carousel walkthrough - izgrađen, privremeno isključen
  InstallPrompt.tsx       # Uputstvo za instalaciju PWA na home screen
  WaitingForSchedule.tsx  # Početna dok novi raspored nije objavljen (notifikacije, instalacija)
  FonMeni.tsx             # Dugme „FON“ u zaglavlju: raspored nastave, ispita i kolokvijuma, eStudent
  FeedbackButton.tsx      # Plutajuće dugme - šalje poruku na mejl preko Resend-a
  BlurText.tsx            # Animacija teksta pri učitavanju (naslov na onboardingu)
  IntroAnimacija.tsx      # Animacija logoa (SVG): splash na telefonu, logo pored naslova na računaru

lib/
  storage.ts       # Jedan izvor istine za sve localStorage/sessionStorage ključeve
  schedule.ts      # Učitavanje i filtriranje rasporeda po grupi/godini/semestru
  share.ts         # Encode/decode za deljenje rasporeda putem linka
  semester.ts      # Detekcija promene semestra i resetovanje izbora predmeta
  subjects.ts      # Mapiranje programa u smer (IST/MiO) i podrazumevani izbor predmeta
  rokDefault.ts    # Bira default tab (Raspored/Rokovi) po stvarnim datumima rokova
  season.ts        # Da li se čeka raspored: kraj poslednjeg roka vs. objavljeni semestar
  waiting.ts       # Odluka pri ulasku u aplikaciju (tab + period čekanja), zajednička za strane
  plan.ts          # Obavezan/izborni po planu modula, nepotpuni izborni blokovi
  kalendar.ts      # Vrste dana iz FON kalendara aktivnosti i njihove boje
  rokovi.ts        # Rokovi po predmetima, za kalendar i listu (jedan predmet po ćeliji)
  logoAnimacija.ts # Matematika animacije logoa: izgled svakog dela u trenutku t (bez DOM-a, sa testovima)
  canvasFont.ts    # Jost za PNG izvoz (canvas ne nasleđuje CSS)
  statistika.ts    # Brojanje posetilaca bez ličnih podataka (novi, izabrali, vratili se, notifikacije)
  ekrani.ts, statistikaEkrana.ts  # Brojanje ekrana, vremena na ekranu i radnji
  ponudaNotifikacija.ts  # Kad se i kome same ponude notifikacije (sa testovima)
  theme.ts, date.ts, types.ts, push.ts, uredjaj.ts, shareOrDownload.ts

public/
  sw.js                  # Service worker - prima Web Push i prikazuje notifikaciju
  icon-192.png           # Ikonice za PWA manifest
  icon-512.png
  icon-maskable-512.png  # Android maskable ikonica
  logo.svg               # Znak (logo-mono.svg je jednobojna verzija)
  data/
    1god.json-4god.json               # Raspored po godinama, trenutno aktivan semestar
    1god-zimski.json / -letnji.json    # Arhiva po semestru (za rokove koji mešaju oba)
    subjects-meta.json                 # Status (obavezan/izborni), ESPB i katedra po predmetu
    plan.json                          # Plan studija po modulu: obavezni predmeti i izborni blokovi
    kalendar.json                      # FON kalendar aktivnosti: vrsta svakog dana školske godine
    rokovi.json                        # Ispitni rokovi i kolokvijumi (automatski ažurirano)

scripts/
  check_fon.py          # Scraper - proverava FON sajt za nove PDF-ove, poziva merge_rok.py
  merge_rok.py          # Orkestracija: pokreće parse_rok.py + fon_exam_parser.py, upisuje u rokovi.json
  fon_exam_parser.py    # Parser - PDF tabela termina → JSON (pdfplumber)
  parse_rok.py          # Parser - datumi prijave i reklamacije iz PDF zaglavlja (pymupdf)
  llm_provera.py        # Druga provera ispitnog PDF-a pre objave: Gemini čita isti PDF (termini, prijava, reklamacija)
  proveri_gemini.py     # Ista Gemini provera na svom računaru, jednom komandom (ništa ne objavljuje)
  fon_parser.py         # Parser rasporeda NASTAVE (PDF → god.json), širi grupe-prečice
  fon_docx.py           # Rezervno čitanje rasporeda i grupa iz Word (.docx) fajlova
  update_nastava.py     # Orkestrator - nađe fajlove na FON sajtu, parsira, upiše god.json
  validate_data.py      # Provera rasporeda pre objave (greške blokiraju, upozorenja idu u issue)
  scrape_plan.py        # Plan studija po modulima sa sajta → plan.json
  scrape_kalendar.py    # FON kalendar aktivnosti → kalendar.json
  statistika.mjs        # Pregled brojanja posetilaca
  known_nastava.json    # Linkovi i otisci fajlova iz kojih je napravljen objavljeni raspored
  send_push.mjs         # Slanje Web Push notifikacija (rokovi, izmene rokova, podsetnici, raspored nastave)
  poruke.mjs            # Tekst notifikacija o novim i izmenjenim rokovima (čista logika, sa testovima)
  ciljanje.mjs          # Kome ide notifikacija o izmeni rasporeda nastave i šta u njoj piše
  izmenjene-grupe.ts    # Grupe kojima se raspored promenio, za ciljane notifikacije
  known_pdfs.json       # Lista već viđenih PDF URL-ova
  known_versions.json   # Last-Modified/ETag svakog PDF-a, da se prepozna fajl koji FON zameni pod istom adresom

  tests/                # pytest testovi parsera + PDF fixtures (golden + strukturne provere)

.github/workflows/
  ci.yml                # CI - lint/typecheck/build (Node) + pytest (Python) na PR/push
  check-fon.yml         # Ispiti/kolokvijumi (na dva sata, 7-21h) i kalendar aktivnosti
  podsetnici.yml        # Podsetnici za prijavu (9, 11 i 13h), odvojeno od provere FON-a
  update-nastava.yml    # Raspored nastave: provera na 30 min u sezoni, provera podataka, objava
  notify-nastava.yml    # Notifikacija za nov semestar (svima) ili izmenu (samo izmenjenim grupama)
  osvezi-plan.yml       # Nedeljno osvežavanje plana modula i podataka o predmetima
```

## Lokalni razvoj

```bash
npm install
npm run dev
```

Aplikacija se otvara na [http://localhost:3000](http://localhost:3000). Serverske funkcije (notifikacije, feedback, AI obrazloženje) rade samo uz Cloudflare-ov lokalni server: `npm run build && npx wrangler pages dev out`.

## Testovi i CI

Na svaki push i Pull Request pokreće se `ci.yml` sa dva job-a:

- **build** - `npm run lint`, `tsc --noEmit`, `npm test` (Vitest) i `next build` (da se ne merge-uje kod koji ne prolazi lint/typecheck/test/build)
- **python-tests** - `pytest` nad parserima (raspored nastave iz PDF-a i Word-a, ispiti/kolokvijumi, kalendar aktivnosti) i provera podataka u `public/data` (`validate_data.py`)

Vitest pokriva čistu logiku u `lib/` (kolokacija predmeta po smeru, opsezi prezimena / srpska kolacija, detekcija izbornih). Testovi su kolocirani kao `lib/*.test.ts`:

```bash
npm test          # jednokratno
npm run test:watch
```

Python testovi (`scripts/tests/`) rade nad realnim FON PDF-ovima sačuvanim kao fixtures:

```bash
cd scripts
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest
```

Testovi kombinuju **golden** poređenje (izlaz parsera vs. sačuvani `*.expected.json`) i **strukturne** provere (ISO datumi, `HH:MM` vremena, P/U samo kod ispita itd.). Kad je promena u parseru namerna, regeneriši golden fajlove pa pregledaj diff:

```bash
cd scripts && python tests/update_golden.py
```

## Automatizacija rasporeda ispita

GitHub Actions workflow (`check-fon.yml`) se pokreće na dva sata, od 7 do 21h po Beogradu, zimi sat ranije (`7 5-19/2 * * *` UTC; minut 7, jer GitHub cron na pun sat ume da preskoči pokretanje), i:

1. Scrape-uje [raspored-kolokvijuma](https://oas.fon.bg.ac.rs/raspored-kolokvijuma/) i [raspored-ispita](https://oas.fon.bg.ac.rs/raspored-ispita/)
2. Za svaki nov PDF (koji nije u `known_pdfs.json`) ili fajl koji je FON zamenio pod istom adresom (`known_versions.json`) - skida ga i parsira
3. Pre objave proverava rezultat: rok ne sme da izgubi više od polovine termina, datumi moraju da padaju u mesec iz naziva roka ili mesec pre njega, a ispitni PDF još jednom čita Gemini (`llm_provera.py`) i poredi termine, datume prijave i datum reklamacije sa parserom. Ako nešto ne prolazi, rok se ne objavljuje, notifikacija ne ide, a otvara se issue sa razlogom
4. Rezultat merge-uje u `public/data/rokovi.json`, commit-uje i push-uje promene
5. Kad sajt počne da servira nove rokove, šalje push notifikacije (`send_push.mjs new`): za nov rok svima, a za rok koji je FON ponovo okačio samo ako su termini promenjeni, i to onima koji prate promenjen predmet („Izmenjen raspored ispita/kolokvijuma")
6. Osvežava kalendar aktivnosti (`scrape_kalendar.py` → `kalendar.json`); ako stranica ne izgleda kako se očekuje, zadržava stari kalendar i otvara issue

Podsetnici „Prijava počinje danas" i „Poslednji dan prijave" idu iz posebnog workflow-a (`podsetnici.yml`, u 9, 11 i 13h), jer čitaju rokove iz repoa, pa ne zavise od toga da li FON sajt radi. Svaki podsetnik ide najviše jednom dnevno (Redis), pa ponovni pokušaj i rezervni korak u `check-fon.yml` ne šalju duplikat.

> Koraci za slanje notifikacija se izvršavaju samo ako su podešeni secrets (vidi „Push notifikacije" ispod); u suprotnom se preskaču i scraping radi kao i ranije. Bez `GEMINI_API_KEY` Gemini provera se preskače, a rok ide samo preko parsera.

PDF se po potrebi može parsirati i ručno (`merge_rok.py` detektuje tip, izvlači termine i datume prijave, i upisuje u `rokovi.json`).

### Gemini provera na svom računaru

Ista provera kao pre objave, bez objave i bez notifikacija. Jednom instaliraj zavisnosti (najbolje u virtuelnom okruženju van repoa):

```bash
pip install -r scripts/requirements-dev.txt "google-genai>=3.9,<4"
```

Pa jedna komanda iz korena repoa (bez argumenata uzima poslednja dva ispitna PDF-a iz `known_pdfs.json`, a mogu se dati i putanje ili linkovi):

```bash
python scripts/proveri_gemini.py
```

Ključ se čita iz `GEMINI_API_KEY`, a ako nije podešen, skripta ga traži (ne vidi se dok se kuca i ne upisuje se nigde). Za svaki PDF ispiše `PROŠLO`, `STOP` sa razlikama (to bi check-fon zaustavio) ili `NIJE URAĐENO` sa razlogom.

## Raspored nastave

Raspored nastave (`1god.json`-`4god.json`) se objavljuje nekoliko puta godišnje, uz povremene dopune i ispravke. U septembru, oktobru, februaru i martu `update-nastava.yml` na svakih 30 minuta brzo proverava stranicu [raspored-nastave](https://oas.fon.bg.ac.rs/raspored-nastave/): da li je objavljen semestar noviji od trenutnog, ili su se promenili fajlovi objavljenog (pamte se linkovi i otisak sadržaja). Za proveru nove školske godine gleda se i naslov stranice, da prošlogodišnji fajlovi ne bi bili objavljeni kao novi.

Kad ima nečeg novog, fajlovi se parsiraju: PDF preko `fon_parser.py`, a kad FON objavi samo Word, preko `fon_docx.py`. Pre objave se osveže plan modula i podaci o predmetima, pa `validate_data.py` proveri rezultat. Ako je sve u redu, raspored se objavljuje sam, a notifikacija ide svima za nov semestar, a za izmenu (sale, termini, novi predmeti) samo grupama kojima se raspored promenio. Ako provera nađe grešku u čitanju, ništa se ne objavljuje, nego se otvara Pull Request sa izveštajem; čudnosti u samim FON podacima (npr. opsezi prezimena koji se preklapaju) objavljuju se, uz GitHub issue. Plan modula i podaci o predmetima osvežavaju se i jednom nedeljno (`osvezi-plan.yml`), da izmene plana usred semestra ne bi čekale sledeći raspored.

## Push notifikacije

Pretplate korisnika se čuvaju u [Upstash Redis](https://upstash.com), a slanje ide preko Web Push protokola sa VAPID ključevima (`web-push`). Aplikacija mora biti dodata na home screen da bi notifikacije radile na iOS-u (16.4+); na Androidu i desktopu rade direktno.

Potrebne promenljive okruženja:

| Promenljiva | Gde | Opis |
|---|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Cloudflare Pages + GitHub Secrets | Javni VAPID ključ (koristi ga i browser) |
| `VAPID_PRIVATE_KEY` | Cloudflare Pages + GitHub Secrets | Privatni VAPID ključ |
| `VAPID_SUBJECT` | GitHub Secrets | `mailto:` adresa kontakta |
| `UPSTASH_REDIS_REST_URL` | Cloudflare Pages + GitHub Secrets | Upstash REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Cloudflare Pages + GitHub Secrets | Upstash REST token |
| `GEMINI_API_KEY` | GitHub Secrets | Gemini ključ za drugu proveru ispitnih rokova pre objave (bez njega se provera preskače) |

VAPID ključevi se generišu sa `npx web-push generate-vapid-keys`.

## Feedback

Plutajuće dugme u aplikaciji šalje poruku na mejl preko [Resend](https://resend.com).

| Promenljiva | Gde | Opis |
|---|---|---|
| `RESEND_API_KEY` | Cloudflare Pages | API ključ sa resend.com |
| `FEEDBACK_EMAIL` | Cloudflare Pages | Mejl na koji stiže feedback |
| `RESEND_FROM_EMAIL` | Cloudflare Pages (opciono) | Pošiljalac, npr. `FON Raspored <feedback@tvojdomen.com>`. Bez ovoga koristi se Resend-ov sandbox pošiljalac (`onboarding@resend.dev`), koji radi bez verifikacije domena. |

## Statistika posetilaca

Cloudflare Web Analytics broji posete i preglede stranica, ali ne zna koliko je to ljudi, ko je izabrao predmete ni ko se vraća. Zato aplikacija broji i sama, bez naloga, kolačića i ličnih podataka (`lib/statistika.ts` → `functions/api/stat.ts`):

- **Novi:** telefon koji prvi put otvara aplikaciju
- **Izabrali predmete:** prvi završen izbor predmeta na tom telefonu, i koliko njih već prvog dana
- **Vratili se:** telefon koji je aplikaciju otvorio ranijeg dana, jednom dnevno; uz to i nedelja prvog ulaska, pa se vidi koliko se vraća iz svake nedelje
- **Notifikacije:** prvo uključivanje notifikacija na tom telefonu (ukupan broj pretplatnika je i dalje u `push:subs`)
- **Godina studija:** izabrana godina, jednom nedeljno po telefonu, da se vidi koliko telefona je na kojoj godini
- **Vrsta uređaja:** uz godinu, samo iPhone, Android ili računar, da li je aplikacija instalirana i da li su notifikacije uključene; i ovo se samo sabira, bez podatka o kom uređaju je reč

Telefon javlja samo vrstu događaja (i godinu studija), a šta je već javio pamti u `localStorage` (`fon_statistika`). Server sabira brojeve po danu u Redis hash-u `stat:<YYYY-MM-DD>` (čuva se 400 dana) i ne pamti ni IP, ni uređaj, ni bilo kakav ID. Telefon koji je aplikaciju koristio pre nego što je brojanje uvedeno broji se kao „vratio se", sa kohortom „pre".

### Ekrani i vreme

Uz to se broji koliko se koji ekran otvara i koliko se na njemu ostaje (`lib/ekrani.ts` → `lib/statistikaEkrana.ts`): Početna (samo kad se zaista vidi), Izbor predmeta, Raspored (sedmica i lista posebno), Rokovi (kalendar i lista posebno), Preneseni i tuđi podeljen raspored. Prelaz sa liste na kalendar se broji kao otvaranje kalendara. Broje se i radnje: izvoz slike i izvoz u kalendar (posebno za Raspored i Rokove), „Podeli raspored", otvoreno zvonce, prikazana i prihvaćena ponuda za notifikacije i otvoren prozor za utisak.

Dok se aplikacija koristi, ništa se ne šalje; zbirovi se drže u memoriji i šalju jednim `navigator.sendBeacon` zahtevom kad aplikacija ode u pozadinu ili se zatvori. Ni tu nema ID-a: server dodaje `ekran:<x>` (otvaranja), `sekunde:<x>` (ukupno vreme), `telefona:<x>` (telefon koji je ekran tog dana otvorio prvi put; telefon to pamti u `fon_statistika_ekrani`) i `radnja:<x>`. Jedno neprekidno gledanje se računa najviše 30 minuta, a vreme dok je aplikacija u pozadini se ne računa. Ako slanje ne uspe, ti brojevi se gube.

Ograničenja: Safari na iPhone-u briše podatke sajta posle oko 7 dana bez posete (osim kad je aplikacija dodata na početni ekran), pa se takav telefon pri sledećem ulasku broji kao nov. Isti student na telefonu i računaru su dva telefona. Brojanje radi samo u produkciji.

## AI predlog termina

U Izmeni, kad student dodaje termin za preneseni predmet, može da zatraži predlog. Termine bira algoritam (`lib/predlog.ts`): najmanje preklapanja, pa najmanje dodatnog čekanja (jedna pauza je bolja od novog dana na fakultetu, dve nisu), pa omiljena vremena. Model samo napiše jednu rečenicu obrazloženja od izračunatih činjenica, a ako ne odgovori za 3 sekunde, ide rečenica po šablonu. Eval (`scripts/eval-predlog.ts`): model koji sam bira bio je u pravu u 3-4 od 12 scenarija, algoritam u 12 od 12.

| Promenljiva | Gde | Opis |
|---|---|---|
| `GROQ_API_KEY` | Cloudflare Pages | API ključ za [Groq](https://groq.com) (`openai/gpt-oss-120b`) |

## Verzije

### v1.0 - Raspored nastave
Onboarding, nedeljni raspored filtriran po grupi, dark/light mode, export u iCal.

### v2.0 - Ispiti i kolokvijumi
Nova stranica `/rokovi` sa listom i kalendarskim prikazom ispita i kolokvijuma, filtriranim po odabranim predmetima. PDF parser (`fon_exam_parser.py`) za konverziju FON rasporeda u JSON.

### v2.1 - Automatizacija
GitHub Actions workflow koji svake noći proverava FON sajt, detektuje nove PDF-ove, parsira ih i automatski ažurira `rokovi.json`.

### v2.2 - Skrivanje termina
Opcija sakrivanja pojedinačnih termina iz nedeljnog rasporeda - swipe na mobilnom ili klik. Izbor se čuva u localStorage po grupi.

### v2.3 - Prijava ispita i kolokvijuma
Parser za datume prijave i reklamacija iz PDF zaglavlja (`parse_rok.py`). Baner na stranici `/rokovi` koji automatski obaveštava kada se otvori period prijave; može se odbaciti za sesiju.

### v2.4 - Push notifikacije (PWA)
Aplikacija je sada PWA (manifest + service worker) i može se instalirati na home screen. Web Push notifikacije (VAPID, pretplate u Upstash Redis) za nove ispitne/kolokvijumske rokove i podsetnike na dan početka i kraja prijave (u 10h, sa linkom ka eStudentu). Radi na iOS-u (16.4+, instalirano), Androidu i desktopu. Slanje iz `send_push.mjs` u okviru dnevnog GitHub Actions workflow-a.

### v2.5 - Automatizacija rasporeda nastave
Parser rasporeda nastave (`fon_parser.py`) + orkestrator (`update_nastava.py`) i ručni workflow koji regeneriše `god.json` sa FON sajta, sa sigurnosnom proverom i PR-om za pregled. Rešava ranije „tihe rupe" (izborni i projektni predmeti koji su ispadali pri parsiranju).

### v2.6 - Glass dizajn
Redizajn aplikacije u “liquid glass” stilu: frosted paneli i dugmad, novi mobilni donji navbar, kompaktniji mobilni prikaz rasporeda, širi i čitljiviji desktop prikazi za raspored i rokove, usklađene akcije za export/sliku/kalendar i bolji tok za prenesene predmete (ručno dodavanje sakriveno dok nije potrebno).

### v2.7 - Rokovi kroz oba semestra i promena semestra
Septembarski i oktobarski rok mešaju predmete oba semestra. Aplikacija akumulira izbor predmeta po semestru i (u letnjem) nudi dodavanje zimskih predmeta koji se polažu u septembru, pa se prikazuju i ponavljanja iz prethodnog semestra. Pri promeni semestra resetuje izbor predmeta i podseća studenta da izabere ponovo (kredencijali ostaju), uz detekciju otpornu na re-objavu istog rasporeda. Popravljen i parser koji je ispuštao predmete sa nazivom prelomljenim u dva reda (npr. Osnove IKT).

### v2.8 - Sopstveni događaji u Rokovima
Dodavanje, izmena i brisanje ličnih ispita/kolokvijuma/dogovora direktno u kalendaru Rokova, odvojeno od onih sa FON sajta. Svaki ima sopstveni tip, datum, vreme, salu i napomenu; skriveni događaji automatski ističu kad im prođe datum.

### v2.9 - Deljenje uključuje prenesene i drugosemestralne predmete
Link za deljenje (`/deli`) sad opciono nosi i prenesene termine, predmete iz prethodnih godina i iz drugog semestra - pošiljalac bira da li da ih uključi pre slanja. Ranije je link nosio samo tekuće izborne predmete, pa je raspored primaoca mogao da ispadne prazan ako je pošiljalac sve svoje predmete preneo iz ranijih godina.

### v2.10 - Pametan default tab
Aplikacija se pri otvaranju sama postavlja na Raspored ili Rokove, u zavisnosti od toga da li je u toku ili se bliži stvaran ispitni period - po pravim datumima iz `rokovi.json`, ne po pretpostavljenom akademskom kalendaru. Susedni rokovi (npr. julski→septembarski→oktobarski) se tretiraju kao jedna ispitna sezona.

### v2.11 - Ravnopravna desktop navigacija i Moji predmeti
Na desktopu, Raspored i Rokovi sad imaju ravnopravan prekidač umesto asimetrične "nazad" hijerarhije. Izbor izbornih predmeta više nije samo jednokratni onboarding korak - dostupan je i kasnije, kao "Moji predmeti" u Izmena tabu.

### v2.13 - Offline rad
Service worker sada kešira ljusku aplikacije, hashovane resurse i `public/data/*.json`, pa raspored i rokovi rade i bez interneta posle prve posete. Podaci idu network-first (keš samo kad veza padne) da izbor predmeta ne bi bio pogrešno resetovan zastarelim `god.json`-om. Uz to: kartica „Nema interneta" umesto beskonačnog učitavanja kad podaci nikad nisu keširani, i tema se postavlja pre prvog iscrtavanja pa nema belog bljeska pri učitavanju.

### v2.12 - Onboarding tur
Posle prvog izbora predmeta, kratak multi-slajd vodič (isti vizuelni stil kao popup za notifikacije, bez screenshotova) kroz Izmenu, skrivanje termina, info o predmetu, deljenje, izvoz, rokove i notifikacije. Ako korisnik ima prenesene predmete kojima treba ručno podesiti termin, dodatni slajd ga upućuje na Izmenu - bitan je pa se ne može slučajno preskočiti.

### v2.14 - Čekamo raspored i nova školska godina
Između kraja ispitnog roka i objave novog rasporeda početna kaže da raspored još nije objavljen i nudi notifikacije, umesto da prikazuje stari. Na početku nove školske godine stari korisnik se vraća na izbor godine uz zapamćeno prezime. ISiT studenti od 2. godine biraju modul, pa aplikacija pri prelasku na letnji semestar sama nađe novu grupu. Izbor predmeta čekira samo obavezne predmete po planu modula i napominje kad izborni još nisu objavljeni. Zimski 2026/27, koji je FON objavio samo u Word-u, čita se rezervnim parserom za `.docx`.

### v2.15 - Automatska objava rasporeda nastave
Raspored nastave se proverava na svakih 30 minuta u sezoni objave i objavljuje sam posle automatske provere podataka, uključujući nov semestar i dopune. Prepoznaje se i kad FON pregazi fajl na istoj adresi. Notifikacija ide i za dopunu sa novim predmetima, a aplikacija tada pita studenta za nove predmete umesto da ih sama prikaže.

### v2.16 - Kalendar aktivnosti u Rokovima
Kalendar u Rokovima je obojen po FON kalendaru aktivnosti (ispitni rokovi, kolokvijumske nedelje, neradni dani, dani bez nastave, onlajn nastava), uz legendu. Kalendar se osvežava svakog dana sa FON sajta.

### v2.17 - Nova navigacija, tema i Cloudflare Pages
Raspored i Rokovi su glavni tabovi, a Izmena odvojeno okruglo dugme, isto na telefonu i računaru. Rokovi su jedan prikaz sa filterom za vrstu, tema se bira u Izmeni, a grupa se menja iz Izmene. Notifikacija o izmeni rasporeda ide samo kad se promeni predmet koji student prati ili termin koji je dodao. Sajt je statički izvoz na Cloudflare Pages, a serverski deo u Pages Functions. Scraper čita i Word rasporede rokova i fajl koji FON zameni pod istom adresom, i proverava sajt na dva sata.

### v2.18 - Pomeranje termina
Kad FON pomeri termin, student sam upisuje novo vreme i salu, a dodati termini prate FON-ove izmene. Svi dodati, pomereni i skriveni termini su na jednom mestu, u Mojim terminima u Izmeni.

### v2.19 - Sigurnija objava rokova i izmene rokova
Pre objave roka scraper proverava da rok nije izgubio više od polovine termina i da datumi odgovaraju nazivu roka, a ispitni PDF još jednom čita Gemini i poredi termine, datume prijave i reklamacije sa parserom. Kad nešto ne prolazi, rok se ne objavljuje i notifikacija ne ide. Rok koji FON ponovo okači javlja se samo kad su termini promenjeni („Izmenjen raspored ispita", onima koji prate te predmete), a na vrhu Rokova prozor sa izmenama pokazuje šta se promenilo. Podsetnici za prijavu idu iz posebnog workflow-a, pa ne kasne kad FON sajt ne radi. Datum reklamacije se čita i iz ispitnih rokova, a u Mojim predmetima su obavezni i izborni u odvojenim odeljcima.

### v2.20 - Animacija logoa, inicijali u kalendaru i statistika
Nova animacija logoa kao SVG: FON-ovi krugovi se iscrtaju u FON logo, zadrže se, pa se sklope u kalendar. Na telefonu je splash pri prvoj poseti, na računaru logo pored naslova. Font aplikacije je Jost, i na PNG slikama. U podnožju piše da je aplikacija nezvanična i da se važni datumi proveravaju na sajtu fakulteta. U kalendaru Rokova ćelije pokazuju inicijale predmeta, svaki predmet jednom, a svi termini su u detaljima dana. Aplikacija broji posetioce, godinu studija, ekrane, vreme na ekranu i radnje bez naloga i ID-a.

---

## Tech stack

- [Next.js](https://nextjs.org) (App Router)
- [Tailwind CSS](https://tailwindcss.com)
- [pdfplumber](https://github.com/jsvine/pdfplumber) - parsiranje PDF rasporeda
- Gemini (`google-genai`) - druga provera ispitnih rokova pre objave
- [Beautiful Soup](https://www.crummy.com/software/BeautifulSoup/) - čitanje FON stranica (linkovi, plan modula, kalendar aktivnosti)
- [web-push](https://github.com/web-push-libs/web-push) + VAPID - Web Push notifikacije
- [Upstash Redis](https://upstash.com) - čuvanje push pretplata i dnevnih brojeva statistike
- [Jost](https://fonts.google.com/specimen/Jost) (`next/font`) - font aplikacije i PNG slika
- GitHub Actions - CI (lint/typecheck/test/build + pytest) i automatsko ažuriranje podataka
- [Vitest](https://vitest.dev) - unit testovi za `lib/` logiku
- [pytest](https://pytest.org) - testovi parsera (golden + strukturne provere)
