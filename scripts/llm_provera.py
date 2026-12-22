"""Druga provera ispitnog roka: Gemini pročita isti PDF, pa se poredi sa parserom.

Parser čita tabelu po koordinatama teksta, a Gemini gleda stranu kao sliku, pa
je malo verovatno da oba pogreše na istom mestu. Na pet pravih FON PDF-ova
(decembar 2026, uključujući precrtane i crvene izmene) Gemini 3.8 Flash je
imao 1118/1118 termina, isto kao parser (scripts/eval_llm na grani eksperiment/llm-eval).

check_fon.py zove proveri_ispit() za svaki nov ili izmenjen ispitni PDF:
- vrati listu razlika -> rok se ne objavljuje (kao provere iz PR 10);
- vrati [] -> slaže se, ide dalje;
- vrati None -> provera nije urađena (nema GEMINI_API_KEY ili Gemini ne
  odgovara ni posle ponovnih pokušaja), pa rok ide samo na osnovu parsera.
  Ne zaustavlja se, jer bi pad Google-a inače blokirao objavu rasporeda.
"""
import json
import os
import re
import time
import unicodedata
from collections import Counter
from pathlib import Path

MODEL = os.environ.get('GEMINI_MODEL', 'gemini-3.8-flash')
# Google ume da bude zauzet (503) na po nekoliko minuta.
PAUZE_PRE_PONOVNOG = (30, 90, 180)
PROLAZNE_GRESKE = ('503', '429', '500', 'UNAVAILABLE', 'RESOURCE_EXHAUSTED',
                   'DEADLINE_EXCEEDED', 'overloaded', 'timed out')

UPUTSTVO = """Ovo je raspored ispita sa Fakulteta organizacionih nauka (FON).
Izvuci SVE termine iz tabele, sa svih strana, redom kojim su u tabeli.

Za svaki red tabele vrati jedan unos:
- subject: naziv predmeta tačno kako piše (latinica, sa č ć š ž đ).
- type: "P" ili "U", iz kolone P/U.
- date: datum u obliku YYYY-MM-DD (u tabeli je DD/MM/YYYY).
- start, end: vreme iz kolona Od i Do, u obliku HH:MM.
- rooms: sve sale iz kolone Sale, svaka kao poseban string, tačno kako pišu
  ("06", "11", "Amfiteatar 4", "Čitaonica"). Prazna lista ako nema sale.
- note: tekst iz kolone Napomena tačno kako piše, ili "" ako je prazna.

Pravila:
- Precrtan tekst je otkazan: ne ulazi u podatke.
- Ako je u ćeliji nešto crvenom bojom, to je izmena i važi samo crveni deo.
- Ako je isti termin (predmet, P/U, datum, vreme, napomena) u dva reda koji se
  razlikuju samo po sali, vrati jedan unos sa salama iz oba reda.
- Ne izmišljaj ništa čega nema u tabeli i ne preskači redove.
"""

SEMA = {
    'type': 'object',
    'properties': {
        'entries': {
            'type': 'array',
            'items': {
                'type': 'object',
                'properties': {
                    'subject': {'type': 'string'},
                    'type': {'type': 'string', 'enum': ['P', 'U']},
                    'date': {'type': 'string'},
                    'start': {'type': 'string'},
                    'end': {'type': 'string'},
                    'rooms': {'type': 'array', 'items': {'type': 'string'}},
                    'note': {'type': 'string'},
                },
                'required': ['subject', 'type', 'date', 'start', 'end', 'rooms', 'note'],
                'additionalProperties': False,
            },
        }
    },
    'required': ['entries'],
    'additionalProperties': False,
}


def pozovi_gemini(pdf_bajtovi):
    """Jedan poziv Gemini API-ja; vraća listu termina. Ključ čita iz GEMINI_API_KEY."""
    from google import genai
    from google.genai import types

    client = genai.Client()
    odgovor = client.models.generate_content(
        model=MODEL,
        contents=[types.Part.from_bytes(data=pdf_bajtovi, mime_type='application/pdf'), UPUTSTVO],
        config=types.GenerateContentConfig(
            response_mime_type='application/json',
            response_json_schema=SEMA,
            max_output_tokens=65536,
            media_resolution=types.MediaResolution.MEDIA_RESOLUTION_HIGH,
        ),
    )
    return json.loads(odgovor.text)['entries']


