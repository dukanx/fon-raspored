"""Šta se javlja kad rok stigne sa FON-a: nov rok, izmenjeni termini ili ništa.

Odluka se donosi po terminima u rokovi.json, ne po imenu fajla (v. sta_javiti
u check_fon.py). Prvi deo proverava samo poređenje dve verzije roka, drugi
ceo prolaz check_fon.main() sa lažnim FON-om i lažnim merge_rok-om.
"""
import json
import subprocess
import types

import check_fon as cf


def _e(predmet, datum, start='09:00', sale=('Amfiteatar 1',), note=''):
    return {'subject': predmet, 'date': datum, 'start': start, 'end': '12:00',
            'rooms': list(sale), 'note': note}


JAN = {
    'rok': 'Januarski', 'tip': 'ispit',
    'prijava_datumi': ['21.12.2026.', '24.12.2026.'],
    'entries': [
        _e('Matematika 3', '2027-01-11'),
        _e('Marketing', '2027-01-12', sale=('Amfiteatar 1', 'Amfiteatar 2')),
        _e('Ekonomija', '2027-01-13'),
        _e('Teorija verovatnoće', '2027-01-14'),
    ],
}


def _kopija(izvor, **izmene):
    r = json.loads(json.dumps(izvor))
    r.update(izmene)
    return r


# --- izmena_roka: poređenje dve verzije istog roka ---------------------------

def test_isti_termini_nisu_izmena():
    assert cf.izmena_roka(JAN, _kopija(JAN)) is None


def test_drugi_redosled_termina_i_sala_nije_izmena():
    # Nov fajl ume da nabroji predmete i sale drugim redom.
    novi = _kopija(JAN)
    novi['entries'] = list(reversed(novi['entries']))
    novi['entries'][2]['rooms'] = ['Amfiteatar 2', 'Amfiteatar 1']
    assert cf.izmena_roka(JAN, novi) is None


def test_samo_datum_reklamacije_nije_izmena():
    # Reklamacija je sitnica u zaglavlju: zbog nje ne ide "Izmenjen raspored".
    assert cf.izmena_roka(JAN, _kopija(JAN, reklamacija_datum='25.12.2026.')) is None
    assert cf.izmena_roka(_kopija(JAN, reklamacija_datum='25.12.2026.'),
                          _kopija(JAN, reklamacija_datum='26.12.2026.')) is None


def test_razlika_samo_u_razmacima_naziva_nije_izmena():
    # Slepljen ili razmaknut naziv iz PDF-a je isti predmet (kao u merge_rok).
    novi = _kopija(JAN)
    novi['entries'][0]['subject'] = 'Matematika  3'
    assert cf.izmena_roka(JAN, novi) is None


def test_razmak_na_kraju_napomene_nije_izmena():
    novi = _kopija(JAN)
    novi['entries'][0]['note'] = '  '
    assert cf.izmena_roka(JAN, novi) is None


def test_pomeren_datum_jednog_predmeta():
    novi = _kopija(JAN)
    novi['entries'][0]['date'] = '2027-01-15'
    assert cf.izmena_roka(JAN, novi) == {'predmeti': ['Matematika 3'], 'prijava': False}


def test_promenjeno_vreme_i_sala_kod_dva_predmeta_ostali_se_ne_navode():
    novi = _kopija(JAN)
    novi['entries'][1]['start'] = '13:00'
    novi['entries'][3]['rooms'] = ['Sala 301']
    assert cf.izmena_roka(JAN, novi) == {'predmeti': ['Marketing', 'Teorija verovatnoće'], 'prijava': False}


def test_dodat_i_uklonjen_predmet():
    novi = _kopija(JAN)
    novi['entries'] = novi['entries'][1:] + [_e('Psihologija', '2027-01-20')]
    assert cf.izmena_roka(JAN, novi) == {'predmeti': ['Matematika 3', 'Psihologija'], 'prijava': False}


def test_dodat_drugi_termin_istog_predmeta():
    novi = _kopija(JAN)
    novi['entries'].append(_e('Ekonomija', '2027-01-27'))
    assert cf.izmena_roka(JAN, novi)['predmeti'] == ['Ekonomija']


def test_promenjena_prijava():
    novi = _kopija(JAN, prijava_datumi=['22.12.2026.', '25.12.2026.'])
    assert cf.izmena_roka(JAN, novi) == {'predmeti': [], 'prijava': True}


def test_neprocitana_prijava_nije_izmena():
    # parse_rok ovaj put nije pročitao datume prijave: to nije vest za studente.
    novi = _kopija(JAN)
    del novi['prijava_datumi']
    assert cf.izmena_roka(JAN, novi) is None


def test_prijava_dodata_kad_je_ranije_nije_bilo():
    stari = _kopija(JAN)
    del stari['prijava_datumi']
    assert cf.izmena_roka(stari, _kopija(JAN)) == {'predmeti': [], 'prijava': True}


# --- check_fon.main(): ceo prolaz ---------------------------------------------

STRANICA = '<a href="https://oas.fon.bg.ac.rs/x/{ime}">rok</a>'
URL = 'https://oas.fon.bg.ac.rs/x/{}'


