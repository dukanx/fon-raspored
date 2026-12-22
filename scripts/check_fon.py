import json
import os
import re
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup

from merge_rok import _subject_key

PAGES = {
    'kolokvijum': 'https://oas.fon.bg.ac.rs/raspored-kolokvijuma/',
    'ispit':      'https://oas.fon.bg.ac.rs/raspored-ispita/',
}

# Dokumenti koje FON može da objavi, a scraper ne čita (PDF i .docx čita).
NECITLJIV_RE = re.compile(r'\.(doc|xls|xlsx|odt|ods|rtf)$', re.IGNORECASE)


def stara_akreditacija(href, tekst_linka):
    """Raspored za staru akreditaciju (2014 i ranije), koji aplikacija ne prati.
    FON to nekad stavi samo u tekst linka, ne i u ime fajla: dodatni rok za
    decembar 2026 je "Први додатни испитни рок (акредитација 2014 и раније)",
    a fajl Raspored-dodatnog-roka-decembar-2026-...pdf, pa je ranije bio čitan
    kao običan rok i padao ("nije prepoznat tip PDF-a")."""
    return '2014' in href or '2014' in (tekst_linka or '')


def verzija(odgovor):
    """Oznaka verzije fajla iz zaglavlja odgovora (None ako je server ne šalje)."""
    return odgovor.headers.get('Last-Modified') or odgovor.headers.get('ETag')

SCRIPTS_DIR = Path(__file__).parent
KNOWN_FILE  = SCRIPTS_DIR / 'known_pdfs.json'
# Last-Modified (ili ETag) svakog poznatog fajla. WordPress ume da zameni fajl
# pod istom adresom, pa bi bez ovoga izmenjen raspored ostao nepročitan.
VERZIJE_FILE = SCRIPTS_DIR / 'known_versions.json'
ROKOVI_FILE = SCRIPTS_DIR.parent / 'public' / 'data' / 'rokovi.json'
MERGE_SCRIPT = SCRIPTS_DIR / 'merge_rok.py'
# Spisak novih rokova koje send_push.mjs šalje kao notifikacije (efemerno u CI-ju).
PENDING_NOTIFY_FILE = SCRIPTS_DIR / 'pending_notify.json'
# PDF-ovi koji su skinuti, a nisu pročitani. check-fon.yml za svaki otvara
# GitHub issue: takav PDF se pokušava svaki dan i bez ovoga pada tiho
# (septembarski 2025/26 je danima padao zbog greške u kucanju u naslovu).
GRESKE_FILE = SCRIPTS_DIR / 'greske_citanja.json'
# Zadrži rokove kojima je makar jedan termin u poslednjih BUFFER_DANA (ili u budućnosti).
BUFFER_DANA = 30


# Meseci iz naziva roka ("Februarski ispit" -> {2}, dodatni rok
# "Novembarsko-decembarski" -> {11, 12}). Kolokvijumi ("Prvi zimski
# kolokvijum") nemaju mesec u nazivu i ne proveravaju se ovako.
MESECI = [
    ('januar', 1), ('februar', 2), ('mart', 3), ('april', 4), ('maj', 5),
    ('jun', 6), ('jul', 7), ('avgust', 8), ('septemb', 9), ('oktob', 10),
    ('novemb', 11), ('decemb', 12),
]


def meseci_iz_naziva(naziv):
    meseci = set()
    for rec in re.findall(r'[a-zšđčćž]+', (naziv or '').lower()):
        for koren, mesec in MESECI:
            if rec.startswith(koren):
                meseci.add(mesec)
    return meseci


def dozvoljeni_meseci(meseci):
    """Meseci iz naziva i mesec pre svakog od njih.

    Ispitni rok se održava pre ili na početku meseca po kom se zove: oktobarski
    2026 je ceo u septembru (u oktobru kreće nova školska godina), a septembarski
    je većinom u avgustu."""
    return set(meseci) | {(m - 2) % 12 + 1 for m in meseci}


