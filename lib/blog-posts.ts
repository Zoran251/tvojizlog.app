export type BlogCategory =
  | 'Frizer & Barber'
  | 'Kozmetika & Spa'
  | 'Veterinar & Grumer'
  | 'QR & Zakazivanje'
  | 'SEO & AEO'

export type BlogSection = {
  heading: string
  paragraphs: string[]
  bullets?: string[]
  table?: {
    headers: string[]
    rows: string[][]
  }
}

export type BlogFaq = {
  question: string
  answer: string
}

export type BlogHowToStep = {
  name: string
  text: string
}

export type BlogPost = {
  slug: string
  title: string
  metaTitle: string
  metaDescription: string
  category: BlogCategory
  publishedAt: string
  updatedAt: string
  publishedLabel: string
  readingTime: string
  authorName: string
  authorRole: string
  coverImage: string
  coverAlt: string
  keywords: string[]
  /** AEO Direct Answer: 40-60 riječi, direktan i citabilan odgovor za Google Featured Snippets i AI pretrage */
  brziOdgovor: string
  kljucneCinjenice: string[]
  sections: BlogSection[]
  howToSteps?: BlogHowToStep[]
  faqs: BlogFaq[]
  relatedLinks: Array<{ label: string; href: string }>
  featured?: boolean
}