def _postavi(monkeypatch, tmp_path, fajlovi, novi_rok, pocetno=(JAN,), poznati=(), verzije=None,
             head_verzija='v2', linije=()):
    """fajlovi: imena na stranici ispita. novi_rok(ime) -> rok koji lažni
    merge_rok upisuje (zamenjuje rok istog naziva, kao pravi)."""
    rokovi = tmp_path / 'rokovi.json'
    rokovi.write_text(json.dumps(list(pocetno), ensure_ascii=False), encoding='utf-8')
    monkeypatch.setattr(cf, 'ROKOVI_FILE', rokovi)
    monkeypatch.setattr(cf, 'KNOWN_FILE', tmp_path / 'known.json')
    (tmp_path / 'known.json').write_text(json.dumps([URL.format(i) for i in poznati] or [URL.format('stari.pdf')]))
    monkeypatch.setattr(cf, 'VERZIJE_FILE', tmp_path / 'verzije.json')
    (tmp_path / 'verzije.json').write_text(json.dumps({URL.format(k): v for k, v in (verzije or {}).items()}))
    monkeypatch.setattr(cf, 'PENDING_NOTIFY_FILE', tmp_path / 'pending.json')
    monkeypatch.setattr(cf, 'GRESKE_FILE', tmp_path / 'greske.json')
    monkeypatch.setattr(cf, 'PAGES', {'ispit': 'https://oas.fon.bg.ac.rs/raspored-ispita/'})
    monkeypatch.setattr(cf, 'prune_rokovi', lambda: [])
    monkeypatch.setenv('GITHUB_ENV', str(tmp_path / 'env'))
    pravi = cf.Path.write_bytes

    def write_bytes(self, data):
        if str(self).startswith('/tmp/') and not str(self).startswith(str(tmp_path)):
            self = tmp_path / self.name
        return pravi(self, data)
    monkeypatch.setattr('pathlib.Path.write_bytes', write_bytes, raising=True)

    def get(url, timeout=None):
        html = ''.join(STRANICA.format(ime=i) for i in fajlovi)
        return types.SimpleNamespace(text=html, content=b'%PDF', headers={'Last-Modified': head_verzija},
                                     raise_for_status=lambda: None)
    monkeypatch.setattr(cf.requests, 'get', get)
    monkeypatch.setattr(cf.requests, 'head',
                        lambda url, timeout=None, allow_redirects=True: types.SimpleNamespace(headers={'Last-Modified': head_verzija}))

    def run(args, capture_output=True, text=True):
        rok = novi_rok(args[2].split('/')[-1])
        data = json.loads(rokovi.read_text(encoding='utf-8'))
        data = [r for r in data if not (r['rok'] == rok['rok'] and r['tip'] == rok['tip'])] + [rok]
        rokovi.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
        out = '\n'.join(list(linije) + [f"Gotovo: {len(rok['entries'])} unosa u '{rok['rok']}'."])
        return subprocess.CompletedProcess(args, 0, out, '')
    monkeypatch.setattr(cf.subprocess, 'run', run)
    return rokovi


def _pending(tmp_path):
    f = tmp_path / 'pending.json'
    return json.loads(f.read_text(encoding='utf-8')) if f.exists() else None


def _env(tmp_path):
    f = tmp_path / 'env'
    return f.read_text(encoding='utf-8') if f.exists() else ''


