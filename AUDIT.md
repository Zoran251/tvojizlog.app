# AUDIT — Tvoj Izlog (Faza 0)

> **Datum audita:** 2026-12-13  
> **Režim:** Samo čitanje (`read-only`). Nijedan fajl aplikativnog koda niti SQL migracija nije mijenjan tokom Faze 0.  
> **Potvrđen stack:** Next.js `16.5.1` (App Router, `output: "standalone"`), React `19.2.4`, TypeScript, Supabase (`@supabase/supabase-js` `2.103.0`, PostgreSQL + RLS + RPC + Auth), `zod`, `qrcode`, `sharp`, `web-push`, `firebase-admin` (legacy FCM), Resend (email API), Vercel (`vercel.json` cron).

---

## 1. Šta stvarno radi u produkciji, a šta je samo UI ili obećanje

| Funkcionalnost | Status | Stvarno stanje i putanje fajlova |
| --- | --- | --- |
| **Lager + automatsko skidanje** | **radi** | Vlasnik upravlja artiklima (`lager`), unosi prijem i povezuje utrošak po usluzi (`usluga_lager_potrosnja`). Pri promjeni statusa termina u `potvrđen`, DB trigger `consume_lager_on_termin_confirmed()` automatski umanjuje `lager.kolicina`. Putanje: `app/dashboard/components/lager-tab.tsx`, `app/dashboard/page.tsx`, `db/migrations/2026-03-01_core_salon_tables.sql`, `db/migrations/2026-05-07_service_lager_consumption.sql`. |
| **Analitika i rashodi** | **radi** | Prikaz prometa, broja termina, prometa po zaposlenom, vjernih klijenata, rashoda (`rashodi` CRUD) i P&L obračuna iz stvarnih podataka u Supabaseu. Putanje: `app/dashboard/components/analitika-tab.tsx`, `app/dashboard/page.tsx`, `db/migrations/2026-05-11_salon_rashodi_analytics.sql`. |
| **Lojalnost** | **radi** | Konfiguracija nagrade po salonu (`lojalnost`), praćenje posjeta kupca (`loyalty_accounts`) i automatsko uvećanje broja posjeta + notifikacija kad je nagrada spremna preko trigera `bump_loyalty_on_termin_confirmed()`. Putanje: `app/dashboard/components/lojalnost-tab.tsx`, `app/salon/[slug]/components/client-profile-view.tsx`, `db/migrations/2026-04-14_client_portal.sql`, `db/migrations/2026-05-13_salon_hours_staff_booking.sql`. |
| **Recenzije** | **djelimično** | **Stvarne recenzije na izlogu salona rade** (`recenzije`, API `/api/recenzije`, `/api/recenzije/[id]`, odgovor vlasnika u dashboardu, `app/dashboard/components/recenzije-tab.tsx`, `app/salon/[slug]/salon-landing-client.tsx`). **Ali na početnoj stranici (`app/landing/salon-pro-landing.tsx:838-851`) nalaze se izmišljene recenzije** (*Marija P., Marko J., Jelena N., Ana K.*). |
| **Crna lista** | **djelimično (KRITIČNI PROBLEM IZOLACIJE)** | UI za dodavanje/uklanjanje i 3-nivoa blokada (7 dana / 1 mjesec / trajno) + žalbe adminu (`crna_lista_zalbe`) rade. **MEĐUTIM, blokada se dijeli globalno između svih salona:** RLS za čitanje u `kupci_crna_lista` jeste ograničen na `salon_id = auth.uid()`, ali runtime provjere (`lib/blacklist.ts`, `app/api/termini/route.ts`, `app/api/clients/me/route.ts`, `app/api/auth/password/route.ts`, `app/api/auth/oauth-session/route.ts`, DB funkcije `je_telefon_blokiran`, `je_auth_blokiran`, `get_customer_blacklist_status`, `_evidentiraj_crna_lista_prekrsaj`) ne filtriraju po `salon_id`, pa blokada u salonu A blokira kupca u salonu B i eskalira nivo prekršaja globalno! Takođe, `kupci_crna_lista.auth_user_id` ima `UNIQUE` ograničenje, što onemogućava odvojene redove za istog kupca po salonima. |
| **Automatski email podsjetnici** | **djelimično (ne postoje za podsjetnike pred termin)** | **Ne postoje zakazani email podsjetnici pred termin.** Cron `/api/cron/termin-reminder` (`vercel.json` na svakih 15 min) šalje **isključivo** in-app `notifications` + Web Push / FCM notifikacije (24h i 1h prije termina). Email (`RESEND_API_KEY`) se šalje samo transakciono pri novom zakazivanju (`app/api/termini/route.ts`), ručnom unosu (`app/api/salon/termini/route.ts`), potvrdi (`/api/salon/notify-customer-termin-potvrden`) i otkazivanju (`lib/notifications/notify.ts`), iako landing stranica i tekstovi obećavaju „automatske podsjetnike“. |
| **QR kod** | **radi** | Dinamičko generisanje QR koda (`qrcode`) u PNG i SVG formatu za preuzimanje u dashboardu (`app/dashboard/page.tsx:857-920`, `app/dashboard/components/stranica-tab.tsx`). Trenutno kodira `/salon/<slug>` na osnovu `getPublicSiteBase()` (sa fallbackom na `https://www.tvojizlog.app`). |
| **Kupac / gost zakazivanje** | **radi** | I gost (preko `create_guest_booking` RPC ili server service_role) i prijavljeni kupac (`create_authenticated_booking`) mogu zakazati termin putem `POST /api/termini` i `app/salon/[slug]/salon-landing-client.tsx`. Postoji provjera radnog vremena, preklapanja (`pg_advisory_xact_lock`), smjena/pauza i distribuirani rate limit po IP-u. **Nedostaje:** honeypot polje, per-phone/email rate limit, ograničenje broja aktivnih termina po gostu i polja za ljubimca/saglasnost. |
| **Zaposleni i smjene** | **radi** | CRUD zaposlenih sa slikom, aktivacijom/sakrivanjem, radnom smjenom (`smjena_od`/`smjena_do`) i pauzom (`pauza_od`/`pauza_do`), validacijom u `/api/termini/available`, `/api/termini`, `/api/salon/termini` i DB triggeru `trg_termini_poslovna_pravila()`. Putanje: `app/dashboard/page.tsx`, `lib/zaposleni-schedule.ts`, `db/migrations/2026-05-13_salon_hours_staff_booking.sql`, `db/migrations/2026-08-27_zaposleni_smjena_pauza.sql`. |
| **Plaćanje i pretplate** | **ne postoji (samo tabela + prikaz)** | Postoje tabele `subscription_plans`, `salon_subscriptions`, `promo_codes` (`db/migrations/2026-07-10_pricing_tables.sql`) i read-only admin prikaz `/api/admin/pretplate` (`app/admin/page.tsx`), ali **ne postoji** integracija sa platnim procesorom (Stripe/checkout) ni aktivna naplata u UI-ju (što i sam `2026-08-24_seed_legal_pages.sql` navodi kao „u pripremi“). |

