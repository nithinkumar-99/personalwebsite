"""Builds the data behind the /roads page: driving time from every road in
India to the nearest public hospital.

Run from the repository root:

    pip install -r scripts/hospitals/requirements.txt
    python3 scripts/hospitals/build.py            # every stage
    python3 scripts/hospitals/build.py route draw # only these stages

Stages, in order:
    fetch   download the inputs into scripts/hospitals/.cache (about 1.8 GB)
    roads   read every road out of the OpenStreetMap extract
    route   build the road graph and find the time to the nearest hospital
    draw    paint the roads into public/data/roads-*.webp
    people  add up who lives how far away, by 2011 district
    check   compare a sample of routes with the OSRM routing engine

Needs about 12 GB of memory and `npx` (for mapshaper). It reads the district
boundaries and map projection that scripts/voices/build.py produces, so run
that first.

Inputs:
    Roads       OpenStreetMap, India extract from Geofabrik (ODbL)
    Hospitals   Government health facility list as republished by Esri India's
                Living Atlas (via github.com/ramSeraph/indian_facilities), plus
                hospitals on OpenStreetMap whose name marks them as a district,
                sub-district or medical college hospital. See facilities().
    People      WorldPop 2020, constrained to buildings, 100 m grid, adjusted
                to UN totals (CC BY 4.0)
    Districts   Census 2011 districts, DataMeet (CC BY 4.0)
"""

import json
import re
import subprocess
import sys
import time
import urllib.request
from array import array
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CACHE = HERE / ".cache"
OUT = ROOT / "public" / "data"
VOICES_CACHE = ROOT / "scripts" / "voices" / ".cache"

PBF_URL = "https://download.geofabrik.de/asia/india-latest.osm.pbf"
FACILITIES_URL = (
    "https://github.com/ramSeraph/indian_facilities/releases/download/health/"
    "LivingAtlas_Health_Facilities.parquet"
)
PEOPLE_URL = (
    "https://data.worldpop.org/GIS/Population/Global_2000_2020_Constrained/2020/BSGM/IND/"
    "ind_ppp_2020_UNadj_constrained.tif"
)
OSRM_URL = "https://router.project-osrm.org/route/v1/driving/"

# Assumed driving speed in km/h for each OpenStreetMap road class. These are
# deliberately lower than the defaults of routing engines, which assume free
# flow. The check stage reports how the resulting times compare with OSRM.
SPEEDS = {
    "motorway": 80,
    "trunk": 60,
    "primary": 50,
    "secondary": 40,
    "tertiary": 30,
    "unclassified": 25,
    "residential": 20,
    "road": 20,
    "service": 15,
    "track": 12,
    "living_street": 10,
    "motorway_link": 40,
    "trunk_link": 40,
    "primary_link": 35,
    "secondary_link": 30,
    "tertiary_link": 25,
}
CLASSES = list(SPEEDS)
MAJOR = {"motorway", "trunk", "primary", "secondary", "tertiary"}
WALK_KMH = 4
# People further than this from any road that reaches a hospital are counted
# as having no road link (mostly islands).
MAX_WALK_KM = 25
MAX_SNAP_M = 2000
MIN_NETWORK_NODES = 30

IMAGE_WIDTH = 2000
COLOUR_STEP_MIN = 4
PEOPLE_CELL_M = 250
BANDS = [30, 60, 120]
CHECK_ROUTES = 150

GOVERNMENT_HOSPITAL_TYPES = {
    "District Hospital",
    "Subdistrict Hospital",
    "STH",
    "Medical Colleges Hospital",
    "Referral Hospital",
}
LAYERS = [
    {"id": "hospital", "label": "Hospitals"},
    {"id": "chc", "label": "Hospitals and community health centres"},
]

