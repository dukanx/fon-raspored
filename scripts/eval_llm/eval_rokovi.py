"""Koliko dobro LLM čita FON PDF sa ispitnim rokom, u poređenju sa našim parserom?

Svaki golden PDF iz scripts/tests/fixtures šalje modelu (ceo PDF, model vidi i
tekst i sliku strane), traži JSON sa terminima i poredi ga sa *.expected.json,
koji je izlaz parsera proveren ručno. Ništa se ne menja u aplikaciji.

Pokretanje (iz korena repoa):
    pip install -r scripts/eval_llm/requirements.txt
    # ključevi u .env (ili .env.local) u korenu repoa, oba su u .gitignore:
    #   ANTHROPIC_API_KEY=...
    #   GEMINI_API_KEY=...
    #   GROQ_API_KEY=...
    python scripts/eval_llm/eval_rokovi.py                 # podrazumevani modeli
    python scripts/eval_llm/eval_rokovi.py --modeli claude-sonnet-5-5
    python scripts/eval_llm/eval_rokovi.py --samo-cena     # procena, bez poziva

Odgovori se čuvaju u scripts/eval_llm/.cache/, pa drugo pokretanje istog
modela na istom PDF-u ne košta ništa (--bez-kesa da se pozove ponovo).
"""

import argparse
import base64
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
from collections import Counter
from pathlib import Path

KOREN = Path(__file__).resolve().parents[2]
FIXTURES = KOREN / "scripts" / "tests" / "fixtures"
KES = Path(__file__).resolve().parent / ".cache"

# Golden fajlovi sa ispitnim rokovima (kolokvijumi imaju drugu tabelu).
PDF_OVI = ["ispit_feb", "ispit_jan_2027", "ispit_feb_2027", "ispit_okt_precrtano", "ispit_sept_crveno"]

# Cena u dolarima na 1M tokena (ulaz, izlaz). Razmišljanje se plaća kao izlaz.
# Claude: cenovnik Anthropic API-ja (Haiku 5.5 do 100k ulaza po pozivu).
# Gemini: ai.google.dev/pricing, plaćeni nivo; Flash i Flash-Lite imaju i
# besplatan nivo (sa ograničenjem broja poziva), tada je cena 0.
CENE = {
    "claude-haiku-5-5": (0.10, 0.50),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-opus-5-5": (4.00, 20.00),
    "gemini-3.8-flash": (0.75, 3.75),  # od 1. 1. 2027: 1.50 / 7.50
    "gemini-3.5-flash-lite": (0.30, 2.50),
    "gemini-3.1-flash-lite": (0.25, 1.50),
    # Groq: modeli bez PDF ulaza, dobijaju tekst strane (pdfplumber), bez boja.
    "openai/gpt-oss-120b": (0.33, 0.71),
    "openai/gpt-oss-20b": (0.17, 0.36),
}
PODRAZUMEVANI = ["claude-haiku-5-5", "gemini-3.8-flash", "gemini-3.5-flash-lite"]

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
    "type": "object",
    "properties": {
        "entries": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "subject": {"type": "string"},
                    "type": {"type": "string", "enum": ["P", "U"]},
                    "date": {"type": "string"},
                    "start": {"type": "string"},
                    "end": {"type": "string"},
                    "rooms": {"type": "array", "items": {"type": "string"}},
                    "note": {"type": "string"},
                },
                "required": ["subject", "type", "date", "start", "end", "rooms", "note"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["entries"],
    "additionalProperties": False,
}


ENV_FAJLOVI = [".env", ".env.local"]


def ucitaj_env():
    """Ključevi iz .env ili .env.local u korenu repoa (bez dodatnog paketa).
    Prihvata i redove sa "export " na početku."""
    for ime in ENV_FAJLOVI:
        env = KOREN / ime
        if not env.exists():
            continue
        for red in env.read_text(encoding="utf-8").splitlines():
            red = red.strip()
            if red.startswith("export "):
                red = red[len("export "):].strip()
            if not red or red.startswith("#") or "=" not in red:
                continue
            k, v = red.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def proveri_kljuceve(modeli):
    """Jasna poruka pre ijednog poziva, umesto iste greške za svaki PDF."""
    fali = []
    if any(m.startswith("claude") for m in modeli) and not os.environ.get("ANTHROPIC_API_KEY"):
        fali.append("ANTHROPIC_API_KEY")
    if any(m.startswith("gemini") for m in modeli) and not (
        os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    ):
        fali.append("GEMINI_API_KEY")
    if any(m.startswith("openai/") for m in modeli) and not os.environ.get("GROQ_API_KEY"):
        fali.append("GROQ_API_KEY")
    if fali:
        gde = ", ".join(str(KOREN / f) for f in ENV_FAJLOVI)
        postoje = [f for f in ENV_FAJLOVI if (KOREN / f).exists()]
        sys.exit(
            f"Nema ključa: {', '.join(fali)}.\n"
            f"Tražio sam u: {gde} (postoji: {', '.join(postoje) or 'nijedan'}).\n"
            f"Red treba da izgleda ovako: {fali[0]}=tvoj_kljuc"
        )