def problem_sa_datumima(rok):
    """Razlog da se rok ne objavi, ili None ako je u redu.

    14.12.2026: februarski PDF je pročitan kao "Januarski", pa je push otišao
    sa januarskim nazivom i februarskim datumima. Ako je bar pola termina van
    meseca iz naziva i meseca pre njega, naziv ili datumi su pogrešno pročitani."""
    meseci = meseci_iz_naziva(rok.get('rok'))
    datumi = [e['date'] for e in rok.get('entries', []) if e.get('date')]
    if not meseci or not datumi:
        return None
    dozvoljeni = dozvoljeni_meseci(meseci)
    u_mesecu = sum(1 for d in datumi if int(d[5:7]) in dozvoljeni)
    if u_mesecu * 2 < len(datumi):
        nadjeni = sorted({d[:7] for d in datumi})
        return (f"rok '{rok.get('rok')}' je po nazivu za mesec {', '.join(map(str, sorted(meseci)))} "
                f"(dozvoljeno i mesec pre: {', '.join(map(str, sorted(dozvoljeni)))}), "
                f"a samo {u_mesecu} od {len(datumi)} termina je u tim mesecima ({', '.join(nadjeni)})")
    return None


def promenjeni_rokovi(pre_spajanja, putanja):
    """Rokovi iz rokovi.json koji su novi ili drugačiji nego pre spajanja."""
    try:
        posle = json.loads(putanja.read_text(encoding='utf-8'))
    except Exception:
        return []
    pre = json.loads(pre_spajanja) if pre_spajanja else []
    return [r for r in posle if r not in pre]


# --- Šta javiti kad rok stigne (nov, izmenjen ili isti) ----------------------
# Odluka se donosi po terminima u rokovi.json, ne po fajlu: FON ispravku nekad
# okači pod novim imenom fajla (PrviZimskiKolokvijum-2026-27-ver2.docx), a
# nekad zameni fajl pod istom adresom. Ranije je nov fajl uvek slao "Raspored
# ispita" kao prvi put (izgledalo kao bag), a zamenjen nije slao ništa ni kad
# su termini stvarno promenjeni.

# Ako izmenjen rok ima manje od ove polovine termina koje je imao, fajl je
# verovatno nepotpun ili pogrešno pročitan, pa se ne objavljuje.
NAJMANJE_OD_STAROG = 0.5


def kljuc_predmeta(naziv):
    """Ključ kojim merge_rok spaja predmete: 'Matematika  3' i 'Matematika3'
    su isti predmet, pa razlika samo u razmacima nije izmena."""
    return _subject_key(naziv or '')


def _termin(e):
    """Termin bez naziva predmeta, sa salama u stalnom redu, za poređenje."""
    t = {k: v for k, v in e.items() if k != 'subject'}
    if isinstance(t.get('rooms'), list):
        t['rooms'] = sorted(t['rooms'])
    if isinstance(t.get('note'), str):
        t['note'] = t['note'].strip()
    return json.dumps(t, sort_keys=True, ensure_ascii=False)


def _po_predmetu(rok):
    """{ključ predmeta: (naziv, sortirani termini)}"""
    out = {}
    for e in rok.get('entries', []):
        k = kljuc_predmeta(e.get('subject'))
        naziv, termini = out.get(k, (e.get('subject'), []))
        out[k] = (naziv, termini + [_termin(e)])
    return {k: (n, sorted(t)) for k, (n, t) in out.items()}


def izmena_roka(stari, novi):
    """Šta se promenilo između dve verzije istog roka.

    {'predmeti': [nazivi čiji su termini promenjeni, dodati ili uklonjeni],
     'prijava': da li je promenjen datum prijave}, ili None kad je sve isto.
    Prijava se računa kao promenjena samo kad nova verzija ima datume prijave:
    ako ih parser ovaj put nije pročitao, to nije vest za studente."""
    s, n = _po_predmetu(stari), _po_predmetu(novi)
    predmeti = sorted(
        (n.get(k) or s.get(k))[0]
        for k in s.keys() | n.keys()
        if s.get(k, (None, []))[1] != n.get(k, (None, []))[1]
    )
    nova_prijava = novi.get('prijava_datumi') or []
    prijava = bool(nova_prijava) and nova_prijava != (stari.get('prijava_datumi') or [])
    if not predmeti and not prijava:
        return None
    return {'predmeti': predmeti, 'prijava': prijava}