---

## 2. Mapa ruta (`app/`)

### Javne i korisničke stranice (prvonivoske putanje i pod-rute)
- `/` (`app/page.tsx`) — početna landing stranica
- `/[slug]` (`app/[slug]/page.tsx`) — trenutno samo preusmjerava na `/salon/[slug]` preko `redirect()` (Next.js privremeni redirect, ne 301)
- `/salon/[slug]` (`app/salon/[slug]/page.tsx`) — trenutna javna stranica izloga i zakazivanja
- `/demo` (`app/demo/page.tsx`) — demo dashboard (bez prijave)
- `/login` (`app/login/page.tsx`) — prijava vlasnika salona
- `/registracija` (`app/registracija/page.tsx`) — registracija vlasnika salona
- `/zaboravljena-lozinka` (`app/zaboravljena-lozinka/page.tsx`) — reset lozinke
- `/dashboard` (`app/dashboard/page.tsx`) — kontrolna tabla vlasnika
- `/kupac/prijava` (`app/kupac/prijava/page.tsx`) — prijava kupca
- `/kupac/registracija` (`app/kupac/registracija/page.tsx`) — registracija kupca
- `/auth/callback` (`app/auth/callback/page.tsx`) — OAuth/Supabase auth callback
- `/admin` (`app/admin/page.tsx`) — platform admin panel
- `/terms` (`app/terms/page.tsx`) — Uslovi korištenja
- `/privacy` (`app/privacy/page.tsx`) — Pravila privatnosti

### Specijalne App Router datoteke i ostalo
- `/opengraph-image` (`app/opengraph-image.tsx`), `/twitter-image` (`app/twitter-image.tsx`), `/icon` (`app/icon.tsx`), `/apple-icon` (`app/apple-icon.tsx`), `/favicon.ico` (`app/favicon.ico`)
- **Neaktivni zaostali fajl:** `app/frizerski salon.tsx` (nekorišćena stara komponenta sa razmakom u imenu)
- **Nedostaju:** `app/sitemap.ts` (`/sitemap.xml`) i `app/robots.ts` (`/robots.txt`)

### API rute (`app/api/`)
- `/api/admin/{data,me,pretplate,saloni,zalbe}`
- `/api/appointments/[id]/no-show`
- `/api/auth/{mfa,oauth-session,password,session,signout}`
- `/api/clients/{blacklist-appeal,link,me,appointments/[id]}`
- `/api/contact`
- `/api/cron/termin-reminder`
- `/api/legal/[slug]`
- `/api/notifications/{register-device,unregister-device}`
- `/api/recenzije`, `/api/recenzije/[id]`
- `/api/salon/{notify-customer-termin-potvrden,register-initial,resolve,termini}`
- `/api/salon-slike`, `/api/salon-slike/[id]`
- `/api/supabase-config`
- `/api/termini`, `/api/termini/available`
- `/api/vapid-public-key`

