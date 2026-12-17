"""Testovi za to_v1: mali izmisljeni FON podaci -> format v1."""
import json

import pytest

import to_v1


def _write(tmp_path, name, data):
    (tmp_path / name).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


@pytest.fixture
def data_dir(tmp_path):
    _write(tmp_path, "1god.json", {
        "semester": "Zimski 2026/27", "year": 1,
        "groups": {"A1": {"program": "ISiT", "range": "Svi"},
                   "A2": {"program": "MiO", "range": "A- - M-"}},
        "entries": [
            {"day": "Ponedeljak", "subject": "Matematika 1", "type": "Predavanje",
             "type_short": "P", "groups": ["A1", "A2"], "start": "08:15", "end": "10:00",
             "room": "Amfiteatar 1"},
            {"day": "Četvrtak", "subject": "Programiranje 1 (NA)", "type": "Vežbe",
             "type_short": "V", "groups": ["A1"], "start": "12:15", "end": "14:00", "room": ""},
        ],
    })
    _write(tmp_path, "plan.json", {
        "Informacioni sistemi": {"program": "ISiT", "godine": {"1": {"zimski": {
            "obavezni": ["Matematika 1", "Programiranje 1"], "izborni": [], "blokovi": []}}}},
        "Softversko inženjerstvo": {"program": "ISiT", "godine": {"1": {"zimski": {
            "obavezni": ["Matematika 1"], "izborni": ["Programiranje 1"], "blokovi": []}}}},
        "Marketing": {"program": "MiO", "godine": {"1": {"zimski": {
            "obavezni": ["Matematika 1"], "izborni": [], "blokovi": []}}}},
    })
    _write(tmp_path, "rokovi.json", [{"rok": "Januarski", "tip": "ispit", "entries": [
        {"subject": "Programiranje 1", "type": "P", "date": "2027-01-20",
         "start": "09:00", "end": "11:00", "rooms": ["11"], "note": ""},
        {"subject": "Izborni - Matematika 1", "date": "2027-01-22",
         "start": "12:00", "end": "14:00", "rooms": ["Amfiteatar 2"], "note": ""},
        {"subject": "Statistika", "type": "U", "date": "2027-01-25",
         "start": "10:00", "end": "12:00", "rooms": [], "note": "kabinet"},
    ]}])
    return tmp_path


def test_osnovna_polja(data_dir):
    d = to_v1.convert(data_dir)
    assert d["schema_version"] == 1
    assert d["faculty"]["id"] == "fon"
    assert d["term"] == {"id": "2026-27-Z", "season": "zimski", "label": "Zimski 2026/27"}
    assert d["source"]["content_hash"].startswith("sha256:")


def test_grupe_i_programi(data_dir):
    d = to_v1.convert(data_dir)
    assert {g["id"] for g in d["groups"]} == {"fon:A1", "fon:A2"}
    a2 = next(g for g in d["groups"] if g["code"] == "A2")
    assert a2["program_id"] == "fon:mio" and a2["surname_range"] == "A- - M-"
    assert {p["id"] for p in d["programs"]} == {"fon:isit", "fon:mio"}


def test_termini(data_dir):
    d = to_v1.convert(data_dir)
    s = d["sessions"][1]
    assert s["course_id"] == "fon:programiranje-1-na"
    assert (s["day"], s["kind"], s["start"], s["end"]) == (4, "V", "12:15", "14:00")
    assert s["room"] is None            # prazna sala postaje null
    assert s["group_ids"] == ["fon:A1"]


def test_obavezni_po_planu(data_dir):
    c = {c["id"]: c for c in to_v1.convert(data_dir)["courses"]}
    # Obavezan na svim modulima i ISiT i MiO.
    assert c["fon:matematika-1"]["type"] == "obavezni"
    # Na jednom ISiT modulu obavezan, na drugom izborni -> za ISiT izborni.
    assert c["fon:programiranje-1-na"]["status_by_program"] == {"fon:isit": "izborni"}


def test_rokovi_se_vezuju_za_predmete(data_dir):
    a = to_v1.convert(data_dir)["assessments"]
    assert a[0]["course_id"] == "fon:programiranje-1-na"   # "(NA)" ne smeta
    assert a[0]["variant"] == "pismeni"
    assert a[1]["course_id"] == "fon:matematika-1"         # ni "Izborni - " prefiks
    assert a[2]["course_id"] is None                       # ne slusa se ovog semestra
    assert a[2]["note"] == "kabinet" and a[2]["variant"] == "usmeni"


def test_razliciti_semestri_su_greska(data_dir):
    d = json.loads((data_dir / "1god.json").read_text(encoding="utf-8"))
    d["semester"], d["year"] = "Letnji 2025/26", 2
    _write(data_dir, "2god.json", d)
    with pytest.raises(ValueError):
        to_v1.convert(data_dir)


def test_slug():
    assert to_v1.slug("Đački menadžment (NA)") == "djacki-menadzment-na"
    assert to_v1.slug("Četvrtak") == "cetvrtak"


def test_pravi_podaci_se_prevode():
    """Trenutni public/data mora da prodje bez greske i bez visecih ID-jeva."""
    d = to_v1.convert()
    course_ids = {c["id"] for c in d["courses"]}
    group_ids = {g["id"] for g in d["groups"]}
    for s in d["sessions"]:
        assert s["course_id"] in course_ids
        assert set(s["group_ids"]) <= group_ids
