"""Koji linkovi sa FON-ove stranice se preskaču (stara akreditacija)."""
import check_fon as cf


def test_stara_akreditacija_po_imenu_fajla():
    assert cf.stara_akreditacija("https://oas.fon.bg.ac.rs/x/Raspored-2014-jan.pdf", "Јануарски")


def test_stara_akreditacija_samo_u_tekstu_linka():
    # Dodatni rok za decembar 2026: "2014" je samo u tekstu linka, ne u imenu fajla.
    assert cf.stara_akreditacija(
        "https://oas.fon.bg.ac.rs/wp-content/uploads/2026/12/Raspored-dodatnog-roka-decembar-2026-08-12-2026-final.pdf",
        "Први додатни испитни рок (акредитација 2014 и раније) / ажурирано 08.12.2026.године",
    )


def test_aktuelni_rok_se_ne_preskace():
    assert not cf.stara_akreditacija(
        "https://oas.fon.bg.ac.rs/wp-content/uploads/2026/12/RasporedJanuarskiIspitniRok-2027.pdf",
        "Jануарски испитни рок",
    )


# --- Provera rokova pre objave (PR 10) -------------------------------------
import json
import subprocess
import types

import pytest


from pathlib import Path

FIXTURES = Path(__file__).parent / 'fixtures'


def _rok(naziv, datumi, tip='ispit'):
    return {'rok': naziv, 'tip': tip, 'entries': [{'subject': 'X', 'date': d} for d in datumi]}


@pytest.mark.parametrize('naziv, meseci', [
    ('Januarski ispit', {1}), ('Februarski', {2}), ('Junski ispitni rok', {6}),
    ('Julski', {7}), ('Septembarski', {9}), ('Oktobarski 2', {10}),
    ('Novembarsko-decembarski', {11, 12}), ('Martovsko-aprilski', {3, 4}),
    ('Prvi zimski kolokvijum 2026/27', set()), ('', set()),
])
def test_meseci_iz_naziva(naziv, meseci):
    assert cf.meseci_iz_naziva(naziv) == meseci


def test_dodatni_rok_sa_dva_meseca_prolazi():
    # parse_rok prepoznaje i "Novembarsko-decembarski": termini u decembru su ispravni.
    assert cf.problem_sa_datumima(_rok('Novembarsko-decembarski', ['2026-11-30'] + ['2026-12-02'] * 5)) is None
    assert cf.problem_sa_datumima(_rok('Martovsko-aprilski', ['2027-04-05'] * 4)) is None


def test_rok_pre_meseca_iz_naziva_prolazi():
    # Pravi rokovi 2026: oktobarski je ceo u septembru, septembarski većinom u avgustu.
    # Bez dozvole za mesec pre naziva, oba bi bila lažno zaustavljena.
    for naziv, fajl in [('Oktobarski ispit', 'ispit_okt_precrtano'), ('Septembarski ispit', 'ispit_sept_crveno')]:
        entries = json.loads((FIXTURES / f'{fajl}.expected.json').read_text(encoding='utf-8'))
        assert cf.problem_sa_datumima({'rok': naziv, 'tip': 'ispit', 'entries': entries}) is None, naziv


def test_dozvoljeni_meseci():
    assert cf.dozvoljeni_meseci({10}) == {9, 10}
    assert cf.dozvoljeni_meseci({1}) == {12, 1}
    assert cf.dozvoljeni_meseci({11, 12}) == {10, 11, 12}


def test_januarski_sa_februarskim_datumima_se_zaustavlja():
    # 14.12.2026: februarski PDF pročitan kao "Januarski".
    razlog = cf.problem_sa_datumima(_rok('Januarski', ['2027-02-01', '2027-02-10', '2027-02-23']))
    assert razlog and '0 od 3' in razlog


def test_ispravan_rok_prolazi():
    assert cf.problem_sa_datumima(_rok('Januarski', ['2027-01-11', '2027-01-28'])) is None
    # Malo termina u susednom mesecu je u redu (rok se preliva).
    assert cf.problem_sa_datumima(_rok('Septembarski', ['2027-09-01'] * 9 + ['2027-10-01'])) is None


def test_kolokvijum_bez_meseca_u_nazivu_se_ne_proverava_ovako():
    assert cf.problem_sa_datumima(_rok('Drugi zimski kolokvijum', ['2026-12-25'], 'kolokvijum')) is None


