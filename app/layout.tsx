import type { Metadata, Viewport } from "next";
import { Geist_Mono, Jost } from "next/font/google";
import { Providers } from "./providers";
import { SITE_URL } from "@/lib/site";
import { PODRAZUMEVANA_TEMA } from "@/lib/temaOsnova";
import "./globals.css";
// Next-specifična integracija (usePathname/useSearchParams) - NE patchuje
// history.pushState kao /react, koji je lomio navigaciju u Next 16.
import { Analytics } from '@vercel/analytics/next'
import Script from 'next/script'
import IntroAnimacija from '@/components/IntroAnimacija'

// Cloudflare Web Analytics. Token je javan po prirodi (stoji u HTML-u svakom
// posetiocu, služi samo da se posete pripišu ovom sajtu), pa nije u env-u.
const CF_BEACON_TOKEN = 'c2b0ed64199a468695dc0626fe29e089'

// `subsets` bira šta se preload-uje (fajlovi za sve podskupove su ugrađeni
// svakako). latin-ext nosi č, ć, š, ž, đ: bez preload-a bi ta slova pri prvom
// učitavanju kratko trepnula u rezervnom fontu.
const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// `cover`: stranica se crta preko celog ekrana, i ispod statusne trake i
// trake sa adresom na iPhone-u. Bez toga Safari te pojaseve boji ravnom bojom,
// pa pozadina (body::before) deluje odsečeno gore i dole. Da sadržaj ne bi
// otišao ispod njih, body ima padding po safe-area-inset-* (globals.css).
export const viewport: Viewport = {
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Title je najjači pojedinačni signal na strani, pa uz brend nosi upite koje
  // studenti stvarno kucaju (Search Console: "fon raspored nastave", "raspored
  // ispita fon", "fon raspored kolokvijuma"). Isti je tekst kao podnaslov na
  // početnoj. "nastava", a ne "časovi" - ovo je fakultet, i tako piše svuda.
  // Ime na home screen-u NE zavisi od ovoga - njega diktiraju `appleWebApp.title`
  // (iOS) i `name`/`short_name` iz app/manifest.ts (Android), koji ostaju kratki.
  title: "FON Raspored - raspored nastave, ispita i kolokvijuma",
  description:
    "Lični raspored nastave po grupi, raspored ispita i kolokvijuma za FON. Unesi prezime i dobij svoj raspored, ispitne rokove i obaveštenja.",
  // Izričito govori pretraživaču koja je prava adresa stranice. Bez ovoga isti
  // sadržaj na `.vercel.app` i na fonraspored.rs izgleda kao dva sajta, pa se
  // signali (posete, linkovi) dele između njih umesto da se sabiraju.
  alternates: {
    canonical: '/',
  },
  // Nema `icons` ovde: favicon.ico, icon.svg i apple-icon.png u app/ Next sam
  // pretvara u <link> tagove (sa hash-om), pa bi svaka ikonica ovde bila dupla.
  appleWebApp: {
    capable: true,
    title: 'FON Raspored',
    statusBarStyle: 'default',
  },
  openGraph: {
    title: 'FON Raspored',
    description: 'Unesi prezime i dobij lični raspored nastave',
    url: SITE_URL,
    siteName: 'FON Raspored',
    images: [{ url: '/linkPic.png', width: 1536, height: 1024, alt: 'FON Raspored' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FON Raspored',
    description: 'Unesi prezime i dobij lični raspored nastave',
    images: ['/linkPic.png'],
  },
}

// Strukturisani podaci (schema.org). Vidljivom sadržaju ne dodaje ništa -
// mašinama kaže ono što se iz dve rečenice teksta ne da zaključiti: da je ovo
// besplatna web aplikacija, na srpskom, za studente, i o kom fakultetu je reč.
//
// `about` (a ne `publisher`/`provider`) je namerno: aplikacija je O FON-u,
// nije FON-ova. Suprotno bi bilo lažno predstavljanje institucije.
//
// `WebSite` je tu zbog jedne konkretne stvari: Google iz njega čita "site name"
// pa u rezultatima pretrage umesto golog domena piše FON Raspored.
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: 'FON Raspored',
      alternateName: 'fonraspored.rs',
      inLanguage: 'sr-RS',
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE_URL}/#app`,
      name: 'FON Raspored',
      url: SITE_URL,
      applicationCategory: 'EducationalApplication',
      // PWA - radi u svakom modernom browseru, instalira se na telefon.
      operatingSystem: 'Web, Android, iOS',
      inLanguage: 'sr-RS',
      description:
        'Lični raspored nastave, ispitni rokovi i kolokvijumi za studente ' +
        'Fakulteta organizacionih nauka u Beogradu. Student izabere godinu, ' +
        'smer i predmete, pa dobije samo svoje termine.',
      isAccessibleForFree: true,
      // Google traži `offers` da bi besplatnu aplikaciju i prikazao kao besplatnu.
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'RSD' },
      featureList: [
        'Raspored nastave po godini, smeru i grupi',
        'Ispitni rokovi i kolokvijumi',
        'Izvoz u kalendar (ICS)',
        'Podsetnici za prijavu ispita',
        'Deljenje rasporeda linkom',
      ],
      audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
      about: {
        '@type': 'CollegeOrUniversity',
        name: 'Fakultet organizacionih nauka',
        alternateName: 'FON',
        url: 'https://fon.bg.ac.rs',
        parentOrganization: {
          '@type': 'CollegeOrUniversity',
          name: 'Univerzitet u Beogradu',
        },
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Beograd',
          addressCountry: 'RS',
        },
      },
      author: {
        '@type': 'Person',
        name: 'dukanx',
        url: 'https://github.com/dukanx',
      },
    },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="sr"
      className={`${jost.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {/* Postavi temu PRE prvog iscrtavanja. Bez ovoga se `dark` klasa dodaje
            tek u useEffect-u (providers.tsx), pa svaki pun reload bljesne belo.
            Offline je to posebno vidljivo jer tada svaka navigacija postaje
            hard reload (RSC fetch padne -> Next radi MPA navigaciju).
            Mora da preslikava primeniTemu() iz lib/theme.ts (CSS tamu vozi
            isključivo `.dark` klasa). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('fon_theme')||'${PODRAZUMEVANA_TEMA}';if(t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`,
          }}
        />
        {/* Sesija (sessionStorage) je prazna u svakom novom prozoru, a strane je
            čitaju direktno. Notifikacija ili sačuvan link otvara /rokovi ili
            /raspored bez prolaska kroz početnu, koja inače prepisuje sačuvanu
            grupu u sesiju, pa su Rokovi pisali "Prvo izaberi grupu". Ovde se to
            radi pre svega, za svaku stranu. Ključevi su session.* i saved.* iz
            lib/storage.ts (isto prepisivanje radi i app/page.tsx). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=sessionStorage,l=localStorage;if(!s.getItem('fon_group')&&l.getItem('fon_saved_group')&&l.getItem('fon_saved_year'))['group','year','program','lastName','semester'].forEach(function(k){var v=l.getItem('fon_saved_'+k);if(v)s.setItem('fon_'+k,v)})}catch(e){}`,
          }}
        />
        {/* Ista tehnika, drugi problem: `/` je prerenderovana kao onboarding, pa
            se korisniku koji već ima identitet onboarding iscrta i tek onda
            zameni Rasporedom/Rokovima (preusmerenje čeka hidraciju). Ovde
            sinhrono, pre prvog iscrtavanja, utvrđujemo da preusmerenje sledi i
            sakrivamo onboarding - vidi se samo pozadina.
            Uslov mora da preslikava app/page.tsx (session pa saved identitet, uz
            izuzetak za ?edit=1); on je i taj koji skida klasu. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(location.pathname==='/'&&new URLSearchParams(location.search).get('edit')!=='1'&&(sessionStorage.getItem('fon_group')||(localStorage.getItem('fon_saved_group')&&localStorage.getItem('fon_saved_year'))))document.documentElement.classList.add('fon-booting')}catch(e){}`,
          }}
        />
        {/* Splash animacija ide samo pri prvoj poseti, i nikad kad je uključeno
            "smanji pokrete". Inače se sakriva pre prvog iscrtavanja, da ne
            bljesne dok IntroAnimacija ne utvrdi isto (ključ: app.uvodViden).
            Kad će se prikazati (telefon), dobija se fon-uvod-u-toku: mali logo
            i naslov na početnoj čekaju da veliki logo sleti na njihovo mesto.
            Instalirana aplikacija posle prve posete pri svakom hladnom startu
            (iOS je ugasio proces, pa je sessionStorage prazan) dobija
            fon-uvod-kratak: samo se kalendar pojavi i nestane, oko 0,6 s. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var h=document.documentElement,m=function(q){return matchMedia(q).matches},viden=localStorage.getItem('fon_uvod_viden')==='1',pokrenuta=sessionStorage.getItem('fon_pokrenuta')==='1',pwa=m('(display-mode: standalone)')||navigator.standalone===true,uzak=m('(max-width: 1023px)');sessionStorage.setItem('fon_pokrenuta','1');if(m('(prefers-reduced-motion: reduce)'))h.classList.add('fon-bez-uvoda');else if(!viden){if(uzak)h.classList.add('fon-uvod-u-toku')}else if(pwa&&!pokrenuta&&uzak)h.classList.add('fon-uvod-kratak');else h.classList.add('fon-bez-uvoda')}catch(e){}`,
          }}
        />
        {/* Zamena `<` unicode escape-om: JSON.stringify ne beži HTML, pa bi
            zatvarajući script tag u nekom stringu prekinuo ovaj blok.
            Preporuka iz next/dist/docs/01-app/02-guides/json-ld.md. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
        <Providers>
          {children}
        </Providers>
        <IntroAnimacija />
        {/* Web Analytics je ugašen u Vercel dashboard-u (Hobby limit), pa bi
            skript samo dobijao 404. Pali se sa NEXT_PUBLIC_ENABLE_ANALYTICS=true
            (v. .env.example). */}
        {process.env.NEXT_PUBLIC_ENABLE_ANALYTICS === 'true' && <Analytics />}
        {/* Cloudflare Web Analytics: besplatan, bez kolačića, a beacon ide
            Cloudflare-u, pa ne troši Vercel CDN zahteve. Promene ruta
            (pushState) hvata sam. */}
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          strategy="afterInteractive"
          data-cf-beacon={JSON.stringify({ token: CF_BEACON_TOKEN })}
        />
      </body>
    </html>
  );
}
