export type HowToStepItem = {
  step: string
  name: string
  text: string
  durationNote: string
}

export type LandingFaqItem = {
  q: string
  a: string
}

export const HOW_TO_STEPS: HowToStepItem[] = [
  {
    step: '01',
    name: 'Registruj svoj izlog za 60 sekundi',
    text: 'Izaberi djelatnost (frizer, kozmetika, grumer ili veterinar) i unesi naziv biznisa kako bi dobio vlastitu javnu adresu na tvojizlog.app.',
    durationNote: '1 min',
  },
  {
    step: '02',
    name: 'Dodaj usluge, cijene i smjene tima',
    text: 'Podesi trajanje tretmana, radno vrijeme, pauze osoblja i artikle na lageru — sve prilagođeno tvojoj struci bez suvišnih polja.',
    durationNote: '2 min',
  },
  {
    step: '03',
    name: 'Podijeli QR kod i link izloga',
    text: 'Preuzmi gotov QR kod za izlog ili pult i dodaj link tvojizlog.app/tvoj-naziv na Instagram, Google profil i Viber poruke.',
    durationNote: '1 min',
  },
  {
    step: '04',
    name: 'Primaj rezervacije 24/7 bez poziva',
    text: 'Klijenti sami biraju slobodan termin i radnika, a sistem automatski šalje podsjetnike 24h i 1h prije dolaska.',
    durationNote: 'Automatski',
  },
]

export const LANDING_FAQS: LandingFaqItem[] = [
  {
    q: 'Koliko vremena je potrebno za postavljanje digitalnog izloga?',
    a: 'Postavljanje traje oko 5 minuta i ne zahtijeva nikakvo tehničko znanje. Uneseš naziv, djelatnost, usluge i radno vrijeme, a sistem odmah kreira tvoju javnu stranicu i QR kod.',
  },
  {
    q: 'Šta dobijaju frizeri, kozmetički saloni, grumeri i veterinari?',
    a: 'Svaka od 4 djelatnosti dobija namjenske module: formule boja za frizere, pregled smjena i pauza za kozmetičke i spa salone, kartone ljubimaca sa kilažom i napomenama za grumere, te kartone pacijenata, vakcinacija i alergija za veterinare.',
  },
  {
    q: 'Kako klijenti zakazuju termine i da li moraju instalirati aplikaciju?',
    a: 'Ne moraju instalirati ništa. Skeniraju QR kod u lokalu ili otvore tvoj link u pregledaču na telefonu, izaberu uslugu, radnika i slobodan termin za manje od 30 sekundi.',
  },
  {
    q: 'Kako Tvoj Izlog smanjuje zaboravljene termine (no-show)?',
    a: 'Sistem automatski šalje email i web push podsjetnike 24 sata i 1 sat prije termina, a uz lokalnu crnu listu svaka radnja može ograničiti zakazivanje klijentima koji učestalo ne dolaze.',
  },
  {
    q: 'Koliko košta Tvoj Izlog i postoji li probni period?',
    a: 'Prve 2 sedmice (14 dana) korištenja su potpuno besplatne bez unosa bankovne kartice. Nakon toga biraš Mjesečni paket od 29,99€ ili Godišnji paket od 299€ sa uštedom od 61€ godišnje.',
  },
  {
    q: 'Šta se dešava ako otkažem pretplatu i gdje se čuvaju podaci?',
    a: 'Možeš otkazati bilo kada jednim klikom bez ugovorne obaveze. Podaci klijenata i ljubimaca čuvaju se izolovano po svakom pojedinačnom salonu ili ambulanti i nikada se ne dijele sa drugim poslovnim subjektima.',
  },
]