def _stari_rok(pre, rok):
    """Verzija istog roka pre spajanja (merge_rok čuva naziv iz JSON-a)."""
    return next((r for r in pre if r.get('tip') == rok.get('tip') and r.get('rok') == rok.get('rok')), None)


def sta_javiti(pre_spajanja, putanja):
    """Notifikacije za rok koji je ovaj fajl upisao: nov rok -> {'rok', 'tip'}
    (kao ranije), izmenjen -> isto plus 'izmena', a isti termini -> ništa."""
    pre = json.loads(pre_spajanja) if pre_spajanja else []
    out = []
    for r in promenjeni_rokovi(pre_spajanja, putanja):
        stari = _stari_rok(pre, r)
        if stari is None:
            out.append({'rok': r['rok'], 'tip': r['tip']})
            continue
        izmena = izmena_roka(stari, r)
        if izmena:
            out.append({'rok': r['rok'], 'tip': r['tip'], 'izmena': izmena})
    return out


def smanjeni_rokovi(pre_spajanja, putanja):
    """Razlozi za zaustavljanje kad izmenjen rok izgubi više od polovine termina.
    merge_rok zamenjuje ceo rok novim fajlom, pa bi nepotpun fajl obrisao
    ostale termine i poslao "Izmenjen" za predmete kojih više nema."""
    pre = json.loads(pre_spajanja) if pre_spajanja else []
    razlozi = []
    for r in promenjeni_rokovi(pre_spajanja, putanja):
        stari = _stari_rok(pre, r)
        if not stari:
            continue
        bilo, sada = len(stari.get('entries', [])), len(r.get('entries', []))
        if bilo and sada < bilo * NAJMANJE_OD_STAROG:
            razlozi.append(f"rok '{r['rok']}' je imao {bilo} termina, a nova verzija ima {sada}, "
                           'verovatno je fajl nepotpun ili pogrešno pročitan')
    return razlozi


def set_commit_msg(msg):
    github_env = os.environ.get('GITHUB_ENV')
    if github_env:
        with open(github_env, 'a') as f:
            f.write(f'COMMIT_MSG={msg}\n')
    else:
        print(f'Commit msg: {msg}')


def prune_rokovi():
    """Izbaci stare rokove (svi termini stariji od danas - BUFFER_DANA) i prazne rokove.
    Vraća listu imena obrisanih rokova."""
    if not ROKOVI_FILE.exists():
        return []
    data = json.loads(ROKOVI_FILE.read_text(encoding='utf-8'))
    cutoff = (date.today() - timedelta(days=BUFFER_DANA)).isoformat()
    kept, removed = [], []
    for r in data:
        dates = [e['date'] for e in r.get('entries', []) if e.get('date')]
        if not dates or max(dates) < cutoff:
            removed.append(r.get('rok', '?'))
        else:
            kept.append(r)
    if removed:
        ROKOVI_FILE.write_text(json.dumps(kept, indent=2, ensure_ascii=False), encoding='utf-8')
    return removed