def test_nov_rok_salje_kao_ranije(monkeypatch, tmp_path):
    feb = _kopija(JAN, rok='Februarski', prijava_datumi=['28.01.2027.', '31.01.2027.'])
    for e, d in zip(feb['entries'], ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04']):
        e['date'] = d
    _postavi(monkeypatch, tmp_path, ['feb.pdf'], lambda ime: feb)
    cf.main()
    assert _pending(tmp_path) == [{'rok': 'Februarski', 'tip': 'ispit'}]


def test_ista_verzija_pod_novim_imenom_fajla_ne_salje_nista(monkeypatch, tmp_path):
    # Slučaj sa januarskim rokom: FON ponovo okači isti raspored pod novim imenom.
    rokovi = _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf'], lambda ime: _kopija(JAN))
    cf.main()
    assert _pending(tmp_path) is None
    assert json.loads(rokovi.read_text(encoding='utf-8')) == [JAN]
    # Fajl se pamti kao poznat, da se ne bi čitao svaki put.
    assert 'jan-ver2.pdf' in (tmp_path / 'known.json').read_text()
    assert 'termini isti, bez notifikacije' in _env(tmp_path)


def test_ispravka_pod_novim_imenom_salje_izmenu_sa_promenjenim_predmetima(monkeypatch, tmp_path):
    novi = _kopija(JAN)
    novi['entries'][0]['date'] = '2027-01-15'
    _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf'], lambda ime: novi)
    cf.main()
    assert _pending(tmp_path) == [{'rok': 'Januarski', 'tip': 'ispit',
                                   'izmena': {'predmeti': ['Matematika 3'], 'prijava': False}}]


def test_zamenjen_fajl_pod_istom_adresom_sa_novim_terminima_salje_izmenu(monkeypatch, tmp_path):
    # Ranije: termini osveženi, notifikacije nije bilo.
    novi = _kopija(JAN)
    novi['entries'][1]['start'] = '13:00'
    _postavi(monkeypatch, tmp_path, ['jan.pdf'], lambda ime: novi,
             poznati=['jan.pdf'], verzije={'jan.pdf': 'v1'}, head_verzija='v2')
    cf.main()
    assert _pending(tmp_path) == [{'rok': 'Januarski', 'tip': 'ispit',
                                   'izmena': {'predmeti': ['Marketing'], 'prijava': False}}]
    assert json.loads((tmp_path / 'verzije.json').read_text())[URL.format('jan.pdf')] == 'v2'


def test_zamenjen_fajl_pod_istom_adresom_sa_istim_terminima_ne_salje_nista(monkeypatch, tmp_path):
    _postavi(monkeypatch, tmp_path, ['jan.pdf'], lambda ime: _kopija(JAN),
             poznati=['jan.pdf'], verzije={'jan.pdf': 'v1'}, head_verzija='v2')
    cf.main()
    assert _pending(tmp_path) is None


def test_neizmenjen_poznat_fajl_se_ne_cita(monkeypatch, tmp_path):
    procitano = []
    _postavi(monkeypatch, tmp_path, ['jan.pdf'], lambda ime: procitano.append(ime) or _kopija(JAN),
             poznati=['jan.pdf'], verzije={'jan.pdf': 'v1'}, head_verzija='v1')
    cf.main()
    assert procitano == [] and _pending(tmp_path) is None


def test_promenjena_samo_prijava(monkeypatch, tmp_path):
    novi = _kopija(JAN, prijava_datumi=['22.12.2026.', '25.12.2026.'])
    _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf'], lambda ime: novi)
    cf.main()
    assert _pending(tmp_path) == [{'rok': 'Januarski', 'tip': 'ispit',
                                   'izmena': {'predmeti': [], 'prijava': True}}]


def test_nepotpun_fajl_se_zaustavlja_i_vraca_stare_termine(monkeypatch, tmp_path):
    # Nova verzija ima 1 od 4 termina: merge_rok bi obrisao ostale.
    novi = _kopija(JAN)
    novi['entries'] = novi['entries'][:1]
    rokovi = _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf'], lambda ime: novi)
    cf.main()
    assert json.loads(rokovi.read_text(encoding='utf-8')) == [JAN]
    assert _pending(tmp_path) is None
    assert 'jan-ver2.pdf' not in (tmp_path / 'known.json').read_text()
    greske = json.loads((tmp_path / 'greske.json').read_text(encoding='utf-8'))
    assert 'imao 4 termina, a nova verzija ima 1' in greske[0]['razlog']


def test_polovina_termina_jos_prolazi(monkeypatch, tmp_path):
    novi = _kopija(JAN)
    novi['entries'] = novi['entries'][:2]
    _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf'], lambda ime: novi)
    cf.main()
    assert _pending(tmp_path)[0]['izmena']['predmeti'] == ['Ekonomija', 'Teorija verovatnoće']


def test_pogresno_procitan_mesec_i_dalje_zaustavlja_izmenu(monkeypatch, tmp_path):
    novi = _kopija(JAN)
    for e in novi['entries']:
        e['date'] = '2027-03-01'
    rokovi = _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf'], lambda ime: novi)
    cf.main()
    assert json.loads(rokovi.read_text(encoding='utf-8')) == [JAN]
    assert _pending(tmp_path) is None


def test_neprocitan_red_zaustavlja_izmenu(monkeypatch, tmp_path):
    novi = _kopija(JAN)
    novi['entries'][0]['date'] = '2027-01-15'
    rokovi = _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf'], lambda ime: novi,
                      linije=['NEPROČITAN RED: Matematika ?? ??'])
    cf.main()
    assert json.loads(rokovi.read_text(encoding='utf-8')) == [JAN]
    assert _pending(tmp_path) is None


def test_prazan_fajl_se_ne_pamti_i_ne_salje(monkeypatch, tmp_path):
    prazan = _kopija(JAN, entries=[])
    _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf'], lambda ime: prazan)
    cf.main()
    assert _pending(tmp_path) is None
    assert 'jan-ver2.pdf' not in (tmp_path / 'known.json').read_text()


def test_nov_i_izmenjen_rok_u_istom_prolazu(monkeypatch, tmp_path):
    feb = _kopija(JAN, rok='Februarski', prijava_datumi=['28.01.2027.', '31.01.2027.'])
    for e, d in zip(feb['entries'], ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04']):
        e['date'] = d
    jan = _kopija(JAN)
    jan['entries'][2]['rooms'] = ['Sala 301']
    _postavi(monkeypatch, tmp_path, ['jan-ver2.pdf', 'feb.pdf'],
             lambda ime: jan if ime.startswith('jan') else feb)
    cf.main()
    assert _pending(tmp_path) == [
        {'rok': 'Januarski', 'tip': 'ispit', 'izmena': {'predmeti': ['Ekonomija'], 'prijava': False}},
        {'rok': 'Februarski', 'tip': 'ispit'},
    ]
