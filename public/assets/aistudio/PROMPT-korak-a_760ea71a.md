# PROMPT ZA CLAUDE CODE — Tvoj Izlog, Korak (a)

Zalijepi cijeli tekst ispod u Claude Code, u korijenu projekta.

---

## 0. ULOGA I KONTEKST

Ti si senior full-stack inženjer. Radiš na **Tvoj Izlog** (slogan: **„Tvoj biznis zaslužuje izlog.“**), SaaS aplikaciji za online zakazivanje, kartone klijenata/ljubimaca, lager i analitiku za uslužne djelatnosti: frizer i barber, kozmetika i spa, grumer, veterinar.

- **Produkcioni domen:** `https://tvojizlog.app` (bez `www`). `www.tvojizlog.app` preusmjerava na njega. Stara adresa `tvojizlog.vercel.app` mora završiti kao 301 na novi domen.
- **Stack (potvrdi čitanjem repozitorijuma, ne pretpostavljaj):** Next.js, Supabase (Postgres + RLS + RPC), Vercel.
- **Vlasnik proizvoda:** solo osnivač, nema klijenata u produkciji osim demo salona i jednog veterinara koji čeka. Zato je prioritet **sigurnost podataka i ispravnost**, a ne brzina na račun kvaliteta.
- **Jezik korisničkog interfejsa:** bosanski/ijekavica. Sve tekstove drži u jednom centralnom fajlu (npr. `lib/copy.ts`), da se kasnije lako doda ekavica za Srbiju.

## 1. RADNA PRAVILA (obavezna)

1. **Prvo čitaj, pa piši.** Ne mijenjaj ništa dok ne završiš Fazu 0 (audit) i ne dobiješ moju potvrdu.
2. Radi na novoj grani `korak-a`. Mali commitovi sa jasnim porukama. Ništa direktno na `main`.
3. **Nikad destruktivne migracije.** Samo aditivne (nove tabele i kolone, novi indeksi). Svaka migracija mora imati rollback SQL u zasebnom fajlu. Ne briši i ne preimenuj postojeće kolone.
4. **Ne diraj postojeće podatke bez izvještaja.** Ako migracija može dirati redove (npr. slugovi), prvo napiši `SELECT` koji pokazuje šta bi se promijenilo i zaustavi se.
5. **Ne izmišljaj pravne činjenice.** Zakonske rokove čuvanja ne upisuj kao “istinu”. Ostavi ih kao konfiguraciju sa vrijednošću `NULL` i jasnim `TODO` dok ih ja ne potvrdim.
6. **Ne izmišljaj podatke u produkciji:** nikakvih lažnih recenzija, brojača, ocjena ni “autentičnih” korisnika.
7. Svaka funkcija koju predstavljaš na sajtu mora zaista postojati i raditi u stvarnom nalogu.
8. Ako nešto nije jasno ili bi bila potrebna pretpostavka koja utiče na podatke ili sigurnost, **pitaj prije nego što nastaviš**.
9. Na kraju svake faze zaustavi se i pošalji kratak izvještaj (šta je urađeno, šta je testirano, šta je ostalo). Ne prelazi na sljedeću fazu bez mog “nastavi”.

## 2. FAZA 0 — AUDIT (samo čitanje, bez izmjena)

Napiši izvještaj `AUDIT.md` sa odgovorima na sljedeće, na osnovu stvarnog koda i baze:

1. **Šta stvarno radi u produkciji, a šta je samo UI ili obećanje:** lager, analitika, lojalnost, recenzije, Crna lista, automatski email podsjetnici, QR kod, kupac/gost zakazivanje, zaposleni i smjene. Za svaku stavku: `radi` / `djelimično` / `ne postoji`, sa putanjom fajla.
2. **Mapa ruta** (`app/` ili `pages/`): sve postojeće putanje prvog nivoa. Ovo je osnov za listu rezervisanih riječi.
3. **Šema baze:** sve tabele, kolone, indeksi, trenutni RLS za svaku tabelu (ko može čitati i pisati). Označi tabele bez RLS-a.
4. **Postojeći slugovi:** SQL `SELECT` svih trenutnih slugova, plus lista onih koji bi kršili novu listu rezervisanih riječi ili novi format sluga (vidi A2.1).
5. **Hardkodirani URL-ovi:** svako pojavljivanje `vercel.app`, `www.tvojizlog.app` i `/salon/` u kodu, emailovima, QR generatoru, sitemapu i metapodacima.
6. **Gdje se u kodu pojavljuju:** stari slogan “Izlog u tvoj biznis”, “Salon Pro” kao ime sajta, doživotna licenca (1.200€ / 500€), kod `Osnivac10`, sekcija recenzija sa izmišljenim korisnicima.
7. **Tajne i okruženje:** koje env varijable postoje i da li ijedna tajna završava u klijentskom kodu (`NEXT_PUBLIC_*`).
8. **Postojeći testovi i CI:** šta postoji, kako se pokreće.
9. **Rizici koje vidiš** i koje ja nisam naveo.