# --- main(): zaustavljen fajl ne ide ni u rokovi.json ni u notifikaciju ------

STRANICA = '<a href="https://oas.fon.bg.ac.rs/x/{ime}">rok</a>'


def _postavi(monkeypatch, tmp_path, pdfovi, rezultat_spajanja):
    """pdfovi: imena fajlova na stranici ispita. rezultat_spajanja(ime) ->
    (rok koji merge_rok upisuje, linije koje ispisuje)."""
    rokovi = tmp_path / 'rokovi.json'
    pocetno = [_rok('Prvi zimski kolokvijum', ['2026-11-16'], 'kolokvijum')]
    rokovi.write_text(json.dumps(pocetno), encoding='utf-8')
    monkeypatch.setattr(cf, 'ROKOVI_FILE', rokovi)
    monkeypatch.setattr(cf, 'KNOWN_FILE', tmp_path / 'known.json')
    (tmp_path / 'known.json').write_text('["https://oas.fon.bg.ac.rs/x/stari.pdf"]')
    monkeypatch.setattr(cf, 'VERZIJE_FILE', tmp_path / 'verzije.json')
    monkeypatch.setattr(cf, 'PENDING_NOTIFY_FILE', tmp_path / 'pending.json')
    monkeypatch.setattr(cf, 'GRESKE_FILE', tmp_path / 'greske.json')
    monkeypatch.setattr(cf, 'PAGES', {'ispit': 'https://oas.fon.bg.ac.rs/raspored-ispita/'})
    monkeypatch.setattr(cf, 'prune_rokovi', lambda: [])
    monkeypatch.setenv('GITHUB_ENV', str(tmp_path / 'env'))
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    monkeypatch.setattr('pathlib.Path.write_bytes', _samo_tmp(tmp_path), raising=True)
    monkeypatch.setattr('pathlib.Path.read_bytes', _citaj_iz_tmp(tmp_path), raising=True)

    def get(url, timeout=None):
        html = ''.join(STRANICA.format(ime=i) for i in pdfovi)
        return types.SimpleNamespace(text=html, content=b'%PDF', headers={},
                                     raise_for_status=lambda: None)
    monkeypatch.setattr(cf.requests, 'get', get)

    def run(args, capture_output=True, text=True):
        ime = args[2].split('/')[-1]
        rok, linije = rezultat_spajanja(ime)
        data = json.loads(rokovi.read_text(encoding='utf-8'))
        data = [r for r in data if r['rok'] != rok['rok']] + [rok]
        rokovi.write_text(json.dumps(data), encoding='utf-8')
        out = '\n'.join(linije + [f"Gotovo: {len(rok['entries'])} unosa u '{rok['rok']}'."])
        return subprocess.CompletedProcess(args, 0, out, '')
    monkeypatch.setattr(cf.subprocess, 'run', run)
    return rokovi, pocetno


_pravi_write_bytes = cf.Path.write_bytes
_pravi_read_bytes = cf.Path.read_bytes


def _citaj_iz_tmp(tmp_path):
    def read_bytes(self):
        if str(self).startswith('/tmp/') and not str(self).startswith(str(tmp_path)):
            self = tmp_path / self.name
        return _pravi_read_bytes(self)
    return read_bytes


def _samo_tmp(tmp_path):
    # check_fon snima PDF u /tmp/<ime>; u testu ide u tmp_path.
    def write_bytes(self, data):
        if str(self).startswith('/tmp/') and not str(self).startswith(str(tmp_path)):
            self = tmp_path / self.name
        return _pravi_write_bytes(self, data)
    return write_bytes


def test_pogresan_mesec_vraca_rokovi_i_ne_salje_notifikaciju(monkeypatch, tmp_path):
    rokovi, pocetno = _postavi(monkeypatch, tmp_path, ['feb.pdf'],
                               lambda ime: (_rok('Januarski', ['2027-02-01', '2027-02-02']), []))
    cf.main()
    assert json.loads(rokovi.read_text(encoding='utf-8')) == pocetno
    assert not (tmp_path / 'pending.json').exists()
    assert 'feb.pdf' not in (tmp_path / 'known.json').read_text()
    greske = json.loads((tmp_path / 'greske.json').read_text(encoding='utf-8'))
    assert greske[0]['pdf'] == 'feb.pdf' and 'Zaustavljeno' in greske[0]['razlog']