# Facilities that are not general hospitals, whatever the list calls them.
NOT_GENERAL = re.compile(
    r"veterinar|animal|ayur|ayush|homeo|homoeo|unani|siddha|naturopath|"
    r"\beye\b|netra|dental|\bt\.?\s?b\.?\b|tuberculosis|lepro|mental|psychiatr|"
    r"\bphc\b|primary health|sub.?cent|dispensar|\buhp\b|health post|"
    r"maternity home|nursing|pharmacy|clinic",
    re.I,
)
COMMUNITY = re.compile(r"\bchc\b|community health", re.I)
# OpenStreetMap hospitals are added when the name says they are a district,
# sub-district or medical college hospital. A plain "Government Hospital" is
# left out because many of those are village clinics.
OSM_HOSPITAL_NAME = re.compile(
    r"\b(district|dist\.?|civil|sadar|zill?a|sub.?divisional|sub.?district|"
    r"taluk|taluka|area)\b.*\bhosp|\b(dh|dhh|sdh|gmch?)\b|"
    r"medical college|institute of medical|\baiims\b",
    re.I,
)
# Used only in districts where nothing else was found.
OSM_GOVERNMENT_NAME = re.compile(r"\b(government|goverment|govt\.?|gov\.?)\b", re.I)


def log(*parts):
    print(time.strftime("%H:%M:%S"), *parts, flush=True)


def fetch():
    CACHE.mkdir(parents=True, exist_ok=True)
    for url in (PBF_URL, FACILITIES_URL, PEOPLE_URL):
        target = CACHE / url.rsplit("/", 1)[1]
        if target.exists():
            continue
        log("downloading", url)
        part = target.with_suffix(target.suffix + ".part")
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request) as response, open(part, "wb") as out:
            while chunk := response.read(1 << 22):
                out.write(chunk)
        part.rename(target)


def projection():
    shapes = json.loads((OUT / "india-districts.json").read_text())
    return shapes["projection"], shapes["width"], shapes["height"]


def project(lon, lat):
    """Longitude and latitude to metres in the map's projection."""
    from pyproj import Transformer

    proj = projection()[0]["proj"]
    transformer = Transformer.from_crs("EPSG:4326", proj, always_xy=True)
    x = np.empty(len(lon), dtype=np.float32)
    y = np.empty(len(lon), dtype=np.float32)
    step = 5_000_000
    for start in range(0, len(lon), step):
        px, py = transformer.transform(lon[start : start + step], lat[start : start + step])
        x[start : start + step] = px
        y[start : start + step] = py
    return x, y


def is_general_hospital(name):
    return not NOT_GENERAL.search(name or "")