Završi Fazu 0 listom pitanja za mene (ako ih ima) i čekaj.

## 3. FAZA A — IMPLEMENTACIJA

Redoslijed je obavezan: A1 → A2 → A3 → A4 → A5 → A6 → A7 → A8. Poslije svakog koraka kratak izvještaj.

### A1. Domen, kanonski URL i okruženje

- Uvedi jednu varijablu `NEXT_PUBLIC_SITE_URL=https://tvojizlog.app` i koristi je **svuda**: `metadataBase`, canonical, Open Graph, sitemap, robots, QR kodovi, linkovi u emailovima, linkovi za kopiranje u dashboardu. Ukloni sve hardkodirane adrese pronađene u auditu.
- Pomoćna funkcija `publicUrl(slug)` vraća `${SITE_URL}/${slug}`. Nigdje drugo se ne sastavlja javni link.
- U `next.config` / middleware: `www` → bez `www` (301). Preusmjerenje sa `vercel.app` domena na produkcioni radi se u Vercel postavkama domena; napiši mi tačne korake, ne pretpostavljaj da je urađeno.
- Napiši `KORACI-ZA-VLASNIKA.md` (vidi odjeljak 6).

### A2. Slugovi, rezervisane riječi i kratki linkovi

**A2.1 Format sluga**
- Samo `a-z`, `0-9` i `-`. Dužina 3–40. Ne smije počinjati ni završavati crticom, bez dvije uzastopne crtice.
- Transliteracija prije validacije: č,ć → c, š → s, ž → z, đ → dj (ili d, odluči i dokumentuj), pa mala slova. Ulaz “Salon Nevena” daje `salon-nevena`.
- Jedinstvenost je neosjetljiva na velika/mala slova (unique index na `lower(slug)`).

**A2.2 Centralna lista rezervisanih riječi** (jedan izvor istine, koristi ga i klijent i server i baza):
`demo, login, logout, dashboard, api, kupac, admin, auth, terms, privacy, zaboravljena-lozinka, blog, cijene, registracija, kontakt, salon, frizer, veterinar, grumer, kozmetika, sitemap.xml, sitemap, robots.txt, robots, favicon.ico, manifest.json, _next, static, assets, images, public, o-nama, pomoc, faq, uslovi, privatnost, app, www, mail, status`
- Dodaj sve prvonivoske rute pronađene u auditu.
- Provjera se vrši: u formi za registraciju, pri izmjeni sluga, i **u bazi** (CHECK constraint ili trigger), jer je klijentska provjera nedovoljna.
- Pri sukobu: ponudi najviše 3 alternative (`naziv-grad`, `naziv-2`), ne mijenjaj slug tiho.

**A2.3 Historija sluga i preusmjerenja**
- Nova tabela `slug_history (id, business_id, old_slug, created_at)`, unique na `lower(old_slug)`.
- Kad biznis promijeni slug, stari ide u `slug_history`. Javna ruta provjerava: aktuelni slug → prikaži; stari slug → **301** na novi; nepoznat → 404.
- `/salon/<slug>` → 301 na `/<slug>` (zadrži podršku zauvijek, QR kodovi su odštampani).
- Novi slug ne smije biti zauzet ni u `slug_history` drugog biznisa.

**A2.4 Konflikti postojećih slugova**
- Ako audit nađe postojeći slug koji krši pravila, **ne mijenjaj ga**. Napravi izvještaj i prijedlog, čekaj moju odluku.