**Osnova za listu rezervisanih riječi prvog nivoa:**  
Sve postojeće prvonivoske putanje (`demo`, `login`, `registracija`, `zaboravljena-lozinka`, `dashboard`, `kupac`, `auth`, `admin`, `terms`, `privacy`, `salon`, `api`) već se nalaze ili moraju biti uključene u centralnu listu zajedno sa SEO rutama (`blog`, `cijene`, `kontakt`, `frizer`, `veterinar`, `grumer`, `kozmetika`, `sitemap.xml`, `robots.txt`, `opengraph-image`, `twitter-image`, `icon`, `apple-icon`, `favicon.ico`, `manifest.json`, `_next`, itd.).

---

## 3. Šema baze, indeksi i RLS pregled

*(Sastavljeno iz svih 50 SQL migracija u `db/migrations/`. Napomena: stvarno stanje udaljene baze može odstupati ako neka migracija nije primijenjena.)*

| Tabela (`public.*`) | Ključne kolone | Indeksi / Unique | RLS uključen? | Ko može čitati / pisati |
| --- | --- | --- | --- | --- |
| `saloni` | `id (pk)`, `naziv`, `slug`, `email`, `telefon`, `grad`, `tip`, `aktivan`, `opis`, `adresa`, `radno_od`, `radno_do`, `radni_dani_od/do`, `subota_od/do`, `nedelja_od/do`, `nedelja_zatvoreno`, `logo_url`, `boja_primarna/sekundarna/akcent/font`, `landing_page`, `referal_kod`, `preporucio_salon_id`, `referal_kod_prijava`, `prihvatio_uslove`, `uslovi_prihvacen_at`, `auto_confirm`, `created_at` | `slug` unique, `saloni_referal_kod_unique`, `saloni_preporucio_salon_id_idx`, `saloni_prihvatio_uslove_idx` | **Da** (`2026-03-01`, pooštreno `2026-08-29`) | `SELECT`: samo vlasnik (`id = auth.uid()` ili JWT email match ili `preporucio_salon_id = auth.uid()`). `INSERT`/`UPDATE`: `id = auth.uid()`. Javnost čita kroz view `saloni_public` (`aktivan = true`, bez emaila/referala) i RPC `get_public_salon_by_slug`. |
| `usluge` | `id`, `salon_id`, `naziv`, `cijena`, `valuta`, `trajanje`, `opis`, `kategorija`, `aktivan`, `slika_url`, `created_at` | `usluge_salon_id_idx` | **Da** | `SELECT`: javno ako je salon aktivan (`is_salon_active`). `ALL`: vlasnik (`salon_id = auth.uid()`). |
| `lager` | `id`, `salon_id`, `naziv`, `kategorija`, `kolicina`, `minimum`, `jedinica`, `created_at` | `lager_salon_id_idx` | **Da** | `ALL`: samo vlasnik (`salon_id = auth.uid()`). |
| `usluga_lager_potrosnja` | `id`, `salon_id`, `usluga_id`, `lager_id`, `kolicina`, `created_at` | `unique(usluga_id, lager_id)`, indeksi na `salon_id`, `usluga_id`, `lager_id` | **Da** | `ALL`: samo vlasnik (`salon_id = auth.uid()`). |
| `zaposleni` | `id`, `salon_id`, `ime`, `uloga`, `foto_url`, `smjena_od`, `smjena_do`, `pauza_od`, `pauza_do`, `aktivan`, `created_at` | `zaposleni_salon_id_idx`, `zaposleni_public_idx` | **Da** | `SELECT`: javno ako je `aktivan` i aktivan salon. `ALL`: vlasnik (`salon_id = auth.uid()`). |
| `termini` | `id`, `salon_id`, `client_id`, `usluga_id`, `zaposleni_id`, `ime_klijenta`, `telefon_klijenta`, `datum_vrijeme`, `napomena`, `status`, `podsjetnik_poslan`, `podsjetnik_24h_poslan`, `podsjetnik_1h_poslan`, `created_at` | `termini_salon_id_idx`, `termini_datum_idx`, `termini_client_id_idx`, `termini_zaposleni_id_idx`, parcijalni indeksi podsjetnika | **Da** | `ALL`: vlasnik (`salon_id = auth.uid()`). Kupac (`authenticated`) čita svoje preko `salon_clients`. Anon insert uklonjen / ide preko RPC `create_guest_booking` (provjeriti da li je `anon_can_insert_termini` aktivan u produkciji!). |
| `salon_clients` | `id`, `salon_id`, `auth_user_id`, `ime`, `telefon`, `telefon_norm`, `email`, `created_at`, `updated_at` | `salon_clients_guest_phone_uq`, `salon_clients_salon_auth_uq`, `telefon_norm` indeksi | **Da** | `ALL`: vlasnik (`salon_id = auth.uid()`). Kupac (`auth_user_id = auth.uid()`): `SELECT`/`UPDATE` svoje redove. |
| `kupac_nalozi` | `id`, `auth_user_id (unique)`, `email`, `ime`, `telefon`, `created_at`, `updated_at` | `kupac_nalozi_email_idx` | **Da** | `SELECT`/`INSERT`/`UPDATE`: samo sopstveni nalog (`auth_user_id = auth.uid()`). |
| `lojalnost` | `id`, `salon_id (unique)`, `aktivan`, `tip`, `svaki_koji`, `vrijednost`, `created_at` | `lojalnost_salon_id_idx` | **Da** | `SELECT`: javno za aktivan salon. `ALL`: vlasnik. |
| `loyalty_accounts` | `id`, `salon_id`, `client_id`, `visits_count`, `progress_percent`, `reward_ready`, `updated_at` | `unique(salon_id, client_id)` | **Da** | `SELECT`: vlasnik ili povezani kupac (`salon_clients.auth_user_id = auth.uid()`). `ALL`: vlasnik. |
| `notifications` | `id`, `salon_id`, `client_id`, `tip`, `title`, `body`, `appointment_id`, `read_at`, `created_at` | `notifications_client_created_idx`, `notifications_unread_idx`, `notifications_appointment_tip_idx` | **Da** | `SELECT`: vlasnik ili kupac. `UPDATE` (`read_at`): kupac. |
| `salon_notifications` | `id`, `salon_id`, `tip`, `title`, `body`, `appointment_id`, `read_at`, `created_at` | `salon_notifications_salon_created_idx`, `salon_notifications_unread_idx` | **Da** | `ALL`: samo vlasnik (`salon_id = auth.uid()`). |
| `rashodi` | `id`, `salon_id`, `naziv`, `iznos`, `kategorija`, `datum`, `napomena`, `created_at` | `idx_rashodi_salon_datum` | **Da** | `SELECT/INSERT/UPDATE/DELETE`: samo vlasnik (`salon_id = auth.uid()`). |
| `recenzije` | `id`, `salon_id`, `client_id`, `ocjena`, `komentar`, `odgovor`, `odgovor_created_at`, `created_at` | `unique(client_id, salon_id)`, `idx_recenzije_salon_id` | **Da** | `SELECT`: javno ako je salon aktivan. `INSERT`/`UPDATE`: povezani kupac. `ALL`: vlasnik. |
| `salon_slike` | `id`, `salon_id`, `url`, `opis`, `redoslijed`, `created_at` | `idx_salon_slike_salon_id` | **Da** | `SELECT`: javno ako je salon aktivan. `ALL`: vlasnik. |
| `kupci_crna_lista` | `id`, `auth_user_id (unique)`, `telefon`, `telefon_norm`, `ime`, `razlog`, `minuta_pre_otkazivanja`, `salon_id`, `termin_id`, `nivo`, `broj_prekrsaja`, `blocked_until`, `aktivan`, `created_at` | `kupci_crna_lista_telefon_idx`, `kupci_crna_lista_salon_aktivan_idx`, `kupci_crna_lista_telefon_norm_idx` | **Da** | `SELECT`/`DELETE`: vlasnik za svoj `salon_id = auth.uid()`. Pisanje kroz `SECURITY DEFINER` RPC / `service_role`. *(Ali logika provjere blokade u RPC-ima i kodu ne izoluje po `salon_id`!)* |
| `customer_cancel_warnings` | `id`, `auth_user_id`, `salon_id`, `termin_id`, `minutes_before`, `created_at` | `customer_cancel_warnings_auth_idx`, `salon_idx` | **Da** | `SELECT`: samo vlasnik (`salon_id = auth.uid()`). Pisanje kroz RPC `cancel_customer_appointment`. |
| `crna_lista_zalbe` | `id`, `blacklist_id`, `auth_user_id`, `telefon`, `ime`, `email`, `salon_id`, `nivo`, `razlog_blokade`, `razlog_zalbe`, `status`, `admin_napomena`, `reviewed_at`, `created_at` | `crna_lista_zalbe_status_idx`, `crna_lista_zalbe_auth_idx` | **Da** | `SELECT`/`INSERT`: prijavljeni kupac za svoje (`auth_user_id = auth.uid()`). Admin čita/rješava preko `service_role`. |
| `device_tokens` | `id`, `user_id`, `token`, `endpoint`, `auth_key`, `p256dh_key`, `platform`, `salon_id`, `created_at`, `updated_at` | `device_tokens_user_id_idx`, `salon_id_idx`, `endpoint_idx` (+ unique endpoint) | **Da** | `ALL`: korisnik za svoje (`user_id = auth.uid()`). |
| `audit_log` | `id`, `table_name`, `record_id`, `salon_id`, `action`, `old_data`, `new_data`, `changed_by`, `created_at` | `idx_audit_log_salon`, `idx_audit_log_table` | **Da** | `SELECT`: vlasnik (`salon_id = auth.uid()`). Upis preko trigera `fn_audit_log` (`SECURITY DEFINER`). **Oprez:** `old_data`/`new_data` u JSONB trenutno čuvaju kompletne redove. |
| `subscription_plans` | `id`, `tip`, `naziv`, `cijena_eur`, `period`, `aktivno`, `created_at` | PK | **Da** (`2026-08-29`) | `SELECT`: javno (`aktivno = true`). |
| `salon_subscriptions` | `id`, `salon_id (unique)`, `plan_id`, `status`, `starts_at`, `expires_at`, `created_at` | `salon_subscriptions_salon_id_idx`, `status_idx` | **Da** | `SELECT`/`INSERT`: vlasnik (`salon_id = auth.uid()`). Admin preko `service_role`. |
| `promo_codes` | `id`, `kod (unique)`, `plan_id`, `cijena_eur`, `max_koristi`, `trenutno_koristi`, `aktivno`, `created_at` | `promo_codes_kod_idx` | **Da** (`2026-08-29`) | Nema javnih politika — samo `service_role`. |
| `api_rate_limits` | `key (pk)`, `hits`, `reset_at` | `api_rate_limits_reset_at_idx` | **Da** | Nema javnih politika — samo `service_role` putem `check_rate_limit()`. |
| `contact_messages` | `id`, `name`, `email`, `phone`, `subject`, `message`, `type`, `status`, `created_at` | `contact_messages_status_idx`, `created_idx` | **Da** | `INSERT`: javno (`with check (true)`). `SELECT`: nema javnih politika (samo `service_role`). |
| `legal_pages` | `slug (pk)`, `title`, `content_html`, `version`, `updated_at` | PK | **Da** | `SELECT`: javno. Pisanje: samo `service_role`. |
| **`appointment_updates`** (`2024_01_*`) | `id`, `appointment_id`, `salon_id`, `updated_by_role`, `old_datetime`, `new_datetime`, `change_reason`, `created_at` | indeksi na `appointment_id`, `salon_id`, `created_at`, `updated_by_role` | **NE! RLS NIJE UKLJUČEN** | Legacy migracija `2024_01_add_notifications_and_appointment_updates.sql` referencira nepostojeću tabelu `salons(id)` i nema `ENABLE ROW LEVEL SECURITY`! Ako postoji u bazi, mora se provjeriti i obezbijediti RLS-om. |
| `notification_tokens`, `notification_preferences` (`2024_01_*`) | `id`, `salon_id`, `client_id`, ... | indeksi | **Da (u fajlu, ali neispravna)** | Referencira nepostojeće `salons(id)` i kolonu `salon_clients.auth_id` (umjesto `auth_user_id`), pa se ova migracija vjerovatno ne može čisto ni izvršiti na trenutnoj šemi. |