# --- pozivi modela -----------------------------------------------------------

def pozovi_claude(model, pdf_bajtovi, effort):
    import anthropic

    client = anthropic.Anthropic()
    output_config = {"format": {"type": "json_schema", "schema": SEMA}}
    if effort:
        output_config["effort"] = effort
    sadrzaj = [
        {
            "type": "document",
            "source": {
                "type": "base64",
                "media_type": "application/pdf",
                "data": base64.standard_b64encode(pdf_bajtovi).decode(),
            },
        },
        {"type": "text", "text": UPUTSTVO},
    ]
    argumenti = dict(
        model=model,
        max_tokens=64000,
        thinking={"type": "adaptive"},
        output_config=output_config,
        messages=[{"role": "user", "content": sadrzaj}],
    )
    if model in ("claude-opus-5-5", "claude-sonnet-5-5"):
        # Ako bezbednosni filter odbije zahtev, API ga sam ponovi na drugom modelu.
        with client.beta.messages.stream(
            betas=["server-side-fallback-2026-07-01"], fallbacks="default", **argumenti
        ) as s:
            poruka = s.get_final_message()
    else:
        with client.messages.stream(**argumenti) as s:
            poruka = s.get_final_message()
    if poruka.stop_reason == "refusal":
        raise RuntimeError(f"model je odbio zahtev: {poruka.stop_details}")
    if poruka.stop_reason == "max_tokens":
        raise RuntimeError("odgovor je odsečen (max_tokens)")
    tekst = next(b.text for b in poruka.content if b.type == "text")
    u = poruka.usage
    ulaz = u.input_tokens + (u.cache_read_input_tokens or 0) + (u.cache_creation_input_tokens or 0)
    return tekst, ulaz, u.output_tokens


def pozovi_gemini(model, pdf_bajtovi, effort):
    from google import genai
    from google.genai import types

    client = genai.Client()  # čita GEMINI_API_KEY
    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_json_schema=SEMA,
        max_output_tokens=65536,
        media_resolution=types.MediaResolution.MEDIA_RESOLUTION_HIGH,
    )
    if effort:
        config.thinking_config = types.ThinkingConfig(thinking_level=effort.upper())
    odgovor = client.models.generate_content(
        model=model,
        contents=[
            types.Part.from_bytes(data=pdf_bajtovi, mime_type="application/pdf"),
            UPUTSTVO,
        ],
        config=config,
    )
    m = odgovor.usage_metadata
    izlaz = (m.candidates_token_count or 0) + (m.thoughts_token_count or 0)
    return odgovor.text, m.prompt_token_count or 0, izlaz


def tekst_iz_pdf(pdf_bajtovi):
    """Tekst svake strane, redom. Ovo je sve što Groq model vidi: nema slike,
    boje ni precrtavanja, pa crvene izmene i precrtano ne može da razlikuje."""
    import io

    import pdfplumber

    strane = []
    with pdfplumber.open(io.BytesIO(pdf_bajtovi)) as pdf:
        for i, strana in enumerate(pdf.pages, 1):
            strane.append(f"--- strana {i} ---\n{strana.extract_text() or ''}")
    return "\n\n".join(strane)


def pozovi_groq(model, pdf_bajtovi, effort):
    from groq import Groq

    client = Groq()  # čita GROQ_API_KEY
    argumenti = dict(
        model=model,
        max_completion_tokens=65536,
        response_format={
            "type": "json_schema",
            "json_schema": {"name": "rok", "schema": SEMA},
        },
        messages=[{
            "role": "user",
            "content": UPUTSTVO
            + "\nIspod je tekst izvučen iz PDF-a, strana po strana. Svaki red tabele je"
            " jedan red teksta; sale koje ne stanu prelaze u sledeći red bez datuma.\n\n"
            + tekst_iz_pdf(pdf_bajtovi),
        }],
    )
    if effort:
        argumenti["reasoning_effort"] = effort
    odgovor = client.chat.completions.create(**argumenti)
    if odgovor.choices[0].finish_reason == "length":
        raise RuntimeError("odgovor je odsečen (max_completion_tokens)")
    u = odgovor.usage
    return odgovor.choices[0].message.content, u.prompt_tokens, u.completion_tokens


