import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import "../styles/Voices.css";
import "../styles/Roads.css";

const BAND_COLORS = ["#64ffda", "#b7bd79", "#ffa556", "#ff5a5c"];
const BAND_LABELS = ["within 30 minutes", "30 minutes to 1 hour", "1 to 2 hours", "more than 2 hours"];
const LEGEND_TICKS = [
  { at: 0, label: "0" },
  { at: 30, label: "30 min" },
  { at: 60, label: "1 hour" },
  { at: 120, label: "2 hours" },
  { at: 240, label: "4 hours or more" },
];

const percent = (share) => `${(share * 100).toFixed(1)}%`;

const millions = (n) =>
  n >= 1e6 ? `${Math.round(n / 1e6).toLocaleString("en-US")} million` : Math.round(n).toLocaleString("en-US");

const duration = (minutes) => {
  if (minutes === null) return "no road link";
  if (minutes < 60) return `${Math.round(minutes)} minutes`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes - hours * 60);
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
};

// Shares within 30, 60 and 120 minutes become four bands that add up to one.
const bands = (stats) => [stats[1], stats[2] - stats[1], stats[3] - stats[2], 1 - stats[3]];

function readHash() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  return {
    layer: params.get("to") === "chc" ? 1 : 0,
    pinned: Number(params.get("at")) || null,
    dots: params.get("dots") === "1",
  };
}

const DistrictShapes = React.memo(function DistrictShapes({ shapes }) {
  return shapes.districts.map((shape, i) => <path key={i} d={shape.d} data-id={shape.id} />);
});

const Dots = React.memo(function Dots({ places, layer }) {
  return places
    .filter((place) => place[2] <= layer)
    .map((place, i) => (
      <circle key={i} cx={place[0]} cy={place[1]} r={place[2] ? 1.1 : 1.7} className={place[2] ? "roads-dot--small" : ""} />
    ));
});