---

## 4. Postojeći slugovi (provjera i konflikti)

### SQL upit za puni izvještaj na bazi (uključujući neaktivne salone)
```sql
SELECT id, naziv, slug, landing_page, grad, tip, aktivan, created_at
FROM public.saloni
ORDER BY created_at DESC;
```

### Nalaz čitanjem uživo iz `public.saloni_public` (aktivni redovi dostupni anon/read-only ključem)
Ukupno **9 aktivnih redova** u `saloni_public` (`aktivan = true`):

| `slug` | `naziv` | `grad` | `tip` | Krši A2.1 format? | Krši rezervisanu listu? | Napomena |
| --- | --- | --- | --- | --- | --- | --- |
| `jelena` | `Jelena` | `Kozarska Dubica` | *(prazno/null)* | Ne | Ne | OK |
| `jedinstven-slug` | *(test)* | — | — | Ne | Ne | Testni red sa ID-om `00000000-...` |
| `cursor-avatar-08b96b30` | `Cursor Avatar Test` | — | — | Ne (20 znakova) | Ne | Testni red |
| `neki` | `neki` | *(prazno)* | — | Ne | Ne | Prazan grad — neće ići na čvorište grada bez popune |
| `lovely` | `Lovely` | — | — | Ne | Ne | OK |
| `proba` | `Proba` | *(prazno)* | — | Ne | Ne | Testni red |
| `marija` | `Marija` | — | — | Ne | Ne | OK |
| `beautiful-life` | `Beautiful Life` | — | — | Ne | Ne | OK |
| `salon-pro` | `Salon Pro` | — | — | Ne | Ne (`salon` je rezervisan, `salon-pro` nije) | **Pitanje za vlasnika:** da li je ovaj red tvoj demo salon ili ga treba ostaviti/preimenovati? |

