"""Lokalna Gemini provera (proveri_gemini.py), sa lažnim Gemini odgovorom."""
from pathlib import Path

import fon_exam_parser
import proveri_gemini as pg

FIXTURES = Path(__file__).parent / 'fixtures'
JAN = str(FIXTURES / 'ispit_jan_2027.pdf')


def _gemini(pdf, prijava, reklamacija):
    entries = fon_exam_parser.parse_ispit(pdf)
    return lambda _bajtovi: {'entries': entries, 'prijava_datumi': prijava, 'reklamacija_datum': reklamacija}


def test_proslo_kad_se_slaze(monkeypatch, capsys):
    monkeypatch.setenv('GEMINI_API_KEY', 'test')
    poziv = _gemini(JAN, ['21.12.2026.', '24.12.2026.'], '25.12.2026.')
    assert pg.main([JAN], poziv=poziv) == 0
    assert 'SVE PROŠLO' in capsys.readouterr().out


def test_stop_kad_se_datum_reklamacije_razlikuje(monkeypatch, capsys):
    monkeypatch.setenv('GEMINI_API_KEY', 'test')
    poziv = _gemini(JAN, ['21.12.2026.', '24.12.2026.'], '26.12.2026.')
    assert pg.main([JAN], poziv=poziv) == 1
    izlaz = capsys.readouterr().out
    assert 'STOP' in izlaz and 'reklamacije' in izlaz


def test_bez_kljuca_trazi_kljuc(monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    monkeypatch.setattr(pg.getpass, 'getpass', lambda _poruka: '  test  ')
    poziv = _gemini(JAN, ['21.12.2026.', '24.12.2026.'], '25.12.2026.')
    assert pg.main([JAN], poziv=poziv) == 0
    assert pg.os.environ['GEMINI_API_KEY'] == 'test'


def test_prazan_kljuc_nije_uradjeno(monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    monkeypatch.setattr(pg.getpass, 'getpass', lambda _poruka: '')
    assert pg.main([JAN], poziv=lambda _b: {}) == 2


def test_kolokvijum_se_ne_proverava(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'test')
    pdf = str(FIXTURES / 'kolokvijum_drugi_zimski.pdf')
    assert pg.main([pdf], poziv=lambda _b: {}) == 2


def test_bez_argumenata_poslednja_dva_ispitna():
    linkovi = pg.poslednji_ispitni()
    assert len(linkovi) == 2
    assert all('ispit' in u.lower() and u.endswith('.pdf') for u in linkovi)