**A2.5 Javna ruta `/<slug>`**
- Dinamička ruta ne smije “progutati” statičke rute. Provjeri redoslijed rutiranja i dokaži testom da `/blog`, `/demo`, `/login`, `/frizer/kozarska-dubica` ne završavaju kao salon.

### A3. Kartoni: ljubimci i klijenti, posjete

Pregledaj postojeće tabele klijenata i termina i **proširi ih aditivno**, bez dupliranja.

**A3.1 Model (prilagodi imenima iz auditu)**
- `pets` (ili `client_records`): `id, business_id, client_id, name, species ('pas','macka','ostalo'), breed, weight_kg numeric(5,2), allergies_behavior text, consent_id, retention_until date NULL, created_at, updated_at, deleted_at NULL`
- `visit_records`: `id, business_id, appointment_id, pet_id (nullable), client_id, performed_by, summary text, findings text, recommendation text, next_check_date date NULL, created_at, updated_at`
- `appointments`: dodaj nullable `pet_id` i `booking_note`.
- Za salone (frizer, kozmetika): isti mehanizam za **karton klijenta** (formule boja, tip kože/kose, osjetljivosti, bilješke tretmana), bez polja ljubimca. Prikaz i nazivi polja zavise od `business.category`.
- Polja se prikazuju prema djelatnosti, ali biznis koji kombinuje usluge ne gubi pristup ničemu.

**A3.2 RLS (obavezno, sa testovima)**
- Vlasnik/osoblje biznisa čita i piše **samo** zapise svog `business_id`. Ništa preko biznisa.
- Prijavljeni klijent čita samo **svoje** ljubimce i ne vidi `visit_records` stručne bilješke (osim ako odlučimo drugačije; to ne pretpostavljaj).
- Anonimni korisnik (gost): nikakav direktan pristup tabelama. Zakazivanje ide isključivo kroz RPC funkciju.
- **Zakazivanje kao RPC (`SECURITY DEFINER`)** sa strogom validacijom: dozvoljene vrste, raspon kilaže (0,1–200), maksimalne dužine teksta (npr. 500 za napomene), trim i uklanjanje kontrolnih karaktera, obavezna saglasnost kad se šalju zdravstveni podaci. `search_path` fiksiran, bez dinamičkog SQL-a.
- Zaštita od zloupotrebe javnog zakazivanja: rate limit po IP i po telefonu/emailu, honeypot polje, ograničenje broja aktivnih termina po gostu.

**A3.3 Korisnički interfejs**
- **Javno zakazivanje (Veterinar, Grumer):** sekcija “Podaci o ljubimcu” (ime, vrsta, rasa, kilaža, alergije/ponašanje). Prijavljeni klijent bira ranije upisanog ljubimca jednim klikom ili dodaje novog.
- **Dashboard “Kartoni i istorija”:** pretraga po imenu ljubimca/klijenta, telefonu; detalj kartona sa hronologijom; forma za evidenciju posjete (urađeno, nalaz, preporuka, datum sljedeće kontrole). Prazna stanja i greške na ijekavici.
- Alergije i ponašanje se u kalendaru termina vide kao jasno upozorenje.
- Podsjetnik za kontrolu (`next_check_date`): samo pripremi podatak i prikaz “dolazi na kontrolu”; automatsko slanje ne gradi dok ne potvrdim.

### A4. Saglasnost, izvoz, brisanje, rokovi čuvanja

**A4.1 Saglasnost**
- Tabela `consents (id, business_id, subject_type, subject_id/email, purpose, policy_version, text_snapshot_hash, granted_at, revoked_at NULL)`.
- Na formi zakazivanja koja prikuplja zdravstvene podatke (alergije, ponašanje ljubimca; kod salona alergije klijenta): obavezna, **nepopunjena** kvačica sa jasnim tekstom svrhe + link na Politiku privatnosti. Bez kvačice nema slanja tih polja.
- Verzioniraj Politiku privatnosti (`policy_version`) i sačuvaj verziju uz saglasnost.
- Napiši **nacrt** Politike privatnosti i Uslova korištenja na bosanskom, jasno označen kao `NACRT — mora pregledati pravnik`. Ne tvrdi da je pravno ispravan.