def roads():
    """Reads road shapes and hospitals out of the OpenStreetMap extract."""
    import osmium

    class_of = {name: index for index, name in enumerate(CLASSES)}
    coords = bytearray()
    lengths = array("I")
    classes = array("B")
    hospitals = []
    factory = osmium.geom.WKBFactory()
    reader = (
        osmium.FileProcessor(str(CACHE / "india-latest.osm.pbf"))
        .with_locations()
        .with_filter(osmium.filter.KeyFilter("highway", "amenity"))
    )
    for thing in reader:
        tags = thing.tags
        if thing.is_way() and tags.get("highway") in class_of:
            if tags.get("access") in ("no", "private") or tags.get("area") == "yes":
                continue
            try:
                line = bytes.fromhex(factory.create_linestring(thing))
            except Exception:
                continue
            coords += line[9:]
            lengths.append((len(line) - 9) // 16)
            classes.append(class_of[tags["highway"]])
            if len(lengths) % 2_000_000 == 0:
                log(len(lengths), "roads read")
        elif tags.get("amenity") == "hospital" and (thing.is_node() or thing.is_way()):
            try:
                location = thing.location if thing.is_node() else thing.nodes[0].location
                place = [round(location.lon, 5), round(location.lat, 5)]
            except Exception:
                continue
            hospitals.append(
                {
                    "name": tags.get("name:en") or tags.get("name") or "",
                    "at": place,
                }
            )
    points = np.frombuffer(bytes(coords), dtype="<f8").reshape(-1, 2)
    np.save(CACHE / "points.npy", points)
    np.save(CACHE / "way_lengths.npy", np.frombuffer(lengths, dtype=np.uint32))
    np.save(CACHE / "way_classes.npy", np.frombuffer(classes, dtype=np.uint8))
    (CACHE / "osm_hospitals.json").write_text(json.dumps(hospitals))
    log(len(lengths), "roads,", len(points), "points,", len(hospitals), "hospitals on OpenStreetMap")


def district_lookup():
    """Returns a function giving the 2011 district code at each lon, lat."""
    from rasterio.features import rasterize
    from rasterio.transform import from_origin

    source = VOICES_CACHE / "districts.geojson"
    if not source.exists():
        shp = VOICES_CACHE / "shp" / "2011_Dist.shp"
        subprocess.run(
            ["npx", "--yes", "mapshaper@0.6", str(shp), "-o", "format=geojson", str(source)],
            check=True,
        )
    features = json.loads(source.read_text())["features"]
    shapes = [
        (f["geometry"], int(f["properties"]["censuscode"]))
        for f in features
        if f["geometry"] and f["properties"].get("censuscode")
    ]
    west, north, cell = 67.5, 37.5, 1 / 120
    rows, cols = round((north - 6) / cell), round((98 - west) / cell)
    grid = rasterize(
        shapes, out_shape=(rows, cols), transform=from_origin(west, north, cell, cell),
        fill=0, dtype="int32",
    )

    def lookup(lon, lat):
        col = np.floor((np.asarray(lon) - west) / cell).astype(np.int64)
        row = np.floor((north - np.asarray(lat)) / cell).astype(np.int64)
        inside = (row >= 0) & (row < rows) & (col >= 0) & (col < cols)
        codes = np.zeros(len(col), dtype=np.int32)
        codes[inside] = grid[row[inside], col[inside]]
        return codes

    return lookup


def facilities():
    """The places people are routed to.

    Each has a layer ("hospital" or "chc"), a source ("list", "osm" or
    "fallback") and the code of the 2011 district it is in.
    """
    import pyarrow.parquet as pq

    lookup = district_lookup()

    def district(place):
        return int(lookup([place[0]], [place[1]])[0])

    table = pq.read_table(
        CACHE / "LivingAtlas_Health_Facilities.parquet",
        columns=["facilityname", "facilitytype", "typeofproperty", "bbox"],
    ).to_pylist()
    found = []
    for row in table:
        name = (row["facilityname"] or "").strip()
        kind = row["facilitytype"]
        place = [row["bbox"]["xmin"], row["bbox"]["ymin"]]
        if kind == "Community Health Centre":
            found.append({"name": name, "at": place, "layer": "chc", "from": "list"})
            continue
        listed = kind in GOVERNMENT_HOSPITAL_TYPES or (
            kind == "Hospital" and row["typeofproperty"] == "Public"
        )
        if listed and is_general_hospital(name) and not COMMUNITY.search(name):
            found.append({"name": name, "at": place, "layer": "hospital", "from": "list"})
    mapped = [
        {**row, "name": row["name"].strip()}
        for row in json.loads((CACHE / "osm_hospitals.json").read_text())
        if is_general_hospital(row["name"]) and not COMMUNITY.search(row["name"])
    ]
    for row in mapped:
        if OSM_HOSPITAL_NAME.search(row["name"]):
            found.append({"name": row["name"], "at": row["at"], "layer": "hospital", "from": "osm"})
    found = [f for f in found if 68 < f["at"][0] < 98 and 6 < f["at"][1] < 38]
    for f in found:
        f["district"] = district(f["at"])
    covered = {f["district"] for f in found if f["layer"] == "hospital"}
    for row in mapped:
        code = district(row["at"])
        if code and code not in covered and OSM_GOVERNMENT_NAME.search(row["name"]):
            found.append(
                {"name": row["name"], "at": row["at"], "layer": "hospital",
                 "from": "fallback", "district": code}
            )
    return found


def route():
    """Builds the road graph and finds the time to the nearest hospital."""
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import connected_components, dijkstra
    from scipy.spatial import cKDTree

    points = np.load(CACHE / "points.npy")
    lengths = np.load(CACHE / "way_lengths.npy").astype(np.int64)
    classes = np.load(CACHE / "way_classes.npy")
    total = len(points)
    log(total, "points")

    # Two road points at the same coordinates are the same place.
    key = (np.round(points[:, 0] * 1e7).astype(np.int64) << 32) | np.round(
        points[:, 1] * 1e7
    ).astype(np.int64)
    _, first, place = np.unique(key, return_index=True, return_inverse=True)
    del key
    place = place.astype(np.int32)
    x, y = project(points[:, 0], points[:, 1])
    log(len(first), "distinct places")

    starts = np.concatenate(([0], np.cumsum(lengths)[:-1]))
    ends = starts + lengths - 1
    way = np.repeat(np.arange(len(lengths), dtype=np.int32), lengths)
    speed = np.array([SPEEDS[name] for name in CLASSES], dtype=np.float32)[classes]
    metres_per_minute = np.repeat(speed, lengths) * (1000 / 60)
    step = np.zeros(total, dtype=np.float32)
    step[1:] = np.hypot(np.diff(x), np.diff(y))
    step[starts] = 0
    minutes = np.cumsum(step / metres_per_minute, dtype=np.float64)
    del metres_per_minute

    # Only junctions and road ends become graph nodes. Points along a road
    # get their time from the two nodes either side.
    shared = np.bincount(place, minlength=len(first)) > 1
    is_node = shared[place]
    is_node[starts] = True
    is_node[ends] = True
    del shared
    node_at = np.flatnonzero(is_node)
    used = np.zeros(len(first), dtype=bool)
    used[place[node_at]] = True
    node_id = (np.cumsum(used) - 1).astype(np.int32)
    count = int(used.sum())
    node_lonlat = points[first[used]]
    node_xy = np.column_stack([x[first[used]], y[first[used]]])
    del points, first, used
    log(count, "graph nodes")

    a, b = node_at[:-1], node_at[1:]
    same = way[a] == way[b]
    u = node_id[place[a[same]]]
    v = node_id[place[b[same]]]
    w = minutes[b[same]] - minutes[a[same]]
    keep = u != v
    low, high, w = np.minimum(u, v)[keep], np.maximum(u, v)[keep], w[keep]
    order = np.lexsort((w, high, low))
    low, high, w = low[order], high[order], w[order]
    fresh = np.ones(len(low), dtype=bool)
    fresh[1:] = (low[1:] != low[:-1]) | (high[1:] != high[:-1])
    low, high, w = low[fresh], high[fresh], np.maximum(w[fresh], 1e-6)
    graph = csr_matrix(
        (np.concatenate([w, w]), (np.concatenate([low, high]), np.concatenate([high, low]))),
        shape=(count, count),
    )
    del a, b, same, u, v, w, low, high, order, fresh
    log(graph.nnz // 2, "graph edges")
    (CACHE / "graph.json").write_text(
        json.dumps(
            {
                "ways": len(lengths),
                "km": round(float(step.sum(dtype=np.float64)) / 1000),
                "nodes": count,
                "edges": int(graph.nnz // 2),
            }
        )
    )

    np.save(CACHE / "x.npy", x)
    np.save(CACHE / "y.npy", y)
    np.save(CACHE / "node_lonlat.npy", node_lonlat)

    places = facilities()
    lonlat = np.array([f["at"] for f in places])
    fx, fy = project(lonlat[:, 0], lonlat[:, 1])
    # OpenStreetMap has many short stretches of road that join nothing else,
    # such as a driveway inside a hospital compound. A hospital is attached
    # to the nearest road that is part of a real network.
    _, network = connected_components(graph, directed=False)
    joined = np.flatnonzero(np.bincount(network)[network] >= MIN_NETWORK_NODES)
    tree = cKDTree(node_xy[joined], balanced_tree=False, compact_nodes=False)
    gap, nearest = tree.query(np.column_stack([fx, fy]))
    nearest = joined[nearest]
    del tree, network
    for f, metres, node, px, py in zip(places, gap, nearest, fx, fy):
        f["snap"] = float(metres)
        f["node"] = int(node)
        f["xy"] = [float(px), float(py)]
    (CACHE / "facilities.json").write_text(json.dumps(places))

    # Position of the graph node before and after every road point.
    index = np.arange(total, dtype=np.int32)
    before = np.maximum.accumulate(np.where(is_node, index, 0))
    after = np.minimum.accumulate(np.where(is_node, index, total - 1)[::-1])[::-1]
    del index, is_node
    node_before = node_id[place[before]]
    node_after = node_id[place[after]]
    lead = (minutes - minutes[before]).astype(np.float32)
    tail = (minutes[after] - minutes).astype(np.float32)
    del before, after, minutes, place, node_id

    chosen = set()
    for layer in LAYERS:
        chosen |= {layer["id"]}
        sources = np.unique(
            [f["node"] for f in places if f["layer"] in chosen and f["snap"] <= MAX_SNAP_M]
        )
        log(layer["id"], len(sources), "hospital nodes")
        reach, _, origin = dijkstra(
            graph, directed=True, indices=sources, min_only=True, return_predecessors=True
        )
        log(layer["id"], "share of nodes reached", round(float(np.isfinite(reach).mean()), 4))
        np.save(CACHE / f"node_minutes_{layer['id']}.npy", reach.astype(np.float32))
        np.save(CACHE / f"node_origin_{layer['id']}.npy", origin.astype(np.int32))
        along = np.minimum(reach[node_before] + lead, reach[node_after] + tail)
        np.save(CACHE / f"minutes_{layer['id']}.npy", along.astype(np.float32))
        del reach, origin, along


RAMP = [
    (0, (214, 255, 244)),
    (10, (100, 255, 218)),
    (30, (38, 150, 160)),
    (60, (255, 209, 102)),
    (120, (255, 120, 70)),
    (240, (255, 61, 113)),
]
NO_ROUTE = (92, 108, 148)


def colours(minutes):
    stops = np.array([s for s, _ in RAMP], dtype=np.float32)
    out = np.empty((len(minutes), 3), dtype=np.uint8)
    capped = np.clip(minutes, stops[0], stops[-1])
    for channel in range(3):
        values = np.array([c[channel] for _, c in RAMP], dtype=np.float32)
        out[:, channel] = np.interp(capped, stops, values)
    out[~np.isfinite(minutes)] = NO_ROUTE
    return out


def draw():
    """Paints every road, coloured by its time to the nearest hospital."""
    from PIL import Image

    proj, width, height = projection()
    scale = proj["scale"] * IMAGE_WIDTH / width
    wide, tall = IMAGE_WIDTH, round(height * IMAGE_WIDTH / width)
    x = np.load(CACHE / "x.npy")
    y = np.load(CACHE / "y.npy")
    px = (x - proj["x0"]) * scale
    py = (proj["y1"] - y) * scale
    del x, y
    lengths = np.load(CACHE / "way_lengths.npy").astype(np.int64)
    classes = np.load(CACHE / "way_classes.npy")
    minor = np.array([name not in MAJOR for name in CLASSES])[classes]
    minor = np.repeat(minor, lengths)
    starts = np.concatenate(([0], np.cumsum(lengths)[:-1]))

    # Segments longer than a pixel get extra points so lines have no gaps.
    span = np.zeros(len(px), dtype=np.float32)
    span[1:] = np.hypot(np.diff(px), np.diff(py))
    span[starts] = 0
    long = np.flatnonzero(span > 1)
    pieces = np.ceil(span[long]).astype(np.int64)
    end = np.repeat(long, pieces)
    offset = np.arange(len(end)) - np.repeat(np.cumsum(pieces) - pieces, pieces)
    part = (offset / np.repeat(pieces, pieces)).astype(np.float32)
    fill_x = px[end - 1] + (px[end] - px[end - 1]) * part
    fill_y = py[end - 1] + (py[end] - py[end - 1]) * part

    def cells(cx, cy):
        col = np.clip(cx.astype(np.int32), 0, wide - 1)
        row = np.clip(cy.astype(np.int32), 0, tall - 1)
        return row * wide + col

    at = np.concatenate([cells(px, py), cells(fill_x, fill_y)])
    weight = np.concatenate([minor, minor[end]]).astype(np.uint8)
    rank = np.full(wide * tall, 2, dtype=np.uint8)
    np.minimum.at(rank, at, weight)
    del px, py, fill_x, fill_y, span

    for layer in LAYERS:
        minutes = np.load(CACHE / f"minutes_{layer['id']}.npy")
        with np.errstate(invalid="ignore"):
            along = minutes[end - 1] + (minutes[end] - minutes[end - 1]) * part
        along[~np.isfinite(along)] = np.inf
        best = np.full(wide * tall, np.inf, dtype=np.float32)
        np.minimum.at(best, at, np.concatenate([minutes, along]))
        image = np.zeros((wide * tall, 4), dtype=np.uint8)
        drawn = rank < 2
        # Rounding the time keeps the picture to a few dozen colours, which
        # more than halves the file size.
        image[drawn, :3] = colours(np.round(best[drawn] / COLOUR_STEP_MIN) * COLOUR_STEP_MIN)
        image[drawn, 3] = np.where(rank[drawn] == 0, 255, 150)
        name = f"roads-{layer['id']}.webp"
        Image.fromarray(image.reshape(tall, wide, 4), "RGBA").save(
            OUT / name, "WEBP", lossless=True, method=6
        )
        log(name, (OUT / name).stat().st_size // 1024, "KB")


def summarise(minutes, people):
    """Shares of people by time band, and the time for the median person."""
    total = float(people.sum())
    if total <= 0:
        return None
    linked = np.isfinite(minutes)
    order = np.argsort(minutes)
    running = np.cumsum(people[order])
    median = float(minutes[order][np.searchsorted(running, total / 2)])
    within = [float(people[linked & (minutes <= band)].sum()) / total for band in BANDS]
    return {
        "median": round(median, 1) if np.isfinite(median) else None,
        "within": [round(share, 4) for share in within],
        "unlinked": round(float(people[~linked].sum()) / total, 4),
    }


def people():
    """Adds up who lives how far from a hospital, by district."""
    from scipy.ndimage import distance_transform_edt

    import rasterio
    from rasterio.windows import Window

    lons, lats, counts = [], [], []
    with rasterio.open(CACHE / PEOPLE_URL.rsplit("/", 1)[1]) as source:
        transform = source.transform
        for top in range(0, source.height, 2048):
            window = Window(0, top, source.width, min(2048, source.height - top))
            block = source.read(1, window=window)
            rows, cols = np.nonzero(block > 0)
            counts.append(block[rows, cols].astype(np.float64))
            lons.append(transform.c + (cols + 0.5) * transform.a)
            lats.append(transform.f + (rows + top + 0.5) * transform.e)
    lon, lat, count = np.concatenate(lons), np.concatenate(lats), np.concatenate(counts)
    del lons, lats, counts
    cx, cy = project(lon, lat)
    district = district_lookup()(lon, lat)
    del lon, lat
    log(len(count), "populated squares")
    log(round(count.sum() / 1e6, 1), "million people;",
        round(count[district == 0].sum() / 1e6, 1), "million outside the district shapes")

    x = np.load(CACHE / "x.npy")
    y = np.load(CACHE / "y.npy")
    x0, y0 = float(x.min()) - 1000, float(y.min()) - 1000
    wide = int((float(x.max()) + 1000 - x0) // PEOPLE_CELL_M) + 1
    tall = int((float(y.max()) + 1000 - y0) // PEOPLE_CELL_M) + 1
    road_cell = ((y - y0) // PEOPLE_CELL_M).astype(np.int64) * wide + (
        (x - x0) // PEOPLE_CELL_M
    ).astype(np.int64)
    del x, y
    col = np.clip(((cx - x0) // PEOPLE_CELL_M).astype(np.int64), 0, wide - 1)
    row = np.clip(((cy - y0) // PEOPLE_CELL_M).astype(np.int64), 0, tall - 1)

    places = json.loads((CACHE / "facilities.json").read_text())
    names = json.loads((OUT / "voices.json").read_text())["districts"]
    result = {"layers": [], "districts": []}
    per_district = {d["id"]: {"id": d["id"], "n": d["n"], "st": d["st"], "a": []} for d in names}

    for layer in LAYERS:
        minutes = np.load(CACHE / f"minutes_{layer['id']}.npy")
        best = np.full(wide * tall, np.inf, dtype=np.float32)
        np.minimum.at(best, road_cell, minutes)
        del minutes
        best = best.reshape(tall, wide)
        near = distance_transform_edt(
            ~np.isfinite(best), return_distances=False, return_indices=True
        )
        near_row, near_col = near[0][row, col], near[1][row, col]
        del near
        walk_m = np.hypot(near_row - row, near_col - col) * PEOPLE_CELL_M
        total = best[near_row, near_col] + walk_m / (WALK_KMH * 1000 / 60)
        total[walk_m > MAX_WALK_KM * 1000] = np.inf
        del best

        summary = summarise(total, count)
        summary["people"] = round(float(count.sum()))
        summary["id"] = layer["id"]
        summary["label"] = layer["label"]
        result["layers"].append(summary)
        log(layer["id"], summary)

        order = np.argsort(district, kind="stable")
        edges = np.flatnonzero(np.diff(district[order])) + 1
        for chunk in np.split(order, edges):
            code = int(district[chunk[0]])
            if code not in per_district:
                continue
            stats = summarise(total[chunk], count[chunk])
            entry = per_district[code]
            entry["p"] = round(float(count[chunk].sum()))
            entry["a"].append([stats["median"], *stats["within"], stats["unlinked"]])

    # Which district each hospital is in, read off the same grid.
    proj = projection()[0]
    scale = proj["scale"]
    dots = []
    counts = {}
    for f in places:
        if f["snap"] > MAX_SNAP_M:
            continue
        code = f["district"]
        layer = 0 if f["layer"] == "hospital" else 1
        dots.append(
            [
                round((f["xy"][0] - proj["x0"]) * scale, 1),
                round((proj["y1"] - f["xy"][1]) * scale, 1),
                layer,
                code,
                f["name"][:60],
            ]
        )
        key = (code, layer)
        counts[key] = counts.get(key, 0) + 1
    for code, entry in per_district.items():
        entry["h"] = [counts.get((code, 0), 0), counts.get((code, 1), 0)]
    result["districts"] = [d for d in per_district.values() if d["a"]]
    result["places"] = dots
    result["sources"] = {
        "list": sum(1 for f in places if f["from"] == "list" and f["layer"] == "hospital"),
        "osm": sum(1 for f in places if f["from"] == "osm"),
        "fallback": sum(1 for f in places if f["from"] == "fallback"),
        "fallbackDistricts": len({f["district"] for f in places if f["from"] == "fallback"}),
        "chc": sum(1 for f in places if f["layer"] == "chc"),
        "dropped": sum(1 for f in places if f["snap"] > MAX_SNAP_M),
        "snapMedian": round(float(np.median([f["snap"] for f in places if f["snap"] <= MAX_SNAP_M]))),
    }
    (CACHE / "people.json").write_text(json.dumps(result))


def check():
    """Compares a random sample of routes with the public OSRM server."""
    rng = np.random.default_rng(2011)
    lonlat = np.load(CACHE / "node_lonlat.npy")
    minutes = np.load(CACHE / "node_minutes_hospital.npy")
    origin = np.load(CACHE / "node_origin_hospital.npy")
    usable = np.flatnonzero(np.isfinite(minutes) & (minutes > 10))
    rows = []
    for node in rng.choice(usable, size=CHECK_ROUTES * 2, replace=False):
        if len(rows) >= CHECK_ROUTES:
            break
        a, b = lonlat[node], lonlat[origin[node]]
        url = f"{OSRM_URL}{a[0]:.6f},{a[1]:.6f};{b[0]:.6f},{b[1]:.6f}?overview=false"
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "personalwebsite-check"})
            with urllib.request.urlopen(request, timeout=30) as response:
                answer = json.loads(response.read())
            found = answer["routes"][0]
        except Exception as error:
            log("skipped a route:", error)
            time.sleep(2)
            continue
        rows.append(
            {
                "from": [round(float(a[0]), 5), round(float(a[1]), 5)],
                "to": [round(float(b[0]), 5), round(float(b[1]), 5)],
                "minutes": round(float(minutes[node]), 1),
                "osrm_minutes": round(found["duration"] / 60, 1),
                "osrm_km": round(found["distance"] / 1000, 1),
            }
        )
        time.sleep(1)
    ratio = np.array([r["minutes"] / r["osrm_minutes"] for r in rows if r["osrm_minutes"] > 0])
    mine = np.array([r["minutes"] for r in rows])
    theirs = np.array([r["osrm_minutes"] for r in rows])
    summary = {
        "routes": len(rows),
        "median_ratio": round(float(np.median(ratio)), 2),
        "ratio_p10": round(float(np.percentile(ratio, 10)), 2),
        "ratio_p90": round(float(np.percentile(ratio, 90)), 2),
        "correlation": round(float(np.corrcoef(mine, theirs)[0, 1]), 3),
        "median_minutes": round(float(np.median(mine)), 1),
        "median_osrm_minutes": round(float(np.median(theirs)), 1),
    }
    log(summary)
    (HERE / "osrm_check.json").write_text(json.dumps({"summary": summary, "routes": rows}, indent=1))


def publish():
    """Writes public/data/roads.json from the cached results."""
    result = json.loads((CACHE / "people.json").read_text())
    check_file = HERE / "osrm_check.json"
    stamp = time.strftime("%Y-%m-%d", time.gmtime((CACHE / "india-latest.osm.pbf").stat().st_mtime))
    data = {
        "roadsDate": stamp,
        "graph": json.loads((CACHE / "graph.json").read_text()),
        "speeds": SPEEDS,
        "walkKmh": WALK_KMH,
        "bands": BANDS,
        "ramp": RAMP,
        "layers": [
            {**layer, "image": f"/data/roads-{layer['id']}.webp"} for layer in result["layers"]
        ],
        "sources": result["sources"],
        "check": json.loads(check_file.read_text())["summary"] if check_file.exists() else None,
        "districts": result["districts"],
        "places": result["places"],
    }
    target = OUT / "roads.json"
    target.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    log("roads.json", target.stat().st_size // 1024, "KB")


STAGES = {
    "fetch": fetch,
    "roads": roads,
    "route": route,
    "draw": draw,
    "people": people,
    "check": check,
    "publish": publish,
}

if __name__ == "__main__":
    wanted = sys.argv[1:] or list(STAGES)
    unknown = [name for name in wanted if name not in STAGES]
    if unknown:
        sys.exit(f"Unknown stage: {', '.join(unknown)}. Choose from {', '.join(STAGES)}.")
    for name in wanted:
        log("stage", name)
        STAGES[name]()