> **Ograničenje audita:** `saloni_public` prikazuje samo redove sa `aktivan = true`. Neaktivni saloni (`aktivan = false`) ili redovi sa `slug IS NULL` nisu vidljivi anon ključem — potrebno je da pokreneš gornji `SELECT` direktno u Supabase SQL Editoru prije migracije slug ograničenja.

---

## 5. Hardkodirani URL-ovi (`vercel.app`, `www.tvojizlog.app`, `/salon/`)

- **`vercel.app`**: **0 pojavljivanja** u aplikativnom kodu (`app/`, `lib/`, `components/`, `db/migrations/`, konfiguraciji).
- **`www.tvojizlog.app`**:
  - `lib/public-site-url.ts` (`CANONICAL_SITE_URL = 'https://www.tvojizlog.app'`, i `normalizePublicOrigin` prisilno pretvara `tvojizlog.app` u `www.tvojizlog.app`!)
  - `app/layout.tsx` (hardkodiran `https://www.tvojizlog.app` u `metadataBase` fallbacku i `openGraph.url`)
  - `lib/csrf-origin.ts` (`https://www.tvojizlog.app`)
  - `app/demo/page.tsx:306,308` (`https://www.tvojizlog.app/salon/elegance`)
  - `app/dashboard/components/stranica-tab.tsx:65` (uputa sa `https://www.tvojizlog.app`)