**A4.2 Uloge**
- Salon/veterinar je **kontrolor** podataka svojih klijenata, Tvoj Izlog je **obrađivač**. Dodaj u Uslove stavku o obradi podataka (nacrt ugovora o obradi), označeno za pravni pregled.

**A4.3 Izvoz**
- Klijent (iz profila) i vlasnik (po zahtjevu klijenta) preuzimaju JSON sa svim podacima o klijentu, ljubimcima, terminima, saglasnostima. Izvoz se bilježi u `audit_log`.

**A4.4 Brisanje i zadržavanje**
- Zahtjev za brisanje: `deleted_at`, anonimizacija kontakt podataka i uklanjanje marketing podataka.
- Ako zapis ima `retention_until` u budućnosti: medicinski dio ostaje **zaključan** (nije vidljiv klijentu, ne mijenja se, ne briše do isteka), klijent dobija jasnu poruku zašto. Po isteku roka, planirani job briše ili anonimizuje.
- **`retention_years` je konfiguracija po djelatnosti i jurisdikciji, vrijednost `NULL` dok je ja ne potvrdim.** Dok je `NULL`, ništa se ne briše automatski, i prikaži upozorenje u dashboardu veterinara.
- Tabela `audit_log (id, business_id, actor_id, action, entity, entity_id, created_at)`: čitanje i izmjena kartona, izvoz, brisanje. Bez sadržaja bilješki u logu.

**A4.5 Crna lista (provjeri i ograniči)**
- Vidljiva samo biznisu koji je upisao. **Nikakvo dijeljenje između salona.**
- Obavezan razlog (iz liste + opciono tekst) i datum. Klijent može zatražiti uvid i brisanje kroz isti tok kao A4.3 i A4.4.
- Ako postojeća implementacija dijeli podatke između biznisa, **zaustavi se i prijavi** u izvještaju.

### A5. Lokalni i tehnički SEO

**A5.1 Metapodaci**
- Jedinstven `<title>` po izlogu, npr. `Naziv — Veterinar u Banjoj Luci | Tvoj Izlog` (naziv + djelatnost + grad + brend), opis do 155 znakova sastavljen iz stvarnih podataka biznisa, canonical na `publicUrl(slug)`, Open Graph i Twitter slika sa produkcionog domena. Sufiks “| Salon Pro” ukloni svuda.
- Ako biznis nije popunio opis, generiši neutralan opis iz usluga i grada, ali označi stranicu kao “tanku” (vidi A5.4).

**A5.2 Strukturirani podaci (JSON-LD)**
- Tip po djelatnosti: `HairSalon` / `BarberShop`, `BeautySalon` / `DaySpa`, `VeterinaryCare`, `LocalBusiness` (grumer). Polja: `name, url, address, telephone, openingHoursSpecification, image, geo` (ako postoji), `makesOffer` ili `hasOfferCatalog` sa uslugama i cijenama.
- **Nikad `aggregateRating` bez stvarnih, vidljivih recenzija.** Nikakvih izmišljenih ocjena.
- `FAQPage` na čvorištima i landingu samo kad su pitanja stvarno vidljiva na stranici.

**A5.3 Čvorišta**
- Rute: `/<djelatnost>` (`frizer`, `kozmetika`, `grumer`, `veterinar`) i `/<djelatnost>/<grad>`.
- Tabela `cities (id, slug, display_name, country, region)` sa **padajućom listom** pri registraciji (bez slobodnog unosa, da se “Banja Luka” i “Banjaluka” ne razdvajaju). Početni skup: gradovi BiH i Srbije; napiši seed i traži od mene potvrdu liste.
- Na čvoristu: lista aktivnih biznisa (naziv, adresa, radno vrijeme, kratak opis, link na izlog), uvodni tekst, bez generisanog “keyword stuffing” sadržaja.
- **`noindex,follow` dok čvorište ima manje od 3 aktivna biznisa.** Pri 3 ili više, automatski indeksiranje. Čvorište bez biznisa vraća 404 ili preusmjerava na nadređeno.
- Biznis mora imati djelatnost i grad da bi se pojavio na čvorištu.

