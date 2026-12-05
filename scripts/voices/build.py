#!/usr/bin/env python3
"""Builds the data behind the /voices page ("Who can talk to AI?").

Run from the repository root:

    python3 scripts/voices/build.py

Needs Python 3.9+ and Node (for `npx mapshaper`). Nothing else to install.

Inputs
  Census of India 2011, table C-16, population by mother tongue. One
    spreadsheet per state, downloaded from censusindia.gov.in into
    scripts/voices/.cache on the first run.
  2011 district boundaries from the DataMeet maps repository (CC BY 4.0).
  scripts/voices/census_iso.tsv   which ISO 639-3 codes name each mother tongue
  scripts/voices/model_lists.json the languages each speech model lists, as
    ISO 639-3 codes, with the page each list was copied from

Outputs
  public/data/voices.json           people per district and mother tongue,
                                    and which models list each tongue
  public/data/india-districts.json  district shapes as SVG paths

The script stops with an error if the district rows do not add up to the
state rows, or the state rows to India's 2011 population.
"""
import html
import json
import re
import subprocess
import sys
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CACHE = HERE / ".cache"
OUT = ROOT / "public" / "data"

INDIA_2011 = 1_210_854_977
CATALOG = "https://censusindia.gov.in/nada/index.php/catalog/{}"
CATALOG_IDS = range(10192, 10229)
SHP = "https://raw.githubusercontent.com/datameet/maps/master/Districts/Census_2011/2011_Dist.{}"
# Lambert conformal conic with the parameters of India's national grid (EPSG:7755).
# The boundary file misspells three names.
STATE_SPELLING = {
    "Dadara & Nagar Havelli": "Dadra & Nagar Haveli",
    "Arunanchal Pradesh": "Arunachal Pradesh",
    "Andaman & Nicobar Island": "Andaman & Nicobar Islands",
}
PROJ = "+proj=lcc +lat_1=12.472955 +lat_2=35.172806 +lat_0=24 +lon_0=80 +datum=WGS84"
MAP_WIDTH = 1000


def fetch(url, dest):
    if dest.exists() and dest.stat().st_size > 0:
        return
    print("downloading", url)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=180) as res:
        dest.write_bytes(res.read())


def download_census():
    raw = CACHE / "census"
    raw.mkdir(parents=True, exist_ok=True)
    if len(list(raw.glob("*.xlsx"))) >= 35:
        return raw
    for cid in CATALOG_IDS:
        req = urllib.request.Request(CATALOG.format(cid), headers={"User-Agent": "Mozilla/5.0"})
        page = urllib.request.urlopen(req, timeout=120).read().decode("utf8", "replace")
        m = re.search(r'https://censusindia[^"]*/download/\d+/(DDW-C16-STMT-MDDS-\d+)\.xlsx', page, re.I)
        if m:
            fetch(m.group(0), raw / (m.group(1) + ".xlsx"))
    return raw


def read_sheet(path):
    """Yields each row of the first sheet as a dict keyed by column letter."""
    z = zipfile.ZipFile(path)
    shared = z.read("xl/sharedStrings.xml").decode("utf8")
    strings = [
        html.unescape("".join(re.findall(r"<t[^>]*>([^<]*)</t>", si)))
        for si in re.findall(r"<si>(.*?)</si>", shared, flags=re.S)
    ]
    sheet = z.read("xl/worksheets/sheet1.xml").decode("utf8")
    for row in re.findall(r"<row [^>]*>(.*?)</row>", sheet, flags=re.S):
        out = {}
        for m in re.finditer(r'<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(.*?)</c>)', row, flags=re.S):
            col, attrs, body = m.groups()
            v = re.search(r"<v>([^<]*)</v>", body or "")
            t = re.search(r"<t[^>]*>([^<]*)</t>", body or "")
            val = v.group(1) if v else (html.unescape(t.group(1)) if t else "")
            if 't="s"' in attrs and v:
                val = strings[int(val)]
            out[col] = val
        yield out


def load_census(raw):
    """Returns {district code: {tongue code: people}}, tongue names, state totals."""
    districts = defaultdict(dict)
    names = {}
    state_total = defaultdict(int)
    for path in sorted(raw.glob("*.xlsx")):
        for r in read_sheet(path):
            if r.get("A") != "C0116":
                continue
            state, dist, sub = r["B"], r["C"], r["D"]
            code, name, people = r["F"], r["G"].strip(), int(float(r["H"]))
            if sub != "00000":
                continue
            if dist == "000":
                if code.endswith("000"):
                    state_total[state] += people
                continue
            names[code] = name
            districts[dist][code] = people
    return districts, names, state_total