def pozovi(model, ime_pdf, effort, bez_kesa):
    pdf = (FIXTURES / f"{ime_pdf}.pdf").read_bytes()
    kljuc = hashlib.sha256(
        (model + (effort or "") + UPUTSTVO + json.dumps(SEMA)).encode() + pdf
    ).hexdigest()[:16]
    kes = KES / f"{model.replace('/', '_')}-{effort or 'default'}-{ime_pdf}-{kljuc}.json"
    if kes.exists() and not bez_kesa:
        return json.loads(kes.read_text(encoding="utf-8")), True
    if model.startswith("claude"):
        funkcija = pozovi_claude
    elif model.startswith("openai/"):
        funkcija = pozovi_groq
    else:
        funkcija = pozovi_gemini
    # 503/429 znači "server je zauzet": sačekaj pa probaj ponovo, do 4 puta.
    # Ništa se ne plaća za odbijen zahtev, pa je ponavljanje besplatno.
    for pokusaj, pauza in enumerate([15, 45, 90, None], 1):
        pocetak = time.time()
        try:
            tekst, ulaz, izlaz = funkcija(model, pdf, effort)
            break
        except Exception as greska:
            poruka = str(greska)
            prolazno = any(k in poruka for k in ("503", "429", "UNAVAILABLE", "RESOURCE_EXHAUSTED", "overloaded"))
            if not prolazno or pauza is None:
                raise
            print(f"  {model} / {ime_pdf}: server zauzet (pokušaj {pokusaj}), čekam {pauza}s...", flush=True)
            time.sleep(pauza)
    rezultat = {"tekst": tekst, "ulaz": ulaz, "izlaz": izlaz, "sekundi": round(time.time() - pocetak, 1)}
    KES.mkdir(exist_ok=True)
    kes.write_text(json.dumps(rezultat, ensure_ascii=False), encoding="utf-8")
    return rezultat, False


# --- poređenje sa golden fajlom ----------------------------------------------

def norm(s):
    s = unicodedata.normalize("NFC", s or "")
    return re.sub(r"\s+", " ", s).strip().casefold()


def kljuc_termina(e):
    """Termin je isti ako se poklapaju predmet, P/U, datum i vreme."""
    return (norm(e["subject"]), e["type"], e["date"], e["start"].zfill(5), e["end"].zfill(5))


def uporedi(ocekivano, dobijeno):
    ocek = Counter(kljuc_termina(e) for e in ocekivano)
    dobi = Counter(kljuc_termina(e) for e in dobijeno)
    pogodjeno = sum((ocek & dobi).values())
    fali = list((ocek - dobi).elements())
    visak = list((dobi - ocek).elements())

    # Sale i napomena se porede samo za termine koji postoje na obe strane.
    sale_ocek = {}
    for e in ocekivano:
        sale_ocek.setdefault(kljuc_termina(e), []).append((sorted(map(norm, e["rooms"])), norm(e["note"])))
    pogresne_sale, pogresna_napomena = [], 0
    for e in dobijeno:
        k = kljuc_termina(e)
        if k not in sale_ocek or not sale_ocek[k]:
            continue
        sale, napomena = sale_ocek[k].pop(0)
        if sorted(map(norm, e["rooms"])) != sale:
            pogresne_sale.append((k, sale, sorted(map(norm, e["rooms"]))))
        if norm(e["note"]) != napomena:
            pogresna_napomena += 1
    return {
        "ocekivano": len(ocekivano),
        "dobijeno": len(dobijeno),
        "pogodjeno": pogodjeno,
        "fali": fali,
        "visak": visak,
        "pogresne_sale": pogresne_sale,
        "pogresna_napomena": pogresna_napomena,
    }