def test_neprocitan_red_zaustavlja(monkeypatch, tmp_path):
    rokovi, pocetno = _postavi(monkeypatch, tmp_path, ['jan.pdf'],
                               lambda ime: (_rok('Januarski', ['2027-01-11']), ['NEPROČITAN RED: Matematika ?? ??']))
    cf.main()
    assert json.loads(rokovi.read_text(encoding='utf-8')) == pocetno
    assert not (tmp_path / 'pending.json').exists()


def test_dva_nova_fajla_sa_istim_nazivom_drugi_se_zaustavlja(monkeypatch, tmp_path):
    # Drugi fajl ima ispravne datume za naziv, ali bi pregazio prvi.
    rokovi, _ = _postavi(monkeypatch, tmp_path, ['jan.pdf', 'jan-kopija.pdf'],
                         lambda ime: (_rok('Januarski', ['2027-01-11'] if ime == 'jan.pdf' else ['2027-01-20']), []))
    cf.main()
    upisan = [r for r in json.loads(rokovi.read_text(encoding='utf-8')) if r['rok'] == 'Januarski']
    assert upisan[0]['entries'][0]['date'] == '2027-01-11'
    assert json.loads((tmp_path / 'pending.json').read_text(encoding='utf-8')) == [{'rok': 'Januarski', 'tip': 'ispit'}]
    assert json.loads((tmp_path / 'greske.json').read_text(encoding='utf-8'))[0]['pdf'] == 'jan-kopija.pdf'


def test_ispravan_rok_ide_u_objavu_i_notifikaciju(monkeypatch, tmp_path):
    rokovi, _ = _postavi(monkeypatch, tmp_path, ['feb.pdf'],
                         lambda ime: (_rok('Februarski', ['2027-02-01', '2027-02-23']), []))
    cf.main()
    assert any(r['rok'] == 'Februarski' for r in json.loads(rokovi.read_text(encoding='utf-8')))
    assert json.loads((tmp_path / 'pending.json').read_text(encoding='utf-8')) == [{'rok': 'Februarski', 'tip': 'ispit'}]
    assert not (tmp_path / 'greske.json').exists()
    assert 'feb.pdf' in (tmp_path / 'known.json').read_text()


# --- Gemini druga provera (llm_provera.py) ---------------------------------

import fon_exam_parser
import llm_provera


def _termin(subject='Matematika 1', date='2027-02-01', start='09:00', rooms=('Amfiteatar 1',)):
    return {'subject': subject, 'type': 'P', 'date': date, 'start': start, 'end': '11:00',
            'rooms': list(rooms), 'note': ''}


def _gemini(monkeypatch, parser, gemini):
    monkeypatch.setenv('GEMINI_API_KEY', 'test')
    monkeypatch.setattr(fon_exam_parser, 'parse_ispit', lambda path, neprocitani=None: parser)
    monkeypatch.setattr(llm_provera, 'pozovi_gemini', lambda pdf: gemini)


def test_gemini_se_ne_slaze_zaustavlja_objavu(monkeypatch, tmp_path):
    rokovi, pocetno = _postavi(monkeypatch, tmp_path, ['feb.pdf'],
                               lambda ime: (_rok('Februarski', ['2027-02-01']), []))
    _gemini(monkeypatch, [_termin()], [_termin(start='10:00')])
    cf.main()
    assert json.loads(rokovi.read_text(encoding='utf-8')) == pocetno
    assert not (tmp_path / 'pending.json').exists()
    razlog = json.loads((tmp_path / 'greske.json').read_text(encoding='utf-8'))[0]['razlog']
    assert 'Gemini se ne slaže' in razlog and 'samo parser: matematika 1 P 2027-02-01 09:00' in razlog


def test_gemini_se_slaze_rok_ide_u_objavu(monkeypatch, tmp_path):
    rokovi, _ = _postavi(monkeypatch, tmp_path, ['feb.pdf'],
                         lambda ime: (_rok('Februarski', ['2027-02-01']), []))
    # Razlika samo u razmacima, velikim slovima, redosledu sala i napomeni nije greška.
    g = _termin(subject='matematika  1', rooms=('amfiteatar 1',))
    g['note'] = 'test'
    _gemini(monkeypatch, [_termin()], [g])
    cf.main()
    assert json.loads((tmp_path / 'pending.json').read_text(encoding='utf-8')) == [{'rok': 'Februarski', 'tip': 'ispit'}]
    assert not (tmp_path / 'greske.json').exists()


