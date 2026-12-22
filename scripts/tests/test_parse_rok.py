"""Prepoznavanje vrste i naziva roka iz uvodnog teksta PDF-a (parse_rok)."""
from pathlib import Path

import pytest

import parse_rok as pr

FIXTURES = Path(__file__).parent / "fixtures"


def test_ispitni_rok():
    meta = pr.detect_and_parse("Распоред испита у СЕПТЕМБАРСКОМ испитном року 2025/26")
    assert (meta["tip"], meta["rok"]) == ("ispit", "Septembarski")


def test_ispitni_rok_sa_greskom_u_kucanju():
    # Pravi naslov septembarskog PDF-a 2025/26: "иситном" umesto "испитном".
    meta = pr.detect_and_parse("Распоред испита у СЕПТЕМБАРСКОМ иситном року 2025/26")
    assert (meta["tip"], meta["rok"]) == ("ispit", "Septembarski")


# Stvarne rečenice iz FON-ovih fajlova 2025/26 i 2026/27: svaki oblik zaglavlja
# koji je FON koristio (latinica, ćirilica, dodatni rokovi, Word).
def _meta(tekst):
    m = pr.detect_and_parse(tekst)
    return m["tip"], m["rok"], m["prijava_datumi"], m["reklamacija_datum"]


def test_latinica_januarski():
    assert _meta(
        "Januarski ispitni rok 2025/2026. godine (Akreditacija 2022) Prijava za polaganje ispita u "
        "januarskom ispitnom roku biće omogućena putem sistema e-student u periodu od 07.02.2026.do "
        "11.02.2026.godine. Reklamacije na prijavu ispita studenti mogu podneti 12.02.2026.godine"
    ) == ("ispit", "Januarski", ["07.02.2026.", "11.02.2026."], "12.02.2026.")


def test_naziv_iz_naslova_a_ne_iz_pomena_drugog_roka():
    # Februarski 2026/27: tačka 3 pominje januarski rok.
    assert _meta(
        "ФЕБРУАРСКИ ИСПИТНИ РОК 2026/2027 1. Редовна пријава испита Пријава испита за фебруарски "
        "испитни рок биће омогућена путем система е-студент, у периоду од 28.01.2027. године до "
        "31.01.2027. године (недеља), до 23.59 часова. 3. Студенти ... имају право да у јануарском "
        "испитном року пријаве и испите из летњег семестра."
    )[:3] == ("ispit", "Februarski", ["28.01.2027.", "31.01.2027."])


def test_u_roku_sa_danom_u_zagradi():
    assert _meta(
        "Raspored ispita u JUNSKOM isitnom roku 2025/26 Prijava ... putem sistema e-student u periodu "
        "od 05.06. 2026.(petak) do 08.06.2026. do 23.59 časova (ponedeljak). Reklamacije na prijavu "
        "ispita studenti mogu podneti 09.06.2026. godine (utorak)"
    ) == ("ispit", "Junski", ["05.06.2026.", "08.06.2026."], "09.06.2026.")


def test_dodatni_rok_sa_mesecom_recima():
    assert _meta(
        "RASPORED ISPITA Prvi dodatni (novembarsko-decembarski, apsolventski) ispitni rok 2025. god. "
        "Prijava za polaganje ispita biće omogućena putem sistema e- student u periodu od 08-10. "
        "decembra 2025. godine. Reklamacije na prijavu ispita studenti mogu podneti u četvrtak, 11 "
        "decembra 2025. godine"
    ) == ("ispit", "Novembarsko-decembarski", ["08.12.2025.", "10.12.2025."], "11.12.2025.")


def test_dodatni_rok_prijava_dalje_u_tekstu():
    # Prvo pominjanje e-studenta nema datume; prijava je u "Rok za prijavu".
    assert _meta(
        "Martovsko-aprilski apsolventski i dodatni ispitni rok 2026. god. Za navedene kategorije važi "
        "uobičajen način prijave ispita (putem e-studenta, maksimalno 3 ispita, uz naknadu prema "
        "Cenovniku). Šta je moguće prijaviti U dodatnom (vanrednom) roku student može prijaviti "
        "najviše jedan ispit isključivo iz predmeta koji ponovo sluša u školskoj 2025/2026. godini "
        "Način prijave Prijava ispita, samo u ovom roku, vrši se isključivo putem mejla: "
        "sluzba.oas@fon.bg.ac.rs Rok za prijavu: od petka 17.4.2026. do ponedeljka 20.4.2026. godine. "
        "Reklamacije na prijavu ispita studenti mogu podneti 21.04.2026. godine"
    ) == ("ispit", "Martovsko-aprilski", ["17.04.2026.", "20.04.2026."], "21.04.2026.")