- **`/salon/`**:
  - `lib/public-site-url.ts:60` (`return ${root}/salon/${cleanSlug}`)
  - `lib/public-salon-bundle.ts:74` (`ilike('landing_page', '%/salon/...')`)
  - `db/migrations/2026-12-13_fix_saloni_public_and_slug_rpc.sql:95` (`ilike '%/salon/' || ...`)
  - `app/[slug]/page.tsx:17` (`redirect('/salon/...')`)
  - `app/dashboard/components/stranica-tab.tsx:79`
  - `app/dashboard/page.tsx:567, 2417`
  - `app/salon/[slug]/salon-landing-client.tsx:719, 2010`
  - `app/salon/[slug]/components/booking-modals.tsx:36, 102`
  - `app/kupac/registracija/page.tsx:45, 447`
  - `app/auth/callback/page.tsx:28, 42, 179`
  - `components/google-auth-button.tsx:84`
  - `app/admin/page.tsx:969, 970, 1092`
  - `app/api/termini/route.ts:361`
  - `app/api/salon/termini/route.ts:457`
  - `app/api/salon/notify-customer-termin-potvrden/route.ts:143`
  - `app/api/cron/termin-reminder/route.ts:369`
  - `lib/safe-next-path.ts:9` (komentar)

---

## 6. Stari slogan, „Salon Pro“, doživotna licenca (`1.200€`/`500€`), `Osnivac10` i lažne recenzije

1. **Stari slogan („Izlog u tvoj biznis“ / „Izlog u tvoj rad“):**
   - `app/layout.tsx:30, 33, 48`
   - `app/opengraph-image.tsx:5, 68` (i `app/twitter-image.tsx` re-eksportuje iz njega)
2. **„Salon Pro“ / `SalonPro` / `salon-pro` kao ime sajta:**
   - `package.json` (`"name": "salon-pro"`)
   - `lib/supabase.ts:572` (`'X-Client-Info': 'salon-pro-web'`)
   - `app/frizerski salon.tsx:38, 172` (mrtav fajl sa `SalonPro`)
   - `db/migrations/2026-08-24_seed_legal_pages.sql:9, 12, 42, 77, 81, 83-85, 136`
   - `db/migrations/2026-04-26_seed_crna_lista_marko_markovic.sql:43` (`SalonProCrnaListaSeed2026` u seed lozinki)
   - `app/landing/salon-pro-landing.tsx` (ime komponente `SalonProLanding`)
   - *(Napomena: postoji i demo/test red `slug = 'salon-pro'` u `saloni_public`.)*
3. **Doživotna licenca (`1.200€` / `500€` / `doživotna`) i kod `Osnivac10`:**
   - `lib/pricing.ts:3, 5, 6, 7, 11` (`DOZIVOTNA_CIJENA_EUR`, `PROMO_KOD_OSNIVAC10`, `PROMO_DOZIVOTNA_CIJENA_EUR`)
   - `app/landing/salon-pro-landing.tsx:374-375, 723-782` (kartica Doživotna licenca, promo unos `Osnivac10`, lažni brojač `Preostalo još 9/10 licenci`)
   - `app/landing/constants.ts:78` (`Mjesečno · Godišnje · Doživotno`)
   - `app/dashboard/page.tsx:3754` (`299 €/god · 1.200 € doživotno`)
   - `app/terms/page.tsx:76, 78, 80`
   - `app/admin/page.tsx:964`
   - `app/frizerski salon.tsx:105, 142, 144, 150, 161`
   - `db/migrations/2026-07-10_pricing_tables.sql:4, 45, 48-53` (`subscription_plans` i `promo_codes`)
   - `db/migrations/2026-08-24_seed_legal_pages.sql:23, 25, 27`
4. **Sekcija recenzija sa izmišljenim korisnicima:**
   - `app/landing/salon-pro-landing.tsx:816-853` (`Marija P. · Salon Marija`, `Marko J. · Marko Barber`, `Jelena N. · Nail Art Studio`, `Ana K. · Frizerski Studio Ana`).

---

## 7. Tajne i okruženje (`NEXT_PUBLIC_*` i env varijable)