def tidy(districts, names):
    """Splits each district into tongues that add up exactly to its population.

    The Census gives a heading row for each language (code ending 000) and a row
    for each mother tongue under it. Where the tongue rows fall short of the
    heading, the shortfall is kept as its own entry under the heading's code.
    """
    out = {}
    for dist, rows in districts.items():
        tongues = defaultdict(int)
        named = defaultdict(int)
        for code, people in rows.items():
            if not code.endswith("000"):
                tongues[code] += people
                named[code[:3]] += people
        for code, people in rows.items():
            if code.endswith("000"):
                rest = people - named[code[:3]]
                if rest < 0:
                    sys.exit(f"district {dist}: tongues under {code} exceed the heading")
                if rest:
                    tongues[code] += rest
        out[dist] = dict(tongues)
    return out


def load_iso():
    table = {}
    for line in (HERE / "census_iso.tsv").read_text(encoding="utf8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        code, name, codes = (line.split("\t") + [""])[:3]
        table[code] = (name, {c for c in codes.split(",") if c})
    return table


# Headings whose tongue goes by a different name in the Census table.
HEADING_TONGUE = {"033": "033003", "076": "076002"}


def heading_tongue(group, heading_name, names):
    """The mother tongue a language heading is named after, such as Hindi under HINDI."""
    if group in HEADING_TONGUE:
        return HEADING_TONGUE[group]
    want = re.sub(r"^\d+\s+", "", heading_name).strip().lower()
    for code, name in names.items():
        if code[:3] != group or code.endswith(("000", "999")):
            continue
        if want == name.lower() or want in [part.strip() for part in name.lower().split("/")]:
            return code
    return None


def build_voices(tongues_by_district, names, shapes):
    iso = load_iso()
    lists = json.loads((HERE / "model_lists.json").read_text(encoding="utf8"))
    models = lists["models"]

    national = defaultdict(int)
    for rows in tongues_by_district.values():
        for code, people in rows.items():
            national[code] += people
    for code, (name, _) in iso.items():
        if names.get(code) != name:
            sys.exit(f"census_iso.tsv: {code} is {names.get(code)!r} in the Census, not {name!r}")

    def masks(codes):
        hear = speak = 0
        for i, m in enumerate(models):
            if codes & set(m["hear"]["langs"]):
                hear |= 1 << i
            if codes & set(m["speak"]["langs"]):
                speak |= 1 << i
        return hear, speak

    order = sorted(national, key=lambda c: -national[c])
    index = {code: i for i, code in enumerate(order)}
    groups = sorted({c[:3] for c in order})
    group_index = {g: i for i, g in enumerate(groups)}

    tongues = []
    for code in order:
        name = names.get(code, "")
        heading = names.get(code[:3] + "000", "")
        heading_label = re.sub(r"^\d+\s+", "", heading).strip().title()
        if code.endswith("999"):
            label, codes = f"Other tongues under {heading_label}", set()
        elif code.endswith("000"):
            label, codes = f"{heading_label} (no tongue given)", set()
        else:
            label, codes = name, iso.get(code, ("", set()))[1]
        hear, speak = masks(codes)
        tongues.append({"n": label, "g": group_index[code[:3]], "p": national[code], "h": hear, "s": speak})

    group_rows = []
    for g in groups:
        heading = names[g + "000"]
        namesake = heading_tongue(g, heading, names)
        hear, speak = masks(iso.get(namesake, ("", set()))[1]) if namesake else (0, 0)
        people = sum(p for c, p in national.items() if c[:3] == g)
        group_rows.append({
            "n": re.sub(r"^\d+\s+", "", heading).strip().title(),
            "p": people, "h": hear, "s": speak,
            "t": index[namesake] if namesake else -1,
        })

    districts = []
    for dist in sorted(tongues_by_district):
        rows = tongues_by_district[dist]
        flat = []
        for code, people in sorted(rows.items(), key=lambda kv: -kv[1]):
            flat += [index[code], people]
        meta = shapes.get(int(dist), {})
        districts.append({
            "id": int(dist), "n": meta.get("name", ""), "st": meta.get("state", ""),
            "p": sum(rows.values()), "t": flat,
        })

    total = sum(d["p"] for d in districts)
    if total != INDIA_2011:
        sys.exit(f"districts add up to {total}, not {INDIA_2011}")
    reviewed = sum(national[c] for c in iso)
    out = {
        "retrieved": lists["retrieved"],
        "total": total,
        "reviewed": reviewed,
        "models": [
            {"id": m["id"], "vendor": m["vendor"], "kind": m["kind"],
             "hear": {k: m["hear"][k] for k in ("name", "url", "note")},
             "speak": {k: m["speak"][k] for k in ("name", "url", "note")}}
            for m in models
        ],
        "groups": group_rows,
        "tongues": tongues,
        "districts": districts,
    }
    (OUT / "voices.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    print(f"voices.json: {len(districts)} districts, {len(tongues)} tongues, "
          f"{reviewed / total:.2%} of people in tongues checked by hand")


def fmt(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


def line_path(points, tx, close):
    """An SVG path for one line, as a start point followed by relative steps."""
    pts = []
    for x, y in points:
        p = tx(x, y)
        if not pts or p != pts[-1]:
            pts.append(p)
    if close and len(pts) > 1 and pts[0] == pts[-1]:
        pts.pop()
    if len(pts) < (3 if close else 2):
        return ""
    out = [f"M{fmt(pts[0][0])},{fmt(pts[0][1])}l"]
    steps = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        steps.append(f"{fmt(bx - ax)},{fmt(by - ay)}")
    return out[0] + " ".join(steps) + ("z" if close else "")


def geometry_path(geom, tx):
    if geom is None:
        return ""
    kind, coords = geom["type"], geom["coordinates"]
    if kind == "Polygon":
        return "".join(line_path(r, tx, True) for r in coords)
    if kind == "MultiPolygon":
        return "".join(line_path(r, tx, True) for poly in coords for r in poly)
    lines = [coords] if kind == "LineString" else coords
    return "".join(line_path(line, tx, False) for line in lines)


def build_shapes():
    shp = CACHE / "shp"
    shp.mkdir(parents=True, exist_ok=True)
    for ext in ("shp", "dbf", "shx", "prj"):
        fetch(SHP.format(ext), shp / f"2011_Dist.{ext}")
    work = CACHE / "geo"
    work.mkdir(exist_ok=True)
    subprocess.run(
        ["npx", "-y", "mapshaper@0.6", str(shp / "2011_Dist.shp"),
         "-proj", PROJ,
         "-simplify", "visvalingam", "weighted", "3.5%", "keep-shapes",
         "-clean",
         "-o", str(work / "districts.json"), "format=geojson", "precision=1",
         "-dissolve", "ST_NM",
         "-innerlines",
         "-o", str(work / "state-lines.json"), "format=geojson", "precision=1"],
        check=True,
    )
    districts = json.loads((work / "districts.json").read_text())
    lines = json.loads((work / "state-lines.json").read_text())

    xs, ys = [], []

    def walk(c):
        if isinstance(c[0], (int, float)):
            xs.append(c[0])
            ys.append(c[1])
        else:
            for part in c:
                walk(part)

    for f in districts["features"]:
        if f["geometry"]:
            walk(f["geometry"]["coordinates"])
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    scale = MAP_WIDTH / (x1 - x0)
    height = round((y1 - y0) * scale)

    def tx(x, y):
        return round((x - x0) * scale, 1), round((y1 - y) * scale, 1)

    shapes = {}
    out = []
    for f in districts["features"]:
        p = f["properties"]
        code = int(p["censuscode"] or 0)
        d = geometry_path(f["geometry"], tx)
        out.append({"id": code, "d": d})
        if code:
            state = STATE_SPELLING.get(p["ST_NM"], p["ST_NM"])
            shapes[code] = {"name": p["DISTRICT"], "state": state}
    # mapshaper writes lines with no attributes as a bare GeometryCollection.
    border_geoms = lines.get("geometries") or [f["geometry"] for f in lines.get("features", [])]
    borders = "".join(geometry_path(g, tx) for g in border_geoms if g)
    doc = {
        "width": MAP_WIDTH, "height": height,
        "projection": {"proj": PROJ, "x0": x0, "y1": y1, "scale": scale},
        "districts": out, "stateBorders": borders,
    }
    (OUT / "india-districts.json").write_text(json.dumps(doc, separators=(",", ":")), encoding="utf8")
    print(f"india-districts.json: {len(out)} shapes, {MAP_WIDTH}x{height}")
    return shapes


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    raw = download_census()
    districts, names, state_total = load_census(raw)
    tongues = tidy(districts, names)
    states = sum(state_total.values())
    if states != INDIA_2011:
        sys.exit(f"state rows add up to {states}, not {INDIA_2011}")
    shapes = build_shapes()
    missing = sorted(int(d) for d in tongues if int(d) not in shapes)
    if missing:
        sys.exit(f"no boundary for district codes {missing}")
    build_voices(tongues, names, shapes)


if __name__ == "__main__":
    main()
