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