function BandBar({ stats }) {
  return (
    <div className="roads-bands">
      <div className="roads-bar" aria-hidden="true">
        {bands(stats).map((share, i) => (
          <i key={i} style={{ width: `${share * 100}%`, background: BAND_COLORS[i] }} />
        ))}
      </div>
      <table className="voices-panel-table">
        <tbody>
          {bands(stats).map((share, i) => (
            <tr key={i}>
              <td>
                <span className="roads-swatch" style={{ background: BAND_COLORS[i] }} aria-hidden="true" />
                {BAND_LABELS[i]}
              </td>
              <td className="voices-num">{percent(Math.max(share, 0))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DistrictPanel({ district, layer, places, target }) {
  const stats = district.a[layer];
  const hospitals = places.filter((place) => place[3] === district.id && place[2] === 0);
  return (
    <div className="voices-panel">
      <div className="voices-panel-name">{district.n}</div>
      <div className="voices-panel-state">
        {district.st} · {district.p.toLocaleString("en-US")} people in 2020
      </div>
      <div className="voices-panel-share">
        The median person is <span className="voices-panel-number">{duration(stats[0])}</span> from{" "}
        {target}
      </div>
      <BandBar stats={stats} />
      <p className="roads-listed">
        {hospitals.length === 0
          ? "No hospital from either source is inside this district."
          : `Hospitals counted in this district: ${hospitals
              .slice(0, 6)
              .map((place) => place[4] || "unnamed")
              .join("; ")}${hospitals.length > 6 ? `; and ${hospitals.length - 6} more` : ""}.`}
        {layer === 1 && ` Community health centres: ${district.h[1]}.`}
      </p>
    </div>
  );
}

const Roads = () => {
  const [data, setData] = useState(null);
  const [shapes, setShapes] = useState(null);
  const [failed, setFailed] = useState(false);
  const [initial] = useState(readHash);
  const [layer, setLayer] = useState(initial.layer);
  const [pinned, setPinned] = useState(initial.pinned);
  const [dots, setDots] = useState(initial.dots);
  const [hover, setHover] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    document.title = "All roads lead to a hospital · Nithin Kumar";
    const load = (url) => fetch(url).then((res) => (res.ok ? res.json() : Promise.reject(res.status)));
    Promise.all([load("/data/roads.json"), load("/data/india-districts.json")])
      .then(([roads, map]) => {
        setData(roads);
        setShapes(map);
      })
      .catch(() => setFailed(true));
    return () => {
      document.title = "Nithin Kumar";
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ to: layer ? "chc" : "hospital" });
    if (pinned) params.set("at", pinned);
    if (dots) params.set("dots", "1");
    window.history.replaceState(null, "", `#${params}`);
  }, [layer, pinned, dots]);

  const districtById = useMemo(
    () => (data ? new Map(data.districts.map((d) => [d.id, d])) : new Map()),
    [data]
  );

  const view = useMemo(() => {
    if (!data) return null;
    const byState = new Map();
    for (const d of data.districts) {
      const stats = d.a[layer];
      const row = byState.get(d.st) || { name: d.st, people: 0, near: 0, hour: 0, two: 0 };
      row.people += d.p;
      row.near += d.p * stats[1];
      row.hour += d.p * (1 - stats[2]);
      row.two += d.p * (1 - stats[3]);
      byState.set(d.st, row);
    }
    const states = [...byState.values()].sort((a, b) => b.hour / b.people - a.hour / a.people);
    const most = [...states].sort((a, b) => b.hour - a.hour).slice(0, 3);
    const empty = data.districts.filter((d) => d.h[0] === 0).length;
    return { states, most, empty };
  }, [data, layer]);

  if (failed) {
    return (
      <div className="voices-page">
        <p className="voices-lede">The data for this page did not load. Reload to try again.</p>
      </div>
    );
  }

  const ready = data && shapes && view;
  const current = data ? data.layers[layer] : null;
  const target = layer ? "a hospital or community health centre" : "a hospital";
  const shown = hover || pinned;
  const shownDistrict = shown ? districtById.get(shown) : null;
  const hoverShape = shapes && shown ? shapes.districts.find((s) => s.id === shown) : null;

  const onMove = (event) => {
    const id = Number(event.target.getAttribute("data-id"));
    setHover(id && districtById.has(id) ? id : null);
  };

  const onPick = (event) => {
    const id = Number(event.target.getAttribute("data-id"));
    if (id && districtById.has(id)) setPinned(id === pinned ? null : id);
  };

  const onSearch = (event) => {
    const value = event.target.value;
    setSearch(value);
    const match = data.districts.find((d) => `${d.n}, ${d.st}` === value);
    if (match) setPinned(match.id);
  };

  const gradient = data
    ? `linear-gradient(to right, ${data.ramp
        .map(([at, rgb]) => `rgb(${rgb.join(",")}) ${(at / 240) * 100}%`)
        .join(", ")})`
    : "";

  return (
    <div className="voices-page">
      <div className="section-header">
        <Link to="/" className="back-button" aria-label="Back to the home page">
          <ArrowBackRoundedIcon />
        </Link>
        <span className="section-title">/ all roads lead to a hospital</span>
      </div>

      <p className="voices-lede">
        Every road in India that is on OpenStreetMap, coloured by how long it takes to drive from
        there to the nearest hospital. The numbers below add up the same journey for everyone in
        the country, from where they live. A hospital here means a district, sub-district or
        medical college hospital. Clinics, health centres and most private hospitals are not
        counted.
      </p>

      {!ready ? (
        <p className="voices-loading">Loading the road data…</p>
      ) : (
        <>
          <div className="voices-controls">
            <div className="voices-choice" role="group" aria-label="Drive to the nearest">
              <span className="voices-choice-label">Drive to the nearest</span>
              <div className="voices-chips">
                {["Hospital", "Hospital or community health centre"].map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    className={`voices-chip${layer === i ? " voices-chip--on" : ""}`}
                    aria-pressed={layer === i}
                    onClick={() => setLayer(i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="voices-headline">
            <div className="voices-stat voices-stat--on">
              <div className="voices-stat-number">{percent(current.within[0])}</div>
              <div className="voices-stat-label">of people are within 30 minutes of {target}</div>
            </div>
            <div className="voices-stat voices-stat--gap">
              <div className="voices-stat-number">{millions(current.people * (1 - current.within[1]))}</div>
              <div className="voices-stat-label">people are more than an hour away</div>
            </div>
            <div className="voices-stat roads-stat--far">
              <div className="voices-stat-number">{millions(current.people * (1 - current.within[2]))}</div>
              <div className="voices-stat-label">people are more than two hours away</div>
            </div>
          </div>

          <div className="voices-main">
            <div className="voices-map">
              <div className="roads-map">
                <img src={current.image} alt="" className="roads-image" />
                <svg
                  viewBox={`0 0 ${shapes.width} ${shapes.height}`}
                  role="img"
                  aria-label={`Map of India's roads coloured by driving time to the nearest ${target.replace(/^a /, "")}. The table below lists the districts with the longest times.`}
                  onMouseMove={onMove}
                  onMouseLeave={() => setHover(null)}
                  onClick={onPick}
                >
                  <g className="roads-districts">
                    <DistrictShapes shapes={shapes} />
                  </g>
                  {dots && (
                    <g className="roads-dots">
                      <Dots places={data.places} layer={layer} />
                    </g>
                  )}
                  {hoverShape && <path className="voices-hover" d={hoverShape.d} />}
                </svg>
              </div>
              <div className="voices-legend">
                <span className="voices-legend-title">
                  Driving time from each road to the nearest {target.replace(/^a /, "")}
                </span>
                <div className="roads-ramp" style={{ background: gradient }} />
                <div className="roads-ticks">
                  {LEGEND_TICKS.map((tick) => (
                    <span key={tick.at} style={{ left: `${(tick.at / 240) * 100}%` }}>
                      {tick.label}
                    </span>
                  ))}
                </div>
                <span className="voices-legend-title">
                  Grey roads have no road link to one, as on some islands.
                </span>
                <label className="roads-toggle">
                  <input type="checkbox" checked={dots} onChange={(event) => setDots(event.target.checked)} />
                  Show the {layer ? "hospitals and health centres" : "hospitals"} as dots
                </label>
              </div>
            </div>

            <div className="voices-side">
              <label className="voices-search">
                <span>Find a district</span>
                <input
                  list="roads-districts"
                  value={search}
                  onChange={onSearch}
                  placeholder="Type a district name"
                />
                <datalist id="roads-districts">
                  {data.districts.map((d) => (
                    <option key={d.id} value={`${d.n}, ${d.st}`} />
                  ))}
                </datalist>
              </label>
              {shownDistrict ? (
                <DistrictPanel district={shownDistrict} layer={layer} places={data.places} target={target} />
              ) : (
                <div className="voices-panel">
                  <div className="voices-panel-name">India</div>
                  <div className="voices-panel-state">
                    {current.people.toLocaleString("en-US")} people in 2020
                  </div>
                  <div className="voices-panel-share">
                    The median person is{" "}
                    <span className="voices-panel-number">{duration(current.median)}</span> from {target}
                  </div>
                  <BandBar stats={[current.median, ...current.within]} />
                  <p className="roads-listed">
                    Point at a district to see its numbers. Click to keep it open. Districts are
                    those of the 2011 Census.
                  </p>
                </div>
              )}
            </div>
          </div>

          <h2 className="voices-h2">Where the journey is longest</h2>
          <p className="voices-text">
            The states with the most people more than an hour from {target} are{" "}
            {view.most.map((state, i) => (
              <React.Fragment key={state.name}>
                {i === 1 && ", "}
                {i === 2 && " and "}
                {state.name} ({millions(state.hour)})
              </React.Fragment>
            ))}
            . By share of people, the order is different. States and territories are those of
            2011, so Telangana is inside Andhra Pradesh and Ladakh inside Jammu &amp; Kashmir.
          </p>
          <div className="voices-matrix-scroll">
            <table className="voices-matrix roads-table">
              <thead>
                <tr>
                  <th scope="col">State or territory</th>
                  <th scope="col" className="voices-num">
                    People
                  </th>
                  <th scope="col" className="voices-num">
                    Within 30 minutes
                  </th>
                  <th scope="col" className="voices-num">
                    Over 1 hour away
                  </th>
                  <th scope="col" className="voices-num">
                    Over 2 hours away
                  </th>
                </tr>
              </thead>
              <tbody>
                {view.states.map((state) => (
                  <tr key={state.name}>
                    <th scope="row">{state.name}</th>
                    <td className="voices-num">{millions(state.people)}</td>
                    <td className="voices-num">{percent(state.near / state.people)}</td>
                    <td className="voices-num">{percent(state.hour / state.people)}</td>
                    <td className="voices-num">{percent(state.two / state.people)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="voices-h2">How the times are worked out</h2>
          <ul className="voices-notes">
            <li>
              The road network is every drivable road on OpenStreetMap in India on{" "}
              {new Date(`${data.roadsDate}T00:00:00`).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              : {(data.graph.ways / 1e6).toFixed(1)} million roads, {(data.graph.km / 1e6).toFixed(1)}{" "}
              million kilometres, joined into a network of {(data.graph.nodes / 1e6).toFixed(1)}{" "}
              million junctions.
            </li>
            <li>
              Each kind of road gets one speed:{" "}
              {Object.entries(data.speeds)
                .filter(([name]) => !name.endsWith("_link"))
                .map(([name, speed]) => `${name.replace("_", " ")} ${speed}`)
                .join(", ")}{" "}
              km/h. These are slower than the free-flow speeds routing engines assume.
            </li>
            <li>
              From every point on every road, the time shown is the quickest drive to any hospital
              counted. That is {data.sources.list.toLocaleString("en-US")} district, sub-district,
              referral and medical college hospitals from the government&rsquo;s health facility
              list, and {data.sources.osm.toLocaleString("en-US")} more from OpenStreetMap whose
              names mark them as district, civil, sadar, taluk, area or medical college hospitals.
              In {data.sources.fallbackDistricts} districts where that found nothing, I counted the{" "}
              {data.sources.fallback} OpenStreetMap hospitals with &ldquo;government&rdquo; in the
              name. The second option adds {data.sources.chc.toLocaleString("en-US")} community
              health centres.
            </li>
            <li>
              People come from WorldPop&rsquo;s 2020 estimate, which places them in 100-metre
              squares where satellite images show buildings. Each square walks in a straight line
              at {data.walkKmh} km/h to the nearest road that reaches a hospital, then drives.
            </li>
          </ul>

          <h2 className="voices-h2">How I checked it</h2>
          <ul className="voices-notes">
            {data.check && (
              <li>
                I sent {data.check.routes} random routes to{" "}
                <a href="https://project-osrm.org/" target="_blank" rel="noopener noreferrer">
                  OSRM
                </a>
                , an open-source routing engine that uses the same map with its own speeds, one-way
                rules and turn costs. My times were {data.check.median_ratio} times OSRM&rsquo;s at
                the median, and between {data.check.ratio_p10} and {data.check.ratio_p90} times for
                four routes in five. The two sets of times have a correlation of{" "}
                {data.check.correlation}. Mine are meant to be slower because of the speeds above.
              </li>
            )}
            <li>
              {data.sources.dropped.toLocaleString("en-US")} facilities whose coordinates were more
              than two kilometres from any road were left out. The rest were{" "}
              {Math.round(data.sources.snapMedian)} metres from a road at the median.
            </li>
            <li>
              {view.empty} of the {data.districts.length} districts have no hospital from either
              source inside them. Some of those are gaps in the sources, so their times may be too
              long.
            </li>
          </ul>

          <h2 className="voices-h2">What this does not show</h2>
          <ul className="voices-notes">
            <li>
              Whether the hospital has the doctor, bed or service someone needs. Private hospitals
              are not counted, apart from medical college hospitals.
            </li>
            <li>
              Traffic, weather, road condition and slope. Times in the Himalaya and the North-East
              are likely too short, because a winding hill road gets the same speed as a flat one.
              One-way streets are ignored.
            </li>
            <li>
              Roads and hospitals that are missing from the sources. Where OpenStreetMap lacks a
              road or a list lacks a hospital, the time shown is too long. The government list
              labels hospitals differently from state to state.
            </li>
            <li>
              How people really travel. Most people do not have a car, and the walk to the road is
              a straight line.
            </li>
            <li>
              Arunachal Pradesh reliably. The population estimate spreads people thinly there
              because it has little building data, and several of its hospitals have poor
              coordinates. Its numbers are the weakest on this page.
            </li>
          </ul>

          <h2 className="voices-h2">Sources</h2>
          <ul className="voices-notes">
            <li>
              Roads and some hospitals: ©{" "}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
                OpenStreetMap contributors
              </a>
              , India extract from{" "}
              <a href="https://download.geofabrik.de/asia/india.html" target="_blank" rel="noopener noreferrer">
                Geofabrik
              </a>
              .
            </li>
            <li>
              Hospitals and community health centres: the government health facility list as
              published by Esri India&rsquo;s Living Atlas, from the{" "}
              <a
                href="https://github.com/ramSeraph/indian_facilities/releases/tag/health"
                target="_blank"
                rel="noopener noreferrer"
              >
                indian_facilities
              </a>{" "}
              archive.
            </li>
            <li>
              People:{" "}
              <a
                href="https://data.worldpop.org/GIS/Population/Global_2000_2020_Constrained/2020/BSGM/IND/"
                target="_blank"
                rel="noopener noreferrer"
              >
                WorldPop 2020, constrained to buildings, adjusted to UN totals
              </a>{" "}
              (CC BY 4.0).
            </li>
            <li>
              District boundaries:{" "}
              <a
                href="https://github.com/datameet/maps/tree/master/Districts/Census_2011"
                target="_blank"
                rel="noopener noreferrer"
              >
                Census 2011 districts
              </a>{" "}
              by the DataMeet India community (CC BY 4.0).
            </li>
            <li>
              The script that builds all of this is in{" "}
              <a
                href="https://github.com/nithinkumar-99/all-roads-lead-to-a-hospital/tree/main/scripts/hospitals"
                target="_blank"
                rel="noopener noreferrer"
              >
                the repository
              </a>
              . The idea of colouring every road by where it leads is borrowed from{" "}
              <a href="https://all-roads-lead-to.netlify.app/" target="_blank" rel="noopener noreferrer">
                All Roads Lead To
              </a>
              .
            </li>
          </ul>
        </>
      )}
    </div>
  );
};

export default Roads;