def procitaj_sa_ponavljanjem(pdf_bajtovi, poziv=None, spavaj=None):
    """Termini po Gemini-ju, ili None ako ne odgovori. Prolazne greške se ponavljaju."""
    poziv = poziv or pozovi_gemini
    spavaj = spavaj or time.sleep
    for pauza in (*PAUZE_PRE_PONOVNOG, None):
        try:
            return poziv(pdf_bajtovi)
        except Exception as e:
            poruka = str(e)
            if pauza is not None and any(k in poruka for k in PROLAZNE_GRESKE):
                print(f'  Gemini zauzet ({poruka[:120]}), novi pokušaj za {pauza}s...')
                spavaj(pauza)
                continue
            print(f'::warning::Gemini provera nije urađena: {poruka[:300]}')
            return None


# FON ponekad piše ćirilicom (П/У u koloni P/U, ponekad i nazive), a parser
# čuva tekst kako jeste, dok Gemini vraća latinicu. Poredi se u latinici.
_CIR = dict(zip('абвгдђежзијклљмнњопрстћуфхцчџш',
                ['a', 'b', 'v', 'g', 'd', 'đ', 'e', 'ž', 'z', 'i', 'j', 'k', 'l', 'lj', 'm', 'n', 'nj',
                 'o', 'p', 'r', 's', 't', 'ć', 'u', 'f', 'h', 'c', 'č', 'dž', 'š']))


def _norm(s):
    s = unicodedata.normalize('NFC', s or '').casefold()
    s = ''.join(_CIR.get(c, c) for c in s)
    return re.sub(r'\s+', ' ', s).strip()


def _tip(t):
    """P/U: 'П', 'P.', 'u' -> 'P'/'U'."""
    return _norm(t).strip('./').upper()


def _vreme(t):
    return (t or '').strip().replace('.', ':').zfill(5)


def _termin(e):
    """Jedan termin: predmet, P/U, datum, vreme i sale (bez napomene)."""
    return (_norm(e.get('subject')), _tip(e.get('type', '')), e.get('date', ''),
            _vreme(e.get('start')), _vreme(e.get('end')),
            tuple(sorted(_norm(s) for s in e.get('rooms', []))))


def razlike(parser, gemini, najvise=15):
    """Termini koje ima samo jedna strana. Prazna lista znači da se slažu."""
    p, g = Counter(map(_termin, parser)), Counter(map(_termin, gemini))
    samo_parser, samo_gemini = list((p - g).elements()), list((g - p).elements())
    if not samo_parser and not samo_gemini:
        return []
    def opis(t):
        return f"{t[0]} {t[1]} {t[2]} {t[3]}-{t[4]} [{', '.join(t[5])}]"
    redovi = [f'Gemini se ne slaže sa parserom: {len(samo_parser)} termina ima samo parser, '
              f'{len(samo_gemini)} samo Gemini (parser {len(parser)}, Gemini {len(gemini)}).']
    redovi += [f'samo parser: {opis(t)}' for t in sorted(samo_parser)[:najvise]]
    redovi += [f'samo Gemini: {opis(t)}' for t in sorted(samo_gemini)[:najvise]]
    return redovi


def proveri_ispit(pdf_path, citaj_parserom, poziv=None, spavaj=None):
    """Razlike (lista; prazna = slaže se) ili None kad provera nije urađena.
    citaj_parserom() vraća termine parsera; zove se tek kad ključ postoji."""
    if not os.environ.get('GEMINI_API_KEY'):
        print('::notice::Gemini provera preskočena: GEMINI_API_KEY nije podešen u GitHub secrets.')
        return None
    pdf_bajtovi = Path(pdf_path).read_bytes()
    print(f'  Gemini ({MODEL}) čita isti PDF radi provere...')
    gemini = procitaj_sa_ponavljanjem(pdf_bajtovi, poziv, spavaj)
    if gemini is None:
        print('::warning::Gemini nije odgovorio, pa je rok objavljen samo na osnovu parsera.')
        return None
    parser_termini = citaj_parserom()
    rezultat = razlike(parser_termini, gemini)
    if not rezultat:
        print(f'  Gemini se slaže sa parserom ({len(parser_termini)} termina).')
    return rezultat
