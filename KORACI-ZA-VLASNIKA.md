# Koraci za vlasnika — Tvoj Izlog

Ovaj dokument sadrži tačne korake i upute za administraciju, domen, hosting i podešavanja za produkcioni rad aplikacije **Tvoj Izlog** (slogan: *„Tvoj biznis zaslužuje izlog.“*).

---

## 1. Backup baze i Supabase Branch
1. Prije pokretanja novih SQL migracija u produkciji, u Supabase Dashboardu otvorite **Database → Backups** i kreirajte ručnu rezervnu kopiju (Point-in-Time Recovery / Backup).
2. Preporučuje se kreiranje razvojnog Supabase brancha (`supabase branch new`) za testiranje aditivnih migracija prije izvršavanja na produkcionoj bazi.

---

## 2. Vercel postavke domena
1. **Glavni produkcioni domen:** Dodajte `tvojizlog.app` kao primarni domen u Vercel projektnim postavkama (**Settings → Domains**).
2. **Preusmjeravanje sa `www`:** Podesite da `www.tvojizlog.app` automatski radi **301 preusmjeravanje** na `https://tvojizlog.app`.
3. **Preusmjeravanje sa starog Vercel domena:** Ako ste koristili `tvojizlog.vercel.app`, postavite trajnu 301 redirekciju na `https://tvojizlog.app`.
4. **Environment varijable na Vercelu:**
   - `NEXT_PUBLIC_SITE_URL=https://tvojizlog.app`
   - `NEXT_PUBLIC_SUPABASE_URL` = Vaš Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (ili `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) = Javni Supabase anon ključ
   - `SUPABASE_SERVICE_ROLE_SECRET` = Tajni service_role ključ (isključivo server-only, nikad u `NEXT_PUBLIC_*`)
   - `CRON_SECRET` = Tajni token za sigurnosno izvršavanje podsjetnika
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` = Ključevi za Web Push notifikacije
   - `RESEND_API_KEY`, `EMAIL_FROM`, `SALON_ADMIN_EMAIL` = Parametri za email obavještenja

---

## 3. DNS zapisi
U vašem DNS registraru (Cloudflare, Namecheap, ili drugi) za domen `tvojizlog.app` postavite:
- **A zapis:** `@` → IP adresa koju Vercel zahtijeva (obično `76.76.21.21`).
- **CNAME zapis:** `www` → `cname.vercel-dns.com` (sa aktivnim 301 preusmjeravanjem na root).

---

## 4. Supabase Auth postavke
U Supabase Dashboardu (**Authentication → URL Configuration**):
- **Site URL:** `https://tvojizlog.app`
- **Redirect URLs:** 
  - `https://tvojizlog.app/**`
  - `https://tvojizlog.app/auth/callback`

---

## 5. Email konfiguracija (SPF, DKIM, DMARC)
Kod vašeg mail provajdera (npr. Resend / SMTP):
- Konfigurirajte **SPF** i **DKIM** zapise za domen `tvojizlog.app` kako emailovi ne bi završavali u spam folderu.
- Postavite osnovni DMARC zapis.

---

## 6. Pravna dokumentacija i rokovi čuvanja
1. **Pravni pregled:** Politika privatnosti, Uslovi korištenja i Ugovor o obradi podataka (DPA) u bazi (`legal_pages`) su pripremljeni kao **NACRT** i obavezno ih mora pregledati pravnik prije zvaničnog rada sa stvarnim klijentima.
2. **Zakonski rokovi čuvanja (veterinarski kartoni):** Konfiguracija `retention_years` za veterinarske kartone i istoriju posjeta trenutno ima vrijednost `NULL` (ništa se ne briše automatski). Kada uskladite propise za Republiku Srpsku / BiH i Srbiju, upišite tačan broj godina u konfiguraciju.

---

## 7. Odluke vlasnika
- **Transliteracija slova `đ`:** Podešeno je na `đ` → `dj` (npr. *Đorđe* → `djordje`).
- **Gradovi:** Koristi se centralna lista gradova za BiH i Srbiju u cilju tačnog SEO mapiranja na čvorištima.
- **Cjenovni planovi:** Aktivni su mjesečni plan (29,99€) i godišnji plan (299€). Doživotna licenca i promo kod `Osnivac10` su uklonjeni iz javne ponude.

---

## 8. Ažuriranje eksternih linkova
1. Ažurirajte link na Instagramu, Facebooku, LinkedInu i Google Business profilu da vode na `https://tvojizlog.app`.
2. Ponovo preuzmite i odštampajte QR kodove iz dashboarda salona (automatski koriste novi domen i format kratkih linkova `https://tvojizlog.app/<slug>`).
