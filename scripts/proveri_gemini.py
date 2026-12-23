"""Gemini provera ispitnog roka na svom računaru, jednom komandom.

Radi isto što i check_fon.py pre objave (v. llm_provera.py): Gemini pročita
PDF, pa se njegovi termini i datumi prijave i reklamacije porede sa parserom.
Ništa ne objavljuje, ne menja rokovi.json i ne šalje notifikacije.

    python scripts/proveri_gemini.py                 # poslednja dva ispitna PDF-a iz known_pdfs.json
    python scripts/proveri_gemini.py <pdf ili url> ...

Ključ se čita iz GEMINI_API_KEY; ako nije podešen, skripta ga traži (ne vidi
se dok se kuca i ne upisuje se nigde).

Izlazni kod: 0 sve prošlo, 1 bar jedan STOP, 2 provera nije urađena.
"""
import getpass
import json
import os
import sys
import tempfile
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))

KNOWN_PDFS = SCRIPTS / 'known_pdfs.json'


def poslednji_ispitni(n=2):
    """Poslednjih n ispitnih PDF-ova koje je scraper video (redosled iz known_pdfs.json)."""
    linkovi = json.loads(KNOWN_PDFS.read_text(encoding='utf-8'))
    ispitni = [u for u in linkovi if u.lower().endswith('.pdf') and 'ispit' in u.lower()]
    return ispitni[-n:]


def do_fajla(izvor, folder):
    """Lokalna putanja: URL se skida u folder, putanja ostaje kakva je."""
    if not izvor.startswith(('http://', 'https://')):
        return izvor
    import requests
    putanja = Path(folder) / izvor.rsplit('/', 1)[-1]
    odgovor = requests.get(izvor, timeout=60)
    odgovor.raise_for_status()
    putanja.write_bytes(odgovor.content)
    return str(putanja)


def proveri(pdf, poziv=None):
    """'PROŠLO', 'STOP' ili 'NIJE URAĐENO' za jedan PDF, uz ispis razlika."""
    import fon_exam_parser
    import llm_provera
    import parse_rok
    meta = parse_rok.detect_and_parse(parse_rok.extract_text(pdf))
    print(f"\n== {Path(pdf).name}")
    print(f"   {meta['rok']}, prijava {meta['prijava_datumi']}, reklamacija {meta['reklamacija_datum']}")
    if meta['tip'] != 'ispit':
        print('   NIJE URAĐENO: nije ispitni rok (Gemini proverava samo ispitne PDF-ove)')
        return 'NIJE URAĐENO'
    razlike = llm_provera.proveri_ispit(
        pdf, lambda: fon_exam_parser.parse_ispit(pdf), poziv=poziv,
        zaglavlje_parsera={'prijava_datumi': meta['prijava_datumi'],
                           'reklamacija_datum': meta['reklamacija_datum']})
    if razlike is None:
        print('   NIJE URAĐENO')
        return 'NIJE URAĐENO'
    if razlike:
        print('   STOP (check-fon ovo ne bi objavio ni poslao):')
        for r in razlike:
            print('   ' + r)
        return 'STOP'
    print('   PROŠLO')
    return 'PROŠLO'


def main(argv=None, poziv=None):
    izvori = list(sys.argv[1:] if argv is None else argv) or poslednji_ispitni()
    if poziv is None:
        try:
            import google.genai  # noqa: F401
        except ImportError:
            print('Nedostaje Gemini biblioteka. Jednom pokreni:\n'
                  '  pip install -r scripts/requirements-dev.txt "google-genai>=3.9,<4"')
            return 2
    if not os.environ.get('GEMINI_API_KEY'):
        os.environ['GEMINI_API_KEY'] = getpass.getpass('Gemini ključ: ').strip()
    with tempfile.TemporaryDirectory() as folder:
        rezultati = [proveri(do_fajla(izvor, folder), poziv) for izvor in izvori]
    if 'STOP' in rezultati:
        print('\nIMA STOP: pošalji ovaj ispis.')
        return 1
    if 'NIJE URAĐENO' in rezultati:
        print('\nProvera nije urađena za sve PDF-ove (razlog je iznad).')
        return 2
    print('\nSVE PROŠLO')
    return 0


if __name__ == '__main__':
    sys.exit(main())