def main():
    known = json.loads(KNOWN_FILE.read_text(encoding='utf-8')) if KNOWN_FILE.exists() else []
    new_known = list(known)
    verzije = json.loads(VERZIJE_FILE.read_text(encoding='utf-8')) if VERZIJE_FILE.exists() else {}
    nove_verzije = dict(verzije)

    new_pdfs = 0
    total_entries = 0
    new_roks = []
    novi_fajlovi = set()  # (naziv roka, tip) novih fajlova u ovom prolazu
    errors = []
    greske = []  # nepročitani PDF-ovi -> GRESKE_FILE
    GRESKE_FILE.unlink(missing_ok=True)
    # Za razlikovanje "nema ničeg novog" (uredno) od "sajt se promenio" (kvar).
    stranica_ok = 0
    pdf_linkova = 0

    for tip, url in PAGES.items():
        print(f'Checking {url}...')
        try:
            resp = requests.get(url, timeout=15)
            resp.raise_for_status()
        except Exception as e:
            print(f'  GREŠKA pri dohvatanju stranice: {e}')
            continue

        stranica_ok += 1
        soup = BeautifulSoup(resp.text, 'html.parser')

        for a in soup.find_all('a', href=True):
            # Pun URL (i relativan link), a tip po putanji, bez ?parametara.
            href = urljoin(url, a['href'].strip())
            putanja = urlparse(href).path.lower()
            # Word (.docx) je isto: kolokvijume za zimski 2026/27 FON je objavio
            # samo tako, a scraper ih je danima preskakao jer je gledao samo PDF.
            # Dokument u formatu koji ne čitamo ide u issue, da ne bi opet prošlo tiho.
            if NECITLJIV_RE.search(putanja):
                if href not in known:
                    print(f'  NEPODRŽAN FORMAT: {href}')
                    greske.append({'pdf': href.split('/')[-1], 'url': href, 'razlog': 'format koji scraper ne ume da pročita'})
                continue
            if not putanja.endswith(('.pdf', '.docx')):
                continue
            # Broji se SVAKI link na raspored, ne samo nov. Ako ovih odjednom nema,
            # a ranije ih je bilo, promenio se sajt - v. proveru posle petlje.
            pdf_linkova += 1
            # Aplikacija prati aktuelni program (akreditacija 2022); ispiti po staroj
            # akreditaciji 2014 dolaze kao zaseban PDF i preskaču se. Kolokvijumi nemaju
            # podelu po akreditaciji (nema tokena '2014'), pa ostaju.
            if stara_akreditacija(href, a.get_text()):
                if href not in known:
                    print(f'  Preskačem (akreditacija 2014): {href}')
                continue

            izmenjen = False
            if href in known:
                # Poznat fajl: čita se ponovo samo ako ga je FON zamenio pod istom adresom.
                try:
                    sada = verzija(requests.head(href, timeout=15, allow_redirects=True))
                except Exception:
                    continue
                if not sada or verzije.get(href) == sada:
                    continue
                if href not in verzije:
                    nove_verzije[href] = sada  # prvi put: samo zapamti, bez ponovnog čitanja
                    continue
                izmenjen = True
                print(f'  IZMENJEN (ista adresa, nov fajl): {href}')
            else:
                print(f'  NOVO: {href}')

            pdf_name = href.split('/')[-1]
            pdf_path = Path(f'/tmp/{pdf_name}')

            try:
                odgovor = requests.get(href, timeout=30)
                odgovor.raise_for_status()
                pdf_path.write_bytes(odgovor.content)
            except Exception as e:
                print(f'  GREŠKA pri preuzimanju: {e}')
                errors.append(href)
                continue

            # merge_rok piše direktno u rokovi.json. Stanje pre spajanja se
            # pamti da bi sumnjiv rezultat mogao da se vrati (v. "Zaustavi" niže).
            pre_spajanja = ROKOVI_FILE.read_bytes() if ROKOVI_FILE.exists() else None
            result = subprocess.run(
                [sys.executable, str(MERGE_SCRIPT), str(pdf_path), '--rokovi', str(ROKOVI_FILE)],
                capture_output=True, text=True
            )

            if result.returncode != 0:
                # merge_rok deo grešaka piše na stdout ("nije prepoznat tip PDF-a").
                izlaz = (result.stdout + result.stderr).strip()
                print(f'  GREŠKA u merge_rok.py:\n{izlaz}')
                errors.append(href)
                greske.append({'pdf': pdf_name, 'url': href, 'razlog': '\n'.join(izlaz.splitlines()[-8:])})
                continue

            print(result.stderr.strip())

            # "Gotovo: N unosa u 'rok name'."
            rok_name = None
            count = 0
            for line in result.stdout.splitlines():
                if line.startswith('Gotovo:'):
                    try:
                        count = int(line.split(':')[1].strip().split()[0])
                    except Exception:
                        pass
                    if "'" in line:
                        rok_name = line.split("'")[1]

            if count == 0:
                # Parser nije izvukao ni jedan unos - PDF se ne beleži kao poznat
                # da bi bio pokušan ponovo pri sledećem pokretanju.
                print(f'  UPOZORENJE: 0 unosa iz {pdf_name} - neće biti ubeležen kao poznat (retry sledeći put).')
                errors.append(href)
                greske.append({'pdf': pdf_name, 'url': href, 'razlog': 'parser nije izvukao nijedan termin'})
                continue

            # --- Zaustavi sumnjiv rezultat pre objave i notifikacije -------------
            # Ranije su ovi slučajevi samo otvarali issue, a podaci i push su ipak
            # išli (14.12.2026: "Januarski i januarski" za februarski rok, 353
            # korisnika). Sada se rokovi.json vraća na stanje pre ovog fajla, fajl
            # se ne beleži kao poznat (ponovo se pokušava pri sledećem pokretanju),
            # nema notifikacije, a razlog ide u issue.
            stop = []
            neprocitani = [l.removeprefix('NEPROČITAN RED: ') for l in result.stdout.splitlines() if l.startswith('NEPROČITAN RED: ')]
            if neprocitani:
                stop.append(f'{len(neprocitani)} redova tabele nije pročitano:\n' + '\n'.join(neprocitani[:20]))
            # Dva nova fajla sa istim nazivom roka: merge_rok bi drugim pregazio
            # termine prvog (decembar 2026: februarski je pročitan kao januarski).
            if not izmenjen and (rok_name or pdf_name, tip) in novi_fajlovi:
                stop.append(f"isti naziv roka '{rok_name}' kao drugi nov fajl u ovom prolazu, "
                            'pa bi termini prethodnog bili pregaženi')
            stop.extend(smanjeni_rokovi(pre_spajanja, ROKOVI_FILE))
            # Proverava se rok koji je ovaj fajl dodao ili promenio (merge_rok
            # zadržava stari naziv iz JSON-a, pa se ne traži po rok_name).
            for r in promenjeni_rokovi(pre_spajanja, ROKOVI_FILE):
                razlog = problem_sa_datumima(r)
                if razlog:
                    stop.append(razlog)
            # Druga provera (Gemini čita isti PDF) samo za ispitne PDF-ove i samo
            # kad je sve gore prošlo. Kolokvijumi i Word još nisu testirani sa njim.
            # Upoređuje se sirov izlaz parsera, pre kanonizacije naziva u merge_rok.
            if not stop and tip == 'ispit' and pdf_name.lower().endswith('.pdf'):
                import fon_exam_parser
                import llm_provera
                # Datumi prijave i reklamacije kako ih je parser upisao u rok
                # (od prijave zavise podsetnici koji idu svima).
                upisan = next(iter(promenjeni_rokovi(pre_spajanja, ROKOVI_FILE)), None)
                zaglavlje = None if upisan is None else {
                    'prijava_datumi': upisan.get('prijava_datumi') or [],
                    'reklamacija_datum': upisan.get('reklamacija_datum'),
                }
                razlike = llm_provera.proveri_ispit(pdf_path, lambda: fon_exam_parser.parse_ispit(str(pdf_path)),
                                                    zaglavlje_parsera=zaglavlje)
                if razlike:
                    stop.append('\n'.join(razlike))
            if stop:
                if pre_spajanja is None:
                    ROKOVI_FILE.unlink(missing_ok=True)
                else:
                    ROKOVI_FILE.write_bytes(pre_spajanja)
                print('  ZAUSTAVLJENO (nije objavljeno ni poslato): ' + ' | '.join(x.splitlines()[0] for x in stop))
                errors.append(href)
                greske.append({'pdf': pdf_name, 'url': href,
                               'razlog': 'Zaustavljeno: termini nisu objavljeni i notifikacija nije poslata.\n'
                                         + '\n'.join(stop)})
                continue

            total_entries += count
            if verzija(odgovor):
                nove_verzije[href] = verzija(odgovor)
            new_pdfs += 1
            # Nov rok, izmenjeni termini ili ništa, po onome što je fajl upisao
            # (v. sta_javiti), bez obzira na to da li je fajl nov ili zamenjen.
            new_roks.extend(sta_javiti(pre_spajanja, ROKOVI_FILE))
            if izmenjen:
                continue
            novi_fajlovi.add((rok_name or pdf_name, tip))
            new_known.append(href)

    # --- Da otkaz ne bi prošao kao uredan prolaz -------------------------------
    # Bez ovoga oba kvara ispod završe kao zelen GitHub Actions run sa porukom
    # "Nema novih PDF-ova.", identičnom onoj koju daje i uredan prolaz. Nenulti
    # izlaz obara workflow, a GitHub na pao zakazani workflow šalje mejl - to je
    # ceo mehanizam uzbune.
    kvar = None
    if stranica_ok == 0:
        kvar = 'nijedna stranica sa FON-a nije dohvaćena'
    elif pdf_linkova == 0 and known:
        kvar = (f'nula PDF linkova na {stranica_ok} dohvaćenoj/ih stranici/a, '
                f'a ranije ih je bilo {len(known)} - verovatno je promenjen sajt')
    if kvar:
        print(f'\nGREŠKA: {kvar}.')
        print('Ništa nije upisano. Proveri da li su se stranice FON-a promenile:')
        for url in PAGES.values():
            print(f'  {url}')
        sys.exit(1)

    if new_known != known:
        KNOWN_FILE.write_text(json.dumps(new_known, indent=2, ensure_ascii=False), encoding='utf-8')
    if nove_verzije != verzije:
        VERZIJE_FILE.write_text(json.dumps(nove_verzije, indent=2, ensure_ascii=False, sort_keys=True), encoding='utf-8')

    if errors:
        print(f'\nGreške ({len(errors)}): {", ".join(errors)}')
    if greske:
        GRESKE_FILE.write_text(json.dumps(greske, indent=2, ensure_ascii=False), encoding='utf-8')

    # Čišćenje starih/praznih rokova radi se uvek (i kad nema novih PDF-ova).
    pruned = prune_rokovi()
    if pruned:
        print(f'Obrisano {len(pruned)} starih/praznih rokova: {", ".join(pruned)}')

    if new_pdfs == 0:
        if pruned:
            set_commit_msg(f'auto: očišćeno {len(pruned)} starih rokova')
        elif nove_verzije != verzije:
            set_commit_msg('auto: zapamćene verzije fajlova sa FON-a')
        print('Nema novih ni izmenjenih fajlova.')
        return

    # Zapiši nove i izmenjene rokove da ih send_push.mjs pošalje kao
    # notifikacije (rok sa istim terminima se ne zapisuje, v. sta_javiti).
    if new_roks:
        PENDING_NOTIFY_FILE.write_text(
            json.dumps(new_roks, indent=2, ensure_ascii=False), encoding='utf-8'
        )

    commit_msg = f'auto: rokovi sa FON-a ({new_pdfs} fajl{"" if new_pdfs == 1 else "a"}, {total_entries} unosa)'
    if not new_roks:
        commit_msg += ' (termini isti, bez notifikacije)'
    if pruned:
        commit_msg += f' (+ očišćeno {len(pruned)} starih)'
    set_commit_msg(commit_msg)


if __name__ == '__main__':
    main()