**A5.4 Sitemap i robots**
- `sitemap.xml` dinamički: početna, čvorišta koja su indeksirana, aktivni biznisi, statičke stranice. Podijeli ako pređe 50.000 URL-ova. `lastmod` iz stvarnih izmjena.
- `robots.txt`: dozvoli javne izloge i čvorišta; zabrani `/dashboard`, `/api`, `/kupac`, `/auth`, `/admin`, `/demo?*` parametre; navedi sitemap URL sa produkcionog domena.
- Dashboard, kupac, auth i demo stranice dobijaju `noindex`.

**A5.5 Performanse i dostupnost**
- Javne stranice se renderuju na serveru (SSR/ISR), tekst vidljiv bez JavaScripta. Slike sa `alt`, dimenzijama i `next/image`. Cilj: LCP ispod 2,5 s na mobilnom.

### A6. Čišćenje sadržaja na sajtu (u okviru koraka a)

Ovo je potrebno odmah jer ide uz SEO i pravnu usklađenost:
- Zamijeni stari slogan svuda novim: **„Tvoj biznis zaslužuje izlog.“** (title, meta, OG, hero, footer, emailovi).
- Ime sajta u naslovima i metapodacima je **Tvoj Izlog**, ne “Salon Pro”.
- **Ukloni doživotnu licencu (1.200€ / 500€) i `Osnivac10`** iz UI-ja i logike cijena. Ne briši podatke o postojećim pretplatama ako ih ima; prijavi ako ih ima.
- Ostaju planovi: **Mjesečna 29,99€** i **Godišnja 299€**.
- Ukloni sekciju recenzija sa izmišljenim korisnicima. Funkcija prikaza stvarnih recenzija unutar izloga salona (od stvarnih klijenata) ostaje.
- **Osnivačka ponuda:** pripremi konfigurabilnu ponudu (npr. popust za prva 3 mjeseca, sa datumom isteka i ograničenim brojem mjesta) iza feature flaga, **isključenu po defaultu**. Ne objavljuj dok ne potvrdim brojeve.

### A7. Sigurnost i privatnost (provjera, ne ukrasi)

- Sve tabele u `public` šemi imaju uključen RLS. Nijedna tabela sa ličnim podacima nije čitljiva anon ulogom.
- `service_role` ključ nikad u klijentskom kodu ni u `NEXT_PUBLIC_*`.
- Validacija ulaza i na serveru (zod ili ekvivalent). Escape izlaza; bez `dangerouslySetInnerHTML` na korisničkom sadržaju.
- Bez ličnih podataka i bilješki u logovima i u analitici.
- Sigurnosna zaglavlja (CSP, `X-Content-Type-Options`, `Referrer-Policy`, HSTS preko Vercela).
- Supabase Auth: Site URL i Redirect URLs na `https://tvojizlog.app`; napiši mi tačne vrijednosti u `KORACI-ZA-VLASNIKA.md` (ne mijenjaj ih sam ako nemaš pristup).

### A8. Testovi i prihvatni kriterijumi

Napiši automatske testove gdje je moguće, a ostalo kao ručni testni scenarij. **Korak (a) je gotov tek kad sve ovo prolazi:**

**Slugovi i rute**
1. `/blog`, `/demo`, `/login`, `/frizer`, `/frizer/kozarska-dubica` ne mogu biti zauzeti kao slug i ne renderuju se kao izlog.
2. Registracija sa slugom `Blog`, `BLOG`, `salon-pro-` , `ab`, `naziv  grad`, `čšž` daje ispravnu validaciju ili normalizaciju.
3. `/salon/<slug>` vraća 301 na `/<slug>`. Promjena sluga: stari vraća 301 na novi. Nepoznat slug vraća 404.
4. `www.tvojizlog.app` → 301 na `tvojizlog.app`.

**Baza i RLS (dva testna biznisa A i B)**
5. Vlasnik A ne može pročitati ni izmijeniti kartone, posjete, klijente ni crnu listu biznisa B.
6. Anon ne može direktno čitati nijednu tabelu sa ličnim podacima.
7. Klijent X vidi samo svoje ljubimce i ne vidi stručne bilješke posjeta.
8. RPC za zakazivanje odbija: nevaljanu vrstu, kilažu van raspona, predug tekst, slanje zdravstvenih polja bez saglasnosti, prekoračen rate limit.