### Sve env varijable u kodu (`process.env.*`):
- **Javne (`NEXT_PUBLIC_*` — idu u klijentski bundle):**
  - `NEXT_PUBLIC_SITE_URL`
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
- **Server-only (nisu u `NEXT_PUBLIC_*`):**
  - `SUPABASE_SERVICE_ROLE_SECRET` / `SUPABASE_SERVICE_ROLE_KEY` ✅ *(nikada u `NEXT_PUBLIC_*`, koristi se samo u server rutama)*
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY`
  - `JWT_SECRET`, `SIGNUP_PROOF_SECRET`, `APPEAL_TOKEN_SECRET`, `CRON_SECRET`
  - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
  - `RESEND_API_KEY`, `EMAIL_FROM`, `SALON_ADMIN_EMAIL`
  - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
  - `TWILIO_AUTH_TOKEN`, `SALON_ADMIN_WHATSAPP_NUMBER`
  - `PLATFORM_ADMIN_EMAILS`, `REQUIRE_ADMIN_MFA`
  - `GOOGLE_MAPS_EMBED_API_KEY`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`, `NODE_ENV`

### Nalazi sigurnosti okruženja:
1. Nijedan tajni ključ (`SERVICE_ROLE`, `CRON_SECRET`, `VAPID_PRIVATE_KEY`, `RESEND_API_KEY`, `JWT_SECRET`, `FIREBASE_PRIVATE_KEY`) **ne završava** u klijentskom kodu niti u `NEXT_PUBLIC_*`.
2. `lib/env-supabase.ts` sadrži hardkodovane fallback vrijednosti za `DEFAULT_SUPABASE_URL` i `DEFAULT_SUPABASE_PUBLISHABLE_KEY` (namjerno za lokalni start bez `.env.local`, navedeno u `AGENTS.md`). U produkciji treba biti eksplicitno podešeno preko env varijabli.
3. `app/layout.tsx` injektuje javne ključeve (`window.__SALON_SUPABASE__` i `window.__GOOGLE_MAPS_EMBED_KEY__`) preko `dangerouslySetInnerHTML` uz `JSON.stringify` i CSP nonce (nisu korisnički podaci, već javni/embed ključevi).

---

## 8. Postojeći testovi i CI

- **CI / GitHub Actions:** `.github/` **ne postoji** — nema automatizovanog CI pipeline-a.
- **Testni framework (unit / E2E):** **Ne postoji** (nema `vitest`, `jest` ni `playwright` u `package.json`, niti `tests/` direktorijuma).
- **Skripte u `package.json`:**
  - `npm run dev` (`next dev`)
  - `npm run build` (`next build`)
  - `npm run start` (`next start`)
  - `npm run lint` (`eslint`)
- **Trenutni status `npm run lint`:** prolazi sa **0 grešaka i 25 upozorenja** (warnings, bez fatalnih lint grešaka).
- **Git repozitorijum:** Direktorijum `/app/applet` **nema `.git` direktorijum** (`not a git repository`). Kreiranje grane `korak-a` i atomskih commitova nije moguće lokalno unutar ovog okruženja osim ako se git inicijalizuje / koristi eksterno.

---

## 9. Dodatni rizici koje sam otkrio tokom audita

1. **🚨 Crna lista dijeli blokade između svih salona (A4.5 blocker):**
   - `lib/blacklist.ts`, `app/api/termini/route.ts`, `app/api/clients/me/route.ts`, `app/api/auth/password/route.ts`, `app/api/auth/oauth-session/route.ts`, te RPC funkcije `je_telefon_blokiran`, `je_auth_blokiran`, `get_customer_blacklist_status` i `_evidentiraj_crna_lista_prekrsaj` provjeravaju i eskaliraju blokade **globalno bez `salon_id` filtera**.
   - Uz to, `kupci_crna_lista.auth_user_id` ima `UNIQUE` ograničenje na nivou cijele tabele umjesto `(salon_id, auth_user_id)`, pa dva salona ne mogu nezavisno blokirati istog prijavljenog kupca bez prepisivanja `salon_id` kolone! Iako `2026-08-24_seed_legal_pages.sql` već tvrdi da se blokade ne dijele između salona, u kodu i bazi se trenutno dijele.
2. **⚠️ `www` → `tvojizlog.app` preusmjeravanje je obrnuto od traženog:**
   - `lib/public-site-url.ts` trenutno forsira `https://www.tvojizlog.app`, a `proxy.ts` uopšte ne radi `301` redirect sa `www` na non-`www`.
3. **⚠️ `app/[slug]/page.tsx` radi Next `redirect()` na `/salon/[slug]`:**
   - To emituje privremeni redirect (307/308), u suprotnom smjeru od novog zahtjeva (`/<slug>` kanonski, `/salon/<slug>` → 301 na `/<slug>`). Takođe trenutno ne provjerava tabelu historije slugova.