def procena_tokena(ime_pdf, model=""):
    """Gruba procena pre poziva: ~2500 tokena ulaza po strani (tekst + slika),
    ~45 tokena izlaza po terminu, plus isto toliko za razmišljanje."""
    import pdfplumber

    with pdfplumber.open(FIXTURES / f"{ime_pdf}.pdf") as pdf:
        strane = len(pdf.pages)
    termina = len(json.loads((FIXTURES / f"{ime_pdf}.expected.json").read_text(encoding="utf-8")))
    po_strani = 1200 if model.startswith("openai/") else 2500  # Groq dobija samo tekst
    return strane * po_strani, termina * 90


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--modeli", nargs="+", default=PODRAZUMEVANI, help=f"izbor: {', '.join(CENE)}")
    ap.add_argument("--pdf", nargs="+", default=PDF_OVI, help="golden fajlovi (bez .pdf)")
    ap.add_argument("--effort", help="Claude i Groq: low/medium/high; Gemini: minimal/low/medium/high")
    ap.add_argument("--samo-cena", action="store_true", help="samo procena cene, bez poziva")
    ap.add_argument("--bez-kesa", action="store_true", help="pozovi model iako odgovor postoji u kešu")
    ap.add_argument("--detalji", action="store_true", help="ispiši termine koji fale, viškove i pogrešne sale")
    args = ap.parse_args()
    ucitaj_env()

    for m in args.modeli:
        if m not in CENE:
            sys.exit(f"Nepoznat model {m}. Izbor: {', '.join(CENE)}")
    if not args.samo_cena:
        proveri_kljuceve(args.modeli)

    if args.samo_cena:
        ukupno = 0.0
        for m in args.modeli:
            ci, co = CENE[m]
            cena = sum(u * ci / 1e6 + i * co / 1e6 for u, i in (procena_tokena(p, m) for p in args.pdf))
            ukupno += cena
            print(f"{m:24s} ~${cena:.3f}")
        print(f"{'ukupno':24s} ~${ukupno:.3f}  (Gemini besplatan nivo: $0)")
        return

    print(f"{'model':24s} {'PDF':16s} {'termini':>9s} {'fali':>5s} {'višak':>6s} {'sale':>5s} {'napom.':>6s} {'cena':>8s} {'s':>6s}")
    for m in args.modeli:
        ci, co = CENE[m]
        zbir = Counter()
        cena_modela = 0.0
        for ime in args.pdf:
            ocekivano = json.loads((FIXTURES / f"{ime}.expected.json").read_text(encoding="utf-8"))
            try:
                r, iz_kesa = pozovi(m, ime, args.effort, args.bez_kesa)
                dobijeno = json.loads(r["tekst"])["entries"]
            except Exception as e:  # jedan pad ne ruši ceo eval
                print(f"{m:24s} {ime:16s} GREŠKA: {e}")
                zbir["greske"] += 1
                continue
            v = uporedi(ocekivano, dobijeno)
            cena = 0.0 if iz_kesa else r["ulaz"] * ci / 1e6 + r["izlaz"] * co / 1e6
            cena_modela += cena
            for k in ("ocekivano", "pogodjeno", "pogresna_napomena"):
                zbir[k] += v[k]
            zbir["fali"] += len(v["fali"])
            zbir["visak"] += len(v["visak"])
            zbir["sale"] += len(v["pogresne_sale"])
            print(
                f"{m:24s} {ime:16s} {v['pogodjeno']:>4d}/{v['ocekivano']:<4d} {len(v['fali']):>5d} "
                f"{len(v['visak']):>6d} {len(v['pogresne_sale']):>5d} {v['pogresna_napomena']:>6d} "
                f"{'keš' if iz_kesa else f'${cena:.3f}':>8s} {r['sekundi']:>6.1f}"
            )
            if args.detalji:
                for k in v["fali"][:10]:
                    print("    fali:  ", k)
                for k in v["visak"][:10]:
                    print("    višak: ", k)
                for k, ocek_s, dob_s in v["pogresne_sale"][:10]:
                    print("    sale:  ", k[0], k[2], k[3], "treba", ocek_s, "dobio", dob_s)
        if zbir["ocekivano"]:
            tacno = zbir["pogodjeno"] - zbir["sale"]
            print(
                f"{'':24s} UKUPNO: {tacno}/{zbir['ocekivano']} potpuno tačnih termina "
                f"({100 * tacno / zbir['ocekivano']:.1f}%), izmišljenih {zbir['visak']}, "
                f"grešaka {zbir['greske']}, potrošeno ${cena_modela:.3f}\n"
            )


if __name__ == "__main__":
    main()