def test_bez_kljuca_provera_se_preskace_i_rok_ide(monkeypatch, tmp_path):
    _postavi(monkeypatch, tmp_path, ['feb.pdf'], lambda ime: (_rok('Februarski', ['2027-02-01']), []))
    def ne_sme(*a, **k):
        raise AssertionError('bez ključa se ne zove ni parser ni Gemini')
    monkeypatch.setattr(fon_exam_parser, 'parse_ispit', ne_sme)
    monkeypatch.setattr(llm_provera, 'pozovi_gemini', ne_sme)
    cf.main()
    assert json.loads((tmp_path / 'pending.json').read_text(encoding='utf-8')) == [{'rok': 'Februarski', 'tip': 'ispit'}]


def test_gemini_ne_odgovara_rok_ide_samo_preko_parsera(monkeypatch, tmp_path):
    _postavi(monkeypatch, tmp_path, ['feb.pdf'], lambda ime: (_rok('Februarski', ['2027-02-01']), []))
    _gemini(monkeypatch, [_termin()], None)
    pozivi = []
    def zauzet(pdf):
        pozivi.append(1)
        raise RuntimeError('503 UNAVAILABLE high demand')
    monkeypatch.setattr(llm_provera, 'pozovi_gemini', zauzet)
    monkeypatch.setattr(llm_provera.time, 'sleep', lambda s: None)
    cf.main()
    assert len(pozivi) == len(llm_provera.PAUZE_PRE_PONOVNOG) + 1
    assert json.loads((tmp_path / 'pending.json').read_text(encoding='utf-8')) == [{'rok': 'Februarski', 'tip': 'ispit'}]


def _feb_sa_zaglavljem(prijava=('28.01.2027.', '31.01.2027.'), reklamacija='01.02.2027.'):
    rok = _rok('Februarski', ['2027-02-01'])
    rok['prijava_datumi'] = list(prijava)
    if reklamacija:
        rok['reklamacija_datum'] = reklamacija
    return lambda ime: (rok, [])


def _odgovor(prijava=('28.01.2027.', '31.01.2027.'), reklamacija='01.02.2027.'):
    return {'entries': [_termin()], 'prijava_datumi': list(prijava), 'reklamacija_datum': reklamacija}


def test_gemini_slaze_se_i_zaglavlje_rok_ide(monkeypatch, tmp_path):
    _postavi(monkeypatch, tmp_path, ['feb.pdf'], _feb_sa_zaglavljem())
    # Drugačiji zapis istog datuma nije razlika.
    _gemini(monkeypatch, [_termin()], _odgovor(prijava=('28. 01. 2027', '31.1.2027.'), reklamacija='1.2.2027'))
    cf.main()
    assert json.loads((tmp_path / 'pending.json').read_text(encoding='utf-8')) == [{'rok': 'Februarski', 'tip': 'ispit'}]
    assert not (tmp_path / 'greske.json').exists()


@pytest.mark.parametrize('odgovor, poruka', [
    (_odgovor(prijava=('28.01.2027.', '30.01.2027.')),
     'u datumima prijave: parser 28.01.2027. - 31.01.2027., Gemini 28.01.2027. - 30.01.2027.'),
    (_odgovor(reklamacija='02.02.2027.'), 'u datumu reklamacije: parser 01.02.2027., Gemini 02.02.2027.'),
    # Gemini ne nalazi reklamaciju koju je parser pročitao (ili obrnuto).
    (_odgovor(reklamacija=''), 'u datumu reklamacije: parser 01.02.2027., Gemini nema'),
])
def test_gemini_ne_slaze_se_u_zaglavlju_zaustavlja_objavu(monkeypatch, tmp_path, odgovor, poruka):
    rokovi, pocetno = _postavi(monkeypatch, tmp_path, ['feb.pdf'], _feb_sa_zaglavljem())
    _gemini(monkeypatch, [_termin()], odgovor)
    cf.main()
    assert json.loads(rokovi.read_text(encoding='utf-8')) == pocetno
    assert not (tmp_path / 'pending.json').exists()
    razlog = json.loads((tmp_path / 'greske.json').read_text(encoding='utf-8'))[0]['razlog']
    assert poruka in razlog