# Ispitni rokovi 2026/27: naslov tačke o reklamacijama nema datum, on je u
# nastavku. Ranije se gledalo samo prvo pominjanje, pa je datum izostajao.
ZAGLAVLJE_JANUARSKI_2027 = (
    "ЈАНУАРСКИ ИСПИТНИ РОК 2026/2027 1. Редовна пријава испита. Пријава испита за јануарски испитни "
    "рок биће омогућена путем система е-студент, у периоду од 21.12.2026. године (понедељак) до "
    "24.12.2026. године (четвртак), до 23.59 часова. 2. Рекламације на пријаву испита. Уколико имате "
    "проблем са пријавом испита или приметите неправилност у евиденцији пријављених испита, "
    "рекламацију можете поднети: \uf0b7 лично, у Служби за основне студије, на шалтеру бр. 3, дана "
    "25.12.2026. године (петак), у периоду од 11.00 до 13.00 часова; \uf0b7 путем мејла на адресу "
    "studentska@fon.bg.ac.rs, најкасније до 25.12.2026. године у 14.00 часова. ВАЖНО: Све пријаве "
    "испита поднете након истека редовног рока за пријаву и рекламације сматраће се накнадним "
    "пријавама. 3. Посебно упутство за студенте који студирају по акредитацији из 2022. године"
)


def test_reklamacija_posle_naslova_tacke():
    assert _meta(ZAGLAVLJE_JANUARSKI_2027) == (
        "ispit", "Januarski", ["21.12.2026.", "24.12.2026."], "25.12.2026.")


def test_reklamacije_smatrace_se_naknadnim_nije_datum_reklamacije():
    # Ova rečenica pominje reklamacije, a datum posle nje (prijava za letnji
    # semestar u tački 3) nije njihov.
    tekst = (
        "Januarski ispitni rok 2026/2027 Prijava putem sistema e-student od 21.12.2026. do 24.12.2026. "
        "VAŽNO: prijave posle redovnog roka za prijavu i reklamacije smatraće se naknadnim prijavama, "
        "od 21.12.2026. do 24.12.2026."
    )
    assert _meta(tekst)[3] is None


@pytest.mark.parametrize("fajl, rok, reklamacija", [
    ("ispit_jan_2027.pdf", "Januarski", "25.12.2026."),
    ("ispit_feb_2027.pdf", "Februarski", "01.02.2027."),
    ("ispit_feb.pdf", "Februarski", "03.03.2026."),
    ("ispit_sept_crveno.pdf", "Septembarski", "18.08.2026."),
    ("ispit_okt_precrtano.pdf", "Oktobarski", "07.09.2026."),
    ("kolokvijum_drugi_zimski.pdf", "Drugi zimski kolokvijum 2025/26", "02.02.2026."),
    ("kolokvijum_prvi_zimski_2026.docx", "Prvi zimski kolokvijum 2026/27", "09.11.2026."),
])
def test_reklamacija_iz_pravih_fajlova(fajl, rok, reklamacija):
    meta = pr.detect_and_parse(pr.extract_text(str(FIXTURES / fajl)))
    assert (meta["rok"], meta["reklamacija_datum"]) == (rok, reklamacija)


def test_kolokvijum_cirilica_word():
    assert _meta(
        "РАСПОРЕД ПОЛАГАЊА ПРЕДИСПИТНИХ ОБАВЕЗА У ПРВОЈ КОЛОКВИЈУМСКОЈ НЕДЕЉИ\nУ ЗИМСКОМ СЕМЕСТРУ 2026/27\n"
        "Пријава за полагање предиспитних обавеза биће омогућена путем система е-студент од 05.11.2026. "
        "(четвртак) до 8.11.2026.године (недеља) до 23.59 часова.\nРекламације на пријаву студенти могу "
        "поднети 09.11.2026. године (понедељак)"
    ) == ("kolokvijum", "Prvi zimski kolokvijum 2026/27", ["05.11.2026.", "08.11.2026."], "09.11.2026.")


def test_kolokvijum_latinica_skolska_godina():
    assert _meta(
        "Raspored kolokvijuma u DRUGOJ kolokvijumskoj nedelji u zimskom semestru školske 2025/2026 godine. "
        "Prijava ... putem sistema e- student u periodu od 28.01.2026. (sreda) do 01.02.2026.godine"
    )[:3] == ("kolokvijum", "Drugi zimski kolokvijum 2025/26", ["28.01.2026.", "01.02.2026."])


def test_nepoznat_tekst():
    assert _meta("Obaveštenje o upisu")[0] == "nepoznat"