export const BLOG_CATEGORIES: BlogCategory[] = [
  'Frizer & Barber',
  'Kozmetika & Spa',
  'Veterinar & Grumer',
  'QR & Zakazivanje',
  'SEO & AEO',
]

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'kako-smanjiti-nedolaske-no-show-u-salonu',
    title: 'Kako smanjiti nedolaske (no-show) klijenata u frizerskom i kozmetičkom salonu',
    metaTitle: 'Kako smanjiti nedolaske (no-show) u salonu | Tvoj Izlog Blog',
    metaDescription:
      'Praktičan vodič za salone: kako automatski podsjetnici 24h i 1h prije termina i lokalna crna lista štite vaš raspored od praznih stolica.',
    category: 'Frizer & Barber',
    publishedAt: '2026-12-10T09:00:00Z',
    updatedAt: '2026-12-14T09:00:00Z',
    publishedLabel: '10. decembar 2026',
    readingTime: '5 min čitanja',
    authorName: 'Redakcija Tvoj Izlog',
    authorRole: 'Digitalno poslovanje salona',
    coverImage: '/assets/blog/blog_salon_booking.jpg',
    coverAlt: 'Moderan frizerski i barber salon sa uređenim radnim stanicama',
    keywords: [
      'no-show salon',
      'nedolazak klijenata',
      'podsjetnici za termine',
      'crna lista salon',
      'online zakazivanje frizer',
    ],
    brziOdgovor:
      'Nedolaske u salonu najefikasnije smanjujete kombinacijom tri mjere: automatskim podsjetnicima 24 sata i 1 sat prije termina, jasnim linkom za otkazivanje jednim klikom i lokalnom crnom listom za ponovljene prekršaje. Na taj način slobodni termini se na vrijeme oslobađaju za druge klijente.',
    kljucneCinjenice: [
      'Dvostruki podsjetnik (24 sata i 1 sat prije termina) eliminiše većinu nenamjernih zaborava.',
      'Jednostavno otkazivanje putem klijentskog portala vraća termin u kalendar prije nego što propadne.',
      'Crna lista je izolovana po salonu — svaki vlasnik sam definiše prag opomena i trajanje blokade.',
      'Ugrađeni mehanizam žalbe omogućava poštenu provjeru u slučaju opravdanog izostanka.',
    ],
    sections: [
      {
        heading: 'Zašto nastaje no-show i koliko košta prazan sat u rasporedu',
        paragraphs: [
          'Kada se klijent ne pojavi na zakazanom šišanju, bojenju ili tretmanu lica bez prethodne najave, salon ne gubi samo prihod tog termina — gubi i šansu da u isto vrijeme primi drugog klijenta sa liste čekanja.',
          'Najčešći razlozi nisu loša namjera, već ručno zakazivanje u porukama bez pisanog traga, nedostatak podsjetnika dan ranije i komplikovana procedura kada klijent želi da pomjeri termin.',
        ],
      },
      {
        heading: 'Tri koraka koja odmah štite kalendar salona',
        paragraphs: [
          'Umjesto ručnog slanja poruka svake večeri poslije radnog vremena, sistem zakazivanja preuzima rutinu na sebe i reaguje automatski čim se termin približi.',
        ],
        bullets: [
          'Automatski email i push podsjetnici šalju se tačno 24 sata i 1 sat prije početka tretmana.',
          'U svakom obavještenju klijent vidi tačno vrijeme, adresu izloga i opciju za blagovremeno otkazivanje.',
          'Ako se nedolasci ponavljaju mimo pravila salona, vlasnik može ograničiti dalje zakazivanje putem lokalne crne liste.',
        ],
        table: {
          headers: ['Pristup', 'Vrijeme vlasnika', 'Reakcija na otkazivanje'],
          rows: [
            ['Ručne poruke na WhatsApp-u', '30–45 min dnevno', 'Kasno saznanje, rupa u rasporedu'],
            ['Automatski podsjetnici + portal', '0 min dnevno', 'Termin se odmah otvara za druge klijente'],
            ['Podsjetnici + lokalna crna lista', '0 min dnevno', 'Zaštita od hroničnih no-show korisnika'],
          ],
        },
      },
    ],
    howToSteps: [
      {
        name: 'Aktivirajte online zakazivanje na svom javnom izlogu',
        text: 'Podesite usluge, trajanje i radno vrijeme osoblja kako bi svaki termin imao tačan zapis u kalendaru.',
      },
      {
        name: 'Uključite automatske podsjetnike na 24h i 1h',
        text: 'Klijenti dobijaju pravovremeno obavještenje prije dolaska bez ikakvog ručnog slanja.',
      },
      {
        name: 'Postavite pravila crne liste za svoj salon',
        text: 'Odredite granicu za neopravdane nedolaske i omogućite klijentima da pošalju obrazloženu žalbu ako je došlo do greške.',
      },
    ],
    faqs: [
      {
        question: 'Da li je crna lista dijeljena između različitih salona?',
        answer:
          'Ne. Crna lista na platformi Tvoj Izlog je strogo izolovana po svakom pojedinačnom salonu, što znači da odluke jednog salona ne utiču na zakazivanje kod drugih partnera.',
      },
      {
        question: 'Šta ako je klijent imao opravdan razlog za izostanak?',
        answer:
          'Blokirani klijent može podnijeti direktnu žalbu salonu putem sigurnosnog linka, a vlasnik u svom panelu jednim klikom odlučuje da li će ukinuti ograničenje.',
      },
      {
        question: 'Moraju li klijenti instalirati aplikaciju da bi primali podsjetnike?',
        answer:
          'Ne. Sve radi direktno u internet pregledaču putem email obavještenja i opcionalnih web push notifikacija.',
      },
    ],
    relatedLinks: [
      { label: 'Pogledaj demo za frizere', href: '/demo' },
      { label: 'Kategorija Frizeri i barberi', href: '/frizeri' },
      { label: 'Kategorija Kozmetika i spa', href: '/kozmetika' },
    ],
    featured: true,
  },
  {
    slug: 'online-zakazivanje-putem-qr-koda-za-salone',
    title: 'Online zakazivanje termina putem QR koda: kako radi i zašto zamjenjuje telefon',
    metaTitle: 'Online zakazivanje putem QR koda za salone | Tvoj Izlog Blog',
    metaDescription:
      'Saznajte kako jedinstveni QR kod i kratki link www.tvojizlog.app/vas-salon omogućavaju klijentima da sami zakažu termin za 20 sekundi.',
    category: 'QR & Zakazivanje',
    publishedAt: '2026-12-11T09:00:00Z',
    updatedAt: '2026-12-14T09:00:00Z',
    publishedLabel: '11. decembar 2026',
    readingTime: '4 min čitanja',
    authorName: 'Redakcija Tvoj Izlog',
    authorRole: 'Product & Booking tim',
    coverImage: '/assets/blog/blog_qr_izlog.jpg',
    coverAlt: 'Pametni telefon i mesingani stalak na recepciji salona',
    keywords: [
      'QR kod za salon',
      'online zakazivanje termina',
      'zakazivanje bez poziva',
      'kratki link salona',
      'Tvoj Izlog QR',
    ],
    brziOdgovor:
      'Online zakazivanje putem QR koda funkcioniše tako što klijent kamerom telefona skenira kod na pultu, izlogu ili vizit-karti i odmah otvara vašu web stranicu za rezervaciju. Bez preuzimanja aplikacije bira uslugu, zaposlenog i slobodan termin u realnom vremenu, 24 sata dnevno.',
    kljucneCinjenice: [
      'Svaki partner dobija kratak i pamtljiv link u formatu https://www.tvojizlog.app/<vas-naziv>.',
      'QR kod se preuzima direktno iz kontrolne table i može se odštampati za recepciju, izlog ili ogledalo.',
      'Slobodni termini se računaju automatski na osnovu smjena zaposlenih, pauza i već zauzetih rezervacija.',
      'Rezervacija radi jednako brzo dok salon radi i tokom noći kada niko ne odgovara na telefon.',
    ],
    sections: [
      {
        heading: 'Zašto telefonski pozivi prekidaju rad sa klijentom u stolici',
        paragraphs: [
          'Dok držite makaze, četkicu za farbu ili aparat za tretman, svako javljanje na telefon produžava uslugu i remeti fokus. S druge strane, klijent koji dobije zauzeće često odmah pozove drugi salon u komšiluku.',
          'Kratki javni izlog i QR kod rješavaju obje strane problema: klijent vidi tačno slobodno vrijeme bez dopisivanja, a vi na kraju dana imate čist i popunjen kalendar.',
        ],
      },
      {
        heading: 'Gdje postaviti QR kod da donese najviše rezervacija',
        paragraphs: [
          'Najveći broj ponovnih dolazaka dešava se kada klijent upravo izlazi zadovoljan iz salona ili prolazi pored lokala van radnog vremena.',
        ],
        bullets: [
          'Na staklo izloga ili ulazna vrata — prolaznici mogu zakazati i nedjeljom uveče.',
          'Na recepciju i ogledalo radne stanice — klijent odmah rezerviše sljedeći termin za 4 ili 6 sedmica.',
          'U opis Instagram, Facebook i Google Business profila — jedan čist link zamjenjuje desetine poruka.',
        ],
      },
    ],
    howToSteps: [
      {
        name: 'Registrujte salon i izaberite kratki slug',
        text: 'Unesite naziv posla — sistem automatski čisti dijakritike (č, ć, ž, š, đ → dj) i kreira vaš jedinstveni URL.',
      },
      {
        name: 'Dodajte usluge i smjene tima',
        text: 'Unesite cijene, trajanje tretmana i radno vrijeme svakog člana osoblja.',
      },
      {
        name: 'Preuzmite gotov QR kod iz kontrolne table',
        text: 'Odštampajte QR kod za lokal i podijelite isti link na društvenim mrežama.',
      },
    ],
    faqs: [
      {
        question: 'Šta se dešava ako kasnije promijenim naziv ili link salona?',
        answer:
          'Tvoj Izlog čuva istoriju starih slugova u bazi i automatski preusmjerava (301) stare linkove i ranije odštampane QR kodove na vašu novu adresu.',
      },
      {
        question: 'Mogu li klijenti zakazati kod tačno određenog radnika?',
        answer:
          'Da. Tokom rezervacije klijent može odabrati željenog zaposlenog ili prvu slobodnu osobu za izabranu uslugu.',
      },
    ],
    relatedLinks: [
      { label: 'Kreiraj svoj izlog besplatno', href: '/registracija' },
      { label: 'Isprobaj interaktivni demo', href: '/demo' },
    ],
    featured: true,
  },
  {
    slug: 'digitalni-kartoni-ljubimaca-veterinari-i-grumeri',
    title: 'Digitalni kartoni kućnih ljubimaca, alergije i evidencija posjeta za veterinare i grumere',
    metaTitle: 'Digitalni kartoni ljubimaca za veterinare i grumere | Tvoj Izlog',
    metaDescription:
      'Kako veterinarske stanice i gruming saloni mogu pratiti kartone ljubimaca, težinu, alergije, nalaze posjeta, saglasnosti i datume kontrole.',
    category: 'Veterinar & Grumer',
    publishedAt: '2026-12-12T09:00:00Z',
    updatedAt: '2026-12-14T09:00:00Z',
    publishedLabel: '12. decembar 2026',
    readingTime: '6 min čitanja',
    authorName: 'Redakcija Tvoj Izlog',
    authorRole: 'Specijalizovani moduli',
    coverImage: '/assets/blog/blog_vet_petcare.jpg',
    coverAlt: 'Veterinarska ambulanta i sto za njegu kućnih ljubimaca sa psom',
    keywords: [
      'veterinarski karton ljubimca',
      'softver za veterinare',
      'salon za pse zakazivanje',
      'grumer za ljubimce',
      'evidencija vakcinacije',
    ],
    brziOdgovor:
      'Digitalni karton ljubimca objedinjuje podatke o vlasniku, vrstu, rasu, trenutnu kilažu, alergije na lijekove, napomene o ponašanju i kompletnu istoriju posjeta na jednom mjestu. Veterinari i grumeri odmah prije termina vide ključna upozorenja i datum sljedeće kontrole ili vakcinacije.',
    kljucneCinjenice: [
      'Jedan vlasnik može imati više zasebnih kartona kućnih ljubimaca sa različitim napomenama.',
      'Upozorenja za alergije (npr. penicilin) i temperament ljubimca vide se odmah uz zakazani termin.',
      'Evidencija posjeta bilježi urađeni zahvat, klinički nalaz, preporuku terapije i datum kontrole.',
      'Digitalne saglasnosti vlasnika čuvaju verziju dokumenta i tačno vrijeme prihvatanja.',
    ],
    sections: [
      {
        heading: 'Zašto običan kalendar za frizere nije dovoljan za ambulantu i gruming',
        paragraphs: [
          'Kod šišanja pasa ili veterinarskog pregleda nije dovoljno znati samo ime vlasnika i satnicu. Potrebno je znati da li je pas težak 4 ili 40 kilograma, da li ima osjetljive šape, kakva mu je istorija vakcinacije i na koje preparate ima reakciju.',
          'Zato Tvoj Izlog u specijalizovanom modulu za veterinare i grumere razdvaja karton vlasnika od kartona svakog pojedinačnog ljubimca.',
        ],
        table: {
          headers: ['Podatak u kartonu', 'Za grumere', 'Za veterinarske stanice'],
          rows: [
            ['Vrsta, rasa i kilaža', 'Procjena trajanja kupanja i šišanja', 'Tačno doziranje terapije'],
            ['Alergije i osjetljivosti', 'Izbor šampona i njege kože', 'Sigurnost pri davanju lijekova'],
            ['Napomene o ponašanju', 'Priprema stola i miran pristup', 'Bezbijedan pregled u ambulanti'],
            ['Istorija posjeta i kontrole', 'Redovno održavanje dlake', 'Klinički nalazi i vakcinacije'],
          ],
        },
      },
      {
        heading: 'Transparentno čuvanje podataka i saglasnosti vlasnika',
        paragraphs: [
          'Svaka saglasnost vlasnika bilježi se sa verzijom teksta i vremenskom oznakom. Zakonski rok čuvanja medicinske dokumentacije ostaje podesiv na nivou prakse kako bi svaka ambulanta bila usklađena sa važećim propisima u svojoj državi.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Može li jedan vlasnik zakazati za dva različita ljubimca?',
        answer:
          'Da. Na jedan nalog vlasnika može se povezati više ljubimaca, svaki sa svojim kartonom, kilažom i istorijom posjeta.',
      },
      {
        question: 'Kako grumeri i veterinari mogu odmah vidjeti kako izgleda njihov panel?',
        answer:
          'Na stranici Demo dovoljno je jednim klikom odabrati Grumer za ljubimce ili Veterinarska stanica i čitav meni se automatski prebacuje na kartone ljubimaca, posjete i vakcine.',
      },
    ],
    relatedLinks: [
      { label: 'Isprobaj demo za veterinare i grumere', href: '/demo' },
      { label: 'Kategorija Veterinarske stanice', href: '/veterinari' },
      { label: 'Kategorija Grumeri za ljubimce', href: '/grumeri' },
    ],
    featured: true,
  },
  {
    slug: 'lokalni-seo-i-aeo-za-salone-bih-srbija',
    title: 'Lokalni SEO i AEO za salone u BiH i Srbiji: kako da vas klijenti i AI pretrage pronađu',
    metaTitle: 'Lokalni SEO i AEO za salone i ambulante | Tvoj Izlog Blog',
    metaDescription:
      'Šta je AEO (Answer Engine Optimization) i kako čist URL, lokalna čvorišta po gradovima i Schema.org podaci dovode nove klijente bez oglasa.',
    category: 'SEO & AEO',
    publishedAt: '2026-12-13T09:00:00Z',
    updatedAt: '2026-12-14T12:00:00Z',
    publishedLabel: '13. decembar 2026',
    readingTime: '6 min čitanja',
    authorName: 'Redakcija Tvoj Izlog',
    authorRole: 'SEO & AEO arhitektura',
    coverImage: '/assets/blog/blog_qr_izlog.jpg',
    coverAlt: 'Digitalni izlog salona optimizovan za pretraživače i AI odgovore',
    keywords: [
      'lokalni SEO za salone',
      'AEO optimizacija',
      'Schema.org JSON-LD',
      'frizer banja luka',
      'kozmetika sarajevo',
    ],
    brziOdgovor:
      'Lokalni SEO i AEO (Answer Engine Optimization) obezbjeđuju da vaš salon pronađu i korisnici na Google-u i korisnici koji pitaju AI asistente za preporuku u svom gradu. Ključ su kratki URL-ovi, jasne stranice po djelatnosti i gradu, strukturirani Schema.org podaci i direktni odgovori na pitanja klijenata.',
    kljucneCinjenice: [
      'Kanonska struktura po kategoriji i slugu (https://www.tvojizlog.app/<kategorija>/<vas-slug>) sprečava dupliranje sadržaja.',
      'Čvorišta po djelatnosti i gradu (/frizeri/banja-luka, /kozmetika/sarajevo) povezuju lokalne pretrage sa stvarnim izlozima.',
      'JSON-LD šeme (BlogPosting, FAQPage, LocalBusiness) pomažu AI pretraživačima da tačno pročitaju cijene, radno vrijeme i lokaciju.',
      'Stranice gradova sa manje od 3 aktivna partnera nose noindex oznaku kako bi indeks ostao kvalitetan.',
    ],
    sections: [
      {
        heading: 'Razlika između klasičnog SEO-a i modernog AEO-a',
        paragraphs: [
          'Klasični SEO se fokusira na rangiranje plavih linkova za ključne riječi kao što su "frizer Banja Luka" ili "veterinar Novi Sad". AEO (Answer Engine Optimization) ide korak dalje: strukturiše sadržaj tako da AI alati mogu odmah izvući pouzdan, tačan odgovor sa vašim imenom, uslugama i linkom za zakazivanje.',
          'Da bi vas AI modeli i pretraživači citirali, stranica mora imati jasan naslov u formi pitanja, sažet odgovor od nekoliko rečenica na vrhu, konkretne činjenice i čiste HTML tabele ili liste.',
        ],
        table: {
          headers: ['Element', 'SEO uloga', 'AEO uloga'],
          rows: [
            ['Kratak čist URL (/<kategorija>/<vas-salon>)', 'Bolji CTR i jasnoća domena', 'Pouzdan kanonski izvor entiteta'],
            ['Brzi odgovor na vrhu teksta', 'Šansa za Google Featured Snippet', 'Direktan citat u AI odgovorima'],
            ['JSON-LD (FAQPage / LocalBusiness)', 'Bogati rezultati u pretrazi', 'Mašinski čitljive činjenice bez nagađanja'],
            ['Dinamički sitemap.xml', 'Brzo indeksiranje novih salona i članaka', 'Ažurna mapa javnih stranica'],
          ],
        },
      },
      {
        heading: 'Šta svaki vlasnik može uraditi već danas',
        paragraphs: [
          'Tehničku osnovu (kanonski URL, 301 preusmjeravanja, sitemap i strukturirane podatke) Tvoj Izlog rješava automatski za svaki aktivan izlog.',
        ],
        bullets: [
          'Napišite jasan opis usluga i tačan naziv grada u profilu salona.',
          'Pozovite zadovoljne klijente da ostave verifikovanu recenziju poslije posjete.',
          'Koristite isti kanonski link (https://www.tvojizlog.app/<kategorija>/<slug>) na Google Business profilu i društvenim mrežama.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Da li moj salon dobija svoju stranicu koju Google može indeksirati?',
        answer:
          'Da. Svaki aktivan izlog ima javnu serverski renderovanu stranicu na https://www.tvojizlog.app/<kategorija>/<vas-slug> i automatski se uključuje u sitemap.xml.',
      },
      {
        question: 'Zašto su javni linkovi strukturirani sa kategorijom bez dodatka /salon/?',
        answer:
          'Link sa kategorijom (npr. /frizeri/vas-salon) jasno govori pretraživačima kojoj djelatnosti salon pripada, lakše se pamti i daje čistiju hijerarhiju URL-a. Svi stari /salon/<slug> i /<slug> linkovi trajno se preusmjeravaju (301).',
      },
    ],
    relatedLinks: [
      { label: 'Pregledaj Frizeri i barberi', href: '/frizeri' },
      { label: 'Pregledaj Kozmetički saloni', href: '/kozmetika' },
      { label: 'Pregledaj Grumeri', href: '/grumeri' },
      { label: 'Pregledaj Veterinari', href: '/veterinari' },
    ],
    featured: true,
  },
  {
    slug: 'upravljanje-formulama-boja-i-zalihama-materijala',
    title: 'Kako voditi formule boja za kosu, lager materijala i program lojalnosti bez tabela',
    metaTitle: 'Formule boja, lager salona i lojalnost klijenata | Tvoj Izlog',
    metaDescription:
      'Praktični savjeti kako da frizerski saloni prate tačne formule farbanja po klijentu, zalihe preparata i automatske popuste za stalne goste.',
    category: 'Frizer & Barber',
    publishedAt: '2026-12-08T09:00:00Z',
    updatedAt: '2026-12-14T09:00:00Z',
    publishedLabel: '8. decembar 2026',
    readingTime: '4 min čitanja',
    authorName: 'Redakcija Tvoj Izlog',
    authorRole: 'Salon operacije',
    coverImage: '/assets/blog/blog_salon_booking.jpg',
    coverAlt: 'Frizerski salon i organizacija radnog prostora',
    keywords: [
      'formule boja za kosu',
      'lager frizerskog salona',
      'program lojalnosti salon',
      'kartoni klijenata',
    ],
    brziOdgovor:
      'Formule boja i zalihe materijala najpouzdaniije se vode direktno unutar digitalnog kartona klijenta i lagera salona. Svaki kolorista vidi tačan omjer nijansi i hidrogena sa prethodnih dolazaka, sistem upozorava kada količina proizvoda padne ispod minimuma, a stalni klijenti automatski dobijaju popust lojalnosti.',
    kljucneCinjenice: [
      'Sačuvana formula boje sprečava nagađanje čak i kada klijenta preuzme drugi frizer iz tima.',
      'Praćenje lagera u realnom vremenu šalje alarm prije nego što ostanete bez ključne farbe ili šampona.',
      'Pravila programa lojalnosti (npr. popust na svaki 5. dolazak) motivišu klijente da se redovno vraćaju.',
    ],
    sections: [
      {
        heading: 'Kraj papirićima sa formulama i praznim policama pred vikend',
        paragraphs: [
          'Kada se formula zapiše u svesku ili ostane samo u sjećanju jednog frizera, dovoljno je da kolega bude na godišnjem odmoru pa da klijent dobije drugačiji ton. Digitalni karton čuva tačnu bilješku za svaku posjetu.',
          'Paralelno s tim, evidencija zaliha prati potrošnju i troškove materijala kako biste u analitici vidjeli stvarnu neto dobit salona, a ne samo bruto promet.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Mogu li vidjeti koji tretmani donose najveću zaradu?',
        answer:
          'Da. U sekciji Analitika vidite ukupan prihod, rashode materijala, neto dobit i najtraženije usluge po periodima.',
      },
    ],
    relatedLinks: [
      { label: 'Pogledaj Demo kartona i lagera', href: '/demo' },
      { label: 'Pokreni svoj salon', href: '/registracija' },
    ],
  },
  {
    slug: 'spa-i-kozmeticki-saloni-digitalno-zakazivanje-i-recenzije',
    title: 'Digitalizacija kozmetičkih i spa salona: brže zakazivanje tretmana i provjerene recenzije',
    metaTitle: 'Digitalizacija kozmetičkih i spa salona | Tvoj Izlog Blog',
    metaDescription:
      'Kako kozmetički i spa centri organizuju smjene osoblja, pauze, online rezervacije tretmana i javne recenzije koje grade povjerenje.',
    category: 'Kozmetika & Spa',
    publishedAt: '2026-12-09T09:00:00Z',
    updatedAt: '2026-12-14T09:00:00Z',
    publishedLabel: '9. decembar 2026',
    readingTime: '5 min čitanja',
    authorName: 'Redakcija Tvoj Izlog',
    authorRole: 'Beauty & Spa segment',
    coverImage: '/assets/blog/blog_beauty_spa.jpg',
    coverAlt: 'Kozmetički i spa studio sa toplim ambijentalnim osvjetljenjem',
    keywords: [
      'kozmetički salon zakazivanje',
      'spa centar softver',
      'recenzije salona',
      'smjene zaposlenih salon',
    ],
    brziOdgovor:
      'Kozmetički i spa saloni postižu najveću popunjenost kada klijent u istom pregledu vidi cijenu tretmana, trajanje, slobodne termine po kozmetičaru i stvarne recenzije prethodnih gostiju. Uređene smjene i pauze sprečavaju preklapanja, dok portal kupaca olakšava ponovno zakazivanje.',
    kljucneCinjenice: [
      'Posebne smjene i pauze za svakog člana tima obezbjeđuju realan prikaz slobodnih termina.',
      'Klijenti ostavljaju recenzije koje dodatno podižu povjerenje novih posjetilaca na javnom izlogu.',
      'Portal kupaca čuva istoriju tretmana, poene lojalnosti i aktivne rezervacije na jednom mjestu.',
    ],
    sections: [
      {
        heading: 'Mir u kabini za tretmane počinje van kabine',
        paragraphs: [
          'Tokom tretmana lica, masaže ili manikira, mirna atmosfera je dio same usluge. Zvonjava telefona na recepciji remeti iskustvo klijenta.',
          'Kada većina zakazivanja prolazi kroz javni izlog, osoblje ima potpunu koncentraciju na tretman, a novi posjetioci odmah vide profesionalan cjenovnik, galeriju radova i ocjene zadovoljnih klijenata.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Kako klijent može vidjeti sve svoje prošle i buduće termine?',
        answer:
          'Putem klijentskog portala na vašem izlogu ili na stranici /kupac/prijava, gdje ima pregled istorije dolazaka i poena lojalnosti.',
      },
    ],
    relatedLinks: [
      { label: 'Pogledaj Demo za Kozmetika & Spa', href: '/demo' },
      { label: 'Kategorija Kozmetika i spa', href: '/kozmetika' },
    ],
  },
]

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  const clean = slug.trim().toLowerCase()
  return BLOG_POSTS.find((p) => p.slug === clean)
}

export function getFeaturedBlogPosts(limit = 3): BlogPost[] {
  const featured = BLOG_POSTS.filter((p) => p.featured)
  return (featured.length > 0 ? featured : BLOG_POSTS).slice(0, limit)
}