def test_parser_bez_reklamacije_a_gemini_je_nasao_zaustavlja(monkeypatch, tmp_path):
    # Kao januarski 2026/27 pre ispravke parsera: tačno ono što ova provera hvata.
    rokovi, pocetno = _postavi(monkeypatch, tmp_path, ['feb.pdf'], _feb_sa_zaglavljem(reklamacija=None))
    _gemini(monkeypatch, [_termin()], _odgovor())
    cf.main()
    assert json.loads(rokovi.read_text(encoding='utf-8')) == pocetno
    razlog = json.loads((tmp_path / 'greske.json').read_text(encoding='utf-8'))[0]['razlog']
    assert 'u datumu reklamacije: parser nema, Gemini 01.02.2027.' in razlog


def test_bez_kljuca_ni_zaglavlje_se_ne_proverava(monkeypatch, tmp_path):
    _postavi(monkeypatch, tmp_path, ['feb.pdf'], _feb_sa_zaglavljem())
    def ne_sme(*a, **k):
        raise AssertionError('bez ključa se Gemini ne zove')
    monkeypatch.setattr(llm_provera, 'pozovi_gemini', ne_sme)
    cf.main()
    assert json.loads((tmp_path / 'pending.json').read_text(encoding='utf-8')) == [{'rok': 'Februarski', 'tip': 'ispit'}]


def test_razlike_zaglavlja():
    p = {'prijava_datumi': ['05.06.2026.'], 'reklamacija_datum': None}
    # Jedan dan prijave je isto što i od-do istog dana; prazno je isto što i nema.
    assert llm_provera.razlike_zaglavlja(p, {'prijava_datumi': ['5.6.2026', '05.06.2026.'],
                                             'reklamacija_datum': None}) == []
    assert llm_provera.razlike_zaglavlja({'prijava_datumi': [], 'reklamacija_datum': None},
                                         {'prijava_datumi': [], 'reklamacija_datum': None}) == []
    assert llm_provera.razlike_zaglavlja(p, {'prijava_datumi': [], 'reklamacija_datum': None}) == [
        'Gemini se ne slaže sa parserom u datumima prijave: parser 05.06.2026. - 05.06.2026., Gemini nema.']


def test_stari_oblik_odgovora_bez_zaglavlja_ne_proverava_zaglavlje():
    assert llm_provera._odgovor([_termin()]) == ([_termin()], None)
    termini, zaglavlje = llm_provera._odgovor(_odgovor(reklamacija=''))
    assert termini == [_termin()] and zaglavlje == {'prijava_datumi': ['28.01.2027.', '31.01.2027.'],
                                                    'reklamacija_datum': None}


def test_sema_trazi_i_zaglavlje():
    assert set(llm_provera.SEMA['required']) == {'entries', 'prijava_datumi', 'reklamacija_datum'}


def test_ponavljanje_posle_503_pa_uspeh():
    odgovori = [RuntimeError('503 UNAVAILABLE'), RuntimeError('429 RESOURCE_EXHAUSTED'), [_termin()]]
    def poziv(pdf):
        o = odgovori.pop(0)
        if isinstance(o, Exception):
            raise o
        return o
    pauze = []
    assert llm_provera.procitaj_sa_ponavljanjem(b'', poziv, pauze.append) == [_termin()]
    assert pauze == list(llm_provera.PAUZE_PRE_PONOVNOG[:2])


def test_trajna_greska_se_ne_ponavlja():
    pozivi = []
    def poziv(pdf):
        pozivi.append(1)
        raise RuntimeError('400 INVALID_ARGUMENT API key not valid')
    assert llm_provera.procitaj_sa_ponavljanjem(b'', poziv, lambda s: None) is None
    assert len(pozivi) == 1


def test_razlike_broji_duplikate():
    # Isti termin dva puta kod parsera, jednom kod Gemini-ja: to je razlika.
    assert llm_provera.razlike([_termin(), _termin()], [_termin()])
    assert llm_provera.razlike([_termin()], [_termin()]) == []


def test_cirilica_u_parseru_se_poredi_kao_latinica():
    # Parser čuva П/У i ćirilične nazive kako pišu u PDF-u; Gemini vraća latinicu.
    parser = [dict(_termin(subject='Математика 1', rooms=('Амфитеатар 1',)), type='П')]
    assert llm_provera.razlike(parser, [_termin()]) == []
    assert llm_provera.razlike([dict(_termin(), type='У')], [_termin()])