**Pravo i podaci**
9. Zakazivanje sa ljubimcem: termin, karton i saglasnost su zapisani, a karton se pojavljuje u dashboardu.
10. Izvoz vraća kompletan JSON i upisuje se u audit log.
11. Brisanje bez roka čuvanja anonimizuje podatke. Brisanje sa budućim `retention_until` zaključava medicinski dio i obavještava klijenta. Dok je `retention_years` `NULL`, ništa se ne briše automatski.

**SEO**
12. Stranica izloga ima jedinstven title, opis, canonical na `tvojizlog.app`, valjan JSON-LD (provjeri Google Rich Results Test ili validator šeme), nema `aggregateRating`.
13. Čvorište sa 1–2 biznisa ima `noindex`; sa 3 ili više je indeksirano.
14. `sitemap.xml` i `robots.txt` rade i pokazuju na produkcioni domen. Dashboard, API, kupac i demo nisu indeksirani.
15. U kodu ne postoji nijedno pojavljivanje: `vercel.app`, `Izlog u tvoj biznis`, `Salon Pro` kao ime sajta, `Osnivac10`, `1.200`.

**Opšte**
16. Build i lint prolaze bez grešaka, nema novih upozorenja o tipovima.
17. Postojeći tokovi (registracija, prijava, zakazivanje bez ljubimca, dashboard, plaćanje/pretplata) rade kao prije.

## 4. ŠTA SE NE RADI U KORAKU (a)

- **Korak (b):** redizajn početne stranice (hero sa izborom djelatnosti, jedan demo ekran ili video).
- **Korak (c):** Split Demo.
- Automatsko slanje podsjetnika za kontrolu.
- Fotografije za djelatnosti.

Samo ih nemoj blokirati: ostavi arhitekturu koja ih podržava (npr. profil djelatnosti kao konfiguraciju, ne kao hardkodirane `if` grane).

## 5. ISPORUKA

Na kraju pošalji:
1. `AUDIT.md` (Faza 0) i izvještaj po koracima.
2. SQL migracije + rollback fajlovi + upute za pokretanje na **Supabase branchu** prije produkcije.
3. Spisak testova i rezultat svakog od 17 kriterijuma (prolazi / ne prolazi / ručno).
4. Listu otvorenih stavki koje moraju potvrditi ljudi (odjeljak 6).
5. Realnu procjenu preostalog posla. **Ne obećavaj vrijeme koje ne možeš potkrijepiti**; razdvoji vrijeme pisanja koda od vremena potrebnog za moju provjeru.

## 6. `KORACI-ZA-VLASNIKA.md` (napiši ovaj fajl)

Sadrži tačne korake, bez pretpostavke da su urađeni:
1. **Backup baze** i kreiranje Supabase brancha prije pokretanja migracija.
2. **Vercel:** dodati `tvojizlog.app`, odabrati kao primarni; `www` preusmjeriti; stari `vercel.app` preusmjeriti na novi domen; postaviti `NEXT_PUBLIC_SITE_URL`.
3. **DNS:** tačni zapisi koje Vercel traži.
4. **Supabase Auth:** Site URL i Redirect URLs.
5. **Email:** SPF, DKIM i DMARC za `tvojizlog.app` kod servisa za slanje.
6. **Pravo:** pregled Politike privatnosti, Uslova korištenja i ugovora o obradi podataka; potvrda **zakonskog roka čuvanja** veterinarskih kartona za RS/BiH i Srbiju, pa upis u konfiguraciju `retention_years`.
7. **Odluke koje čekaju vlasnika:** transliteracija đ, početna lista gradova, osnivačka ponuda, potrebe prvog veterinara (zakazivanje, podsjetnici, karton).
8. Ažuriranje linkova: Instagram, LinkedIn, Facebook, odštampani QR kodovi.

## 7. KRITERIJUM KVALITETA

Radi kao da sistem sutra prima podatke stvarnih klijenata. Ako postoji sukob između brzine i sigurnosti podataka, bira se sigurnost. Ako nešto ne možeš provjeriti, reci to izričito umjesto da tvrdiš da radi.
