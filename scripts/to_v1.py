"""Adapter: FON podaci iz public/data -> zajednicki format v1.

Format v1 je oblik u kome bi svaki fakultet davao raspored (vidi
format-v1-primer.json uz predlog). FON ima svoj stari oblik ({god}god.json,
rokovi.json, plan.json); ovaj skript ga samo prevodi, nista ne menja u
public/data i nista u aplikaciji jos ne cita njegov izlaz.

Upotreba:
    python scripts/to_v1.py                     # stampa JSON
    python scripts/to_v1.py -o /tmp/fon-v1.json # upise u fajl
"""

import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "public" / "data"
FACULTY = {"id": "fon", "name": "Fakultet organizacionih nauka", "university": "UB"}

DAYS = {"Ponedeljak": 1, "Utorak": 2, "Sreda": 3, "Četvrtak": 4, "Petak": 5, "Subota": 6}
LATIN = str.maketrans({"đ": "dj", "Đ": "dj"})


def slug(text: str) -> str:
    """'Elektronsko poslovanje (NA)' -> 'elektronsko-poslovanje-na'."""
    t = text.translate(LATIN).lower()
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def norm(subject: str) -> str:
    """Kao norm() u lib/plan.ts (bez '(NA)', malim slovima, bez interpunkcije),
    plus bez prefiksa 'Izborni - ' koji rokovi ponekad dodaju ispred naziva."""
    s = re.sub(r"^\s*izborni\s*-\s*", "", subject.lower()).replace("(na)", "")
    return re.sub(r"[\W_]+", " ", s).strip()


def term_from_semester(semester: str) -> dict:
    """'Zimski 2026/27' -> {'id': '2026-27-Z', 'season': 'zimski', 'label': ...}."""
    m = re.match(r"(Zimski|Letnji)\s+(\d{4})/(\d{2})", semester)
    if not m:
        raise ValueError(f"Nepoznat semestar: {semester!r}")
    season, y1, y2 = m.groups()
    return {"id": f"{y1}-{y2}-{season[0]}", "season": season.lower(), "label": semester}


def plan_status(plan: dict, program: str, year: int, season: str, subject: str):
    """'obavezni' | 'izborni' | None, po istom pravilu kao planStatus u lib/plan.ts:
    za ISiT/MiO (grupe jos nisu po modulima) obavezno je samo ono sto je
    obavezno na svakom modulu tog programa."""
    if program in plan:
        modules = [plan[program]]
    else:
        modules = [m for m in plan.values() if m.get("program") == program]
    sems = [m["godine"].get(str(year), {}).get(season) for m in modules]
    sems = [s for s in sems if s]
    if not sems:
        return None
    n = norm(subject)
    has = lambda lst: any(norm(x) == n for x in lst)
    if all(has(s.get("obavezni", [])) for s in sems):
        return "obavezni"
    if any(has(s.get("obavezni", [])) or has(s.get("izborni", [])) for s in sems):
        return "izborni"
    return None


def convert(data_dir: Path = DATA) -> dict:
    years = {}
    for y in (1, 2, 3, 4):
        p = data_dir / f"{y}god.json"
        if p.exists():
            years[y] = json.loads(p.read_text(encoding="utf-8"))
    if not years:
        raise FileNotFoundError(f"Nema {{god}}god.json u {data_dir}")

    semesters = {d["semester"] for d in years.values()}
    if len(semesters) != 1:
        raise ValueError(f"Godine nisu u istom semestru: {sorted(semesters)}")
    term = term_from_semester(semesters.pop())

    plan_path = data_dir / "plan.json"
    plan = json.loads(plan_path.read_text(encoding="utf-8")) if plan_path.exists() else {}

    hasher = hashlib.sha256()
    programs, groups, courses, sessions = {}, [], {}, []

    for y, d in sorted(years.items()):
        hasher.update(json.dumps(d, ensure_ascii=False, sort_keys=True).encode())

        for code, g in d["groups"].items():
            pid = f"fon:{slug(g['program'])}"
            prog = programs.setdefault(pid, {"id": pid, "name": g["program"],
                                             "level": "OAS", "years": []})
            if y not in prog["years"]:
                prog["years"].append(y)
            groups.append({"id": f"fon:{code}", "code": code, "program_id": pid,
                           "year": y, "surname_range": g["range"]})

        program_of = {code: g["program"] for code, g in d["groups"].items()}

        for e in d["entries"]:
            cid = f"fon:{slug(e['subject'])}"
            c = courses.setdefault(cid, {
                "id": cid, "external_id": None, "name": e["subject"],
                "years": [], "semester_season": term["season"],
                "type": None, "status_by_program": {}, "elective_block": None,
            })
            if y not in c["years"]:
                c["years"].append(y)
            for code in e["groups"]:
                prog = program_of.get(code)
                if prog and f"fon:{slug(prog)}" not in c["status_by_program"]:
                    st = plan_status(plan, prog, y, term["season"], e["subject"])
                    if st:
                        c["status_by_program"][f"fon:{slug(prog)}"] = st

            sessions.append({
                "course_id": cid,
                "kind": e["type_short"],
                "day": DAYS[e["day"]],
                "start": e["start"],
                "end": e["end"],
                "room": e["room"] or None,
                "teachers": [],          # FON raspored ne navodi nastavnike
                "group_ids": [f"fon:{g}" for g in e["groups"]],
                "weeks": "all",
                "note": None,
                "raw": None,
            })

    # Ako je predmet svuda gde ga ima obavezan (ili svuda izborni), to je i njegov tip.
    for c in courses.values():
        kinds = set(c["status_by_program"].values())
        c["type"] = kinds.pop() if len(kinds) == 1 else None

    assessments = []
    rok_path = data_dir / "rokovi.json"
    if rok_path.exists():
        by_norm = {}
        for cid, c in courses.items():
            by_norm.setdefault(norm(c["name"]), set()).add(cid)
        for rok in json.loads(rok_path.read_text(encoding="utf-8")):
            for e in rok["entries"]:
                match = by_norm.get(norm(e["subject"]), set())
                assessments.append({
                    # Ispit iz predmeta koji se ovog semestra ne slusa nema course_id.
                    "course_id": next(iter(match)) if len(match) == 1 else None,
                    "course_name_raw": e["subject"],
                    "kind": rok["tip"],
                    "period": rok["rok"],
                    "variant": {"P": "pismeni", "U": "usmeni"}.get(e.get("type")),
                    "date": e["date"],
                    "start": e["start"],
                    "end": e["end"],
                    "rooms": e["rooms"],
                    "note": e["note"] or None,
                    "status": "konacni",
                })
        hasher.update(rok_path.read_bytes())

    return {
        "schema_version": 1,
        "faculty": FACULTY,
        "term": term,
        "source": {"files": sorted(f"public/data/{y}god.json" for y in years) + ["public/data/rokovi.json"],
                   "content_hash": "sha256:" + hasher.hexdigest()},
        "programs": sorted(programs.values(), key=lambda p: p["name"]),
        "groups": groups,
        "courses": sorted(courses.values(), key=lambda c: c["name"]),
        "sessions": sessions,
        "assessments": assessments,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--data", type=Path, default=DATA)
    ap.add_argument("-o", "--out", type=Path)
    a = ap.parse_args()
    out = json.dumps(convert(a.data), ensure_ascii=False, indent=2)
    if a.out:
        a.out.write_text(out + "\n", encoding="utf-8")
    else:
        print(out)


if __name__ == "__main__":
    main()
