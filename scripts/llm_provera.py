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

Iz uvodnog teksta iznad tabele vrati još:
- prijava_datumi: prvi i poslednji dan redovne prijave ispita, svaki u obliku
  DD.MM.YYYY. (npr. "21.12.2026."). Prazna lista ako ih nema.
- reklamacija_datum: dan kada se podnose reklamacije na prijavu ispita, u obliku
  DD.MM.YYYY., ili "" ako ga nema.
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
        },
        'prijava_datumi': {'type': 'array', 'items': {'type': 'string'}},
        'reklamacija_datum': {'type': 'string'},
    },
    'required': ['entries', 'prijava_datumi', 'reklamacija_datum'],
    'additionalProperties': False,
}


def pozovi_gemini(pdf_bajtovi):
    """Jedan poziv Gemini API-ja; vraća {entries, prijava_datumi, reklamacija_datum}.
    Ključ čita iz GEMINI_API_KEY."""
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
    return json.loads(odgovor.text)


def procitaj_sa_ponavljanjem(pdf_bajtovi, poziv=None, spavaj=None):
    """Odgovor Gemini-ja (v. pozovi_gemini), ili None ako ne odgovori.
    Prolazne greške se ponavljaju."""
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


# --- Zaglavlje: datumi prijave i reklamacije ---------------------------------
# Parser ih čita iz uvodnog teksta (parse_rok), a od datuma prijave zavise
# podsetnici koji idu svima, pa ih Gemini proverava kao i termine.

def _datum_zaglavlja(s):
    """"21.12.2026.", "21. 12. 2026" -> (2026, 12, 21); bez datuma -> None."""
    brojevi = re.findall(r'\d+', s or '')
    if len(brojevi) != 3:
        return (s or '').strip() or None
    d, m, g = (int(x) for x in brojevi)
    return (g, m, d)


def _prijava(datumi):
    """Prvi i poslednji dan; jedan dan je isto što i od-do istog dana."""
    datumi = [_datum_zaglavlja(d) for d in datumi or [] if _datum_zaglavlja(d)]
    return (datumi[0], datumi[-1]) if datumi else None


def _tekst(datum):
    if datum is None:
        return 'nema'
    if isinstance(datum, tuple):
        g, m, d = datum
        return f'{d:02d}.{m:02d}.{g}.'
    return str(datum)


def razlike_zaglavlja(parser, gemini):
    """Razlike u datumima prijave i reklamacije. Prazna lista znači da se slažu.
    parser i gemini: {'prijava_datumi': [...], 'reklamacija_datum': str | None}."""
    redovi = []
    p, g = _prijava(parser.get('prijava_datumi')), _prijava(gemini.get('prijava_datumi'))
    if p != g:
        od_do = lambda v: 'nema' if v is None else f'{_tekst(v[0])} - {_tekst(v[1])}'
        redovi.append(f'Gemini se ne slaže sa parserom u datumima prijave: parser {od_do(p)}, Gemini {od_do(g)}.')
    p, g = _datum_zaglavlja(parser.get('reklamacija_datum')), _datum_zaglavlja(gemini.get('reklamacija_datum'))
    if p != g:
        redovi.append(f'Gemini se ne slaže sa parserom u datumu reklamacije: parser {_tekst(p)}, Gemini {_tekst(g)}.')
    return redovi


def _odgovor(odgovor):
    """(termini, zaglavlje ili None). Stari oblik odgovora (samo lista termina)
    nema zaglavlje, pa se ono tada ne proverava."""
    if isinstance(odgovor, list):
        return odgovor, None
    return odgovor.get('entries', []), {
        'prijava_datumi': odgovor.get('prijava_datumi') or [],
        'reklamacija_datum': odgovor.get('reklamacija_datum') or None,
    }


def proveri_ispit(pdf_path, citaj_parserom, poziv=None, spavaj=None, zaglavlje_parsera=None):
    """Razlike (lista; prazna = slaže se) ili None kad provera nije urađena.
    citaj_parserom() vraća termine parsera; zove se tek kad ključ postoji.
    zaglavlje_parsera: datumi prijave i reklamacije koje je parser upisao u rok;
    None znači da se zaglavlje ne proverava."""
    if not os.environ.get('GEMINI_API_KEY'):
        print('::notice::Gemini provera preskočena: GEMINI_API_KEY nije podešen u GitHub secrets.')
        return None
    pdf_bajtovi = Path(pdf_path).read_bytes()
    print(f'  Gemini ({MODEL}) čita isti PDF radi provere...')
    gemini = procitaj_sa_ponavljanjem(pdf_bajtovi, poziv, spavaj)
    if gemini is None:
        print('::warning::Gemini nije odgovorio, pa je rok objavljen samo na osnovu parsera.')
        return None
    gemini, gemini_zaglavlje = _odgovor(gemini)
    parser_termini = citaj_parserom()
    rezultat = razlike(parser_termini, gemini)
    if zaglavlje_parsera is not None and gemini_zaglavlje is not None:
        rezultat += razlike_zaglavlja(zaglavlje_parsera, gemini_zaglavlje)
    if not rezultat:
        print(f'  Gemini se slaže sa parserom ({len(parser_termini)} termina).')
    return rezultat