4. **⚠️ Nema HTTP rate-limita po telefonu/emailu ni honeypot zaštite na zakazivanju:**
   - `/api/termini` ima samo IP rate limit (`30/min`), bez honeypot polja, bez limita po broju telefona/emaila i bez limita broja aktivnih termina po gostu.
5. **⚠️ `grad` u registraciji je slobodan unos teksta:**
   - Bez tabele `cities` i dropdowna, saloni upisuju različite varijante (`Banja Luka` / `Banjaluka`, prazna polja), što razbija SEO čvorišta `/<djelatnost>/<grad>`.
6. **⚠️ Legacy migracija `2024_01_add_notifications_and_appointment_updates.sql`:**
   - Tabela `appointment_updates` nema uključen RLS, a migracija koristi pogrešna imena (`salons`, `salon_clients.auth_id`). Potrebna provjera u produkcijskoj bazi da li ta tabela postoji i ima li uključen RLS.
7. **⚠️ `audit_log` upisuje kompletne redove (`old_data`/`new_data` JSONB):**
   - Kada dodamo kartone/zdravstvene podatke (alergije, bilješke), postojeći generički trigger `fn_audit_log` **ne smije** biti prikačen bez cenzure jer pravilo A4.4 izričito zabranjuje čuvanje sadržaja bilješki u `audit_log`.
8. **⚠️ Moguća neusklađenost `anon_can_insert_termini` na `termini`:**
   - Migracija `2026-05-03_ensure_anon_insert_termini.sql` može još uvijek ostavljati otvorenu politiku za `anon` insert u produkcijskoj bazi ako nije kasnije povučena — potrebno provjeriti i u A3 osigurati da `anon` nema direktan pristup tabelama.
9. **⚠️ Preostali pravni tekstovi u `2026-08-24_seed_legal_pages.sql` i `app/terms/page.tsx`:**
   - Trenutno su i na srpskom (ekavica) i na bosanskom, pominju „Salon Pro“, „1.200 € / 500 € / Osnivac10“ i navode fiksne funkcije bez oznake `NACRT — mora pregledati pravnik`.

---

## 10. Pitanja za vlasnika prije početka Faze A

Prije nego krenemo sa korakom **A1**, molim te za potvrdu sljedećih tačaka:

1. **Crna lista — izolacija po biznisu (obavezno po A4.5):** Potvrđeno je da trenutna implementacija dijeli crnu listu globalno između svih salona (blokada i eskalacija nivoa u jednom salonu važe za sve ostale). Da li potvrđuješ da u koraku A4/A3 (ili odmah u sklopu baze) crnu listu potpuno izolujemo po `salon_id` tako da blokada kod jednog biznisa vrijedi **isključivo** za taj biznis (uključujući uklanjanje globalnog unique-a na `auth_user_id` u aditivnoj formi i izmjenu `je_telefon_blokiran`/`je_auth_blokiran`)?
2. **Postojeći slugovi u bazi:** Na osnovu `saloni_public` vidimo 9 aktivnih redova (nijedan ne krši novi format ni rezervisane riječi, ali postoji test red `jedinstven-slug` i red sa slugom `salon-pro`). Molim te da u Supabase SQL Editoru pokreneš `SELECT id, naziv, slug, aktivan FROM public.saloni;` i javiš da li postoje neaktivni redovi sa problematičnim slugovima i šta želiš sa redom `salon-pro`.
3. **Transliteracija slova `đ`:** Da li potvrđuješ da **`đ` → `dj`** (kako već stoji u `lib/slug.ts`, npr. *Đorđe* → `djordje`) ili preferiraš `đ` → `d`?
4. **Početna lista gradova (`cities`) za BiH i Srbiju:** Da li je u redu da pripremim inicijalni seed sa glavnim gradovima BiH (npr. Banja Luka, Sarajevo, Tuzla, Zenica, Mostar, Bijeljina, Prijedor, Doboj, Brčko, Trebinje, Kozarska Dubica, Gradiška, Cazin, Bihać, Travnik) i Srbije (Beograd, Novi Sad, Niš, Kragujevac, Subotica, Zrenjanin, Pančevo, Čačak, Kraljevo, Novi Pazar, Kruševac, Užice, Leskovac, Šabac, Valjevo, Sombor, Smederevo), pa da je ti dopuniš ili izmijeniš prije puštanja?
5. **Postojeće pretplate (`salon_subscriptions`):** Možeš li potvrditi da li u tabeli `salon_subscriptions` ili `promo_codes` postoji ijedan stvaran unos (npr. aktivirana `doživotna` licenca ili `Osnivac10`) koji treba sačuvati u historiji kada ih uklonimo iz UI-ja i novih planova?
6. **Git grana `korak-a`:** U ovom radnom okruženju ne postoji `.git` direktorijum (`not a git repository`), pa lokalne git grane i commitovi nisu dostupni dok kod ne preneseš u svoj Git repozitorijum. Da li nastavljamo direktno ovdje po koracima A1 → A8 (uz strogo zaustavljanje i izvještaj nakon svakog koraka)?
