import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import "../styles/Voices.css";

const ANY = "any";

const DIRECTIONS = [
  { id: "hear", label: "Listens" },
  { id: "speak", label: "Speaks" },
  { id: "both", label: "Both" },
];

const COUNTS = [
  { id: "tongue", label: "Mother tongue" },
  { id: "heading", label: "Census language heading" },
];

// Share of a district whose mother tongue is on the list, lowest to highest.
const BINS = [
  { below: 0.1, color: "#1e2f52", label: "under 10%" },
  { below: 0.25, color: "#2c596d", label: "10 to 25%" },
  { below: 0.5, color: "#3a8288", label: "25 to 50%" },
  { below: 0.75, color: "#48aca4", label: "50 to 75%" },
  { below: 0.9, color: "#56d5bf", label: "75 to 90%" },
  { below: Infinity, color: "#64ffda", label: "90% or more" },
];
const NO_DATA = "#16233d";

const binColor = (share) => BINS.find((b) => share < b.below).color;

const percent = (share) => `${(share * 100).toFixed(1)}%`;

const people = (n) => {
  if (n >= 1e6) return `${Math.round(n / 1e6).toLocaleString("en-US")} million`;
  if (n >= 1e4) return `${Math.round(n / 1e3).toLocaleString("en-US")},000`;
  return n.toLocaleString("en-US");
};

const isBucket = (tongue) =>
  tongue.n.startsWith("Other tongues under") || tongue.n.endsWith("(no tongue given)");

function readHash() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  return {
    model: params.get("m") || ANY,
    direction: params.get("d") || "hear",
    count: params.get("by") || "tongue",
    pinned: Number(params.get("at")) || null,
  };
}

// For each tongue, whether the chosen list covers it.
function coveredTongues(data, model, direction, count) {
  const index = data.models.findIndex((m) => m.id === model);
  const mask = index < 0 ? (1 << data.models.length) - 1 : 1 << index;
  const test = (entry) => {
    const hears = entry.h & mask;
    const speaks = entry.s & mask;
    if (direction === "hear") return hears !== 0;
    if (direction === "speak") return speaks !== 0;
    return index < 0 ? hears !== 0 && speaks !== 0 : (hears & speaks) !== 0;
  };
  return data.tongues.map(
    (tongue) => test(tongue) || (count === "heading" && test(data.groups[tongue.g]))
  );
}

function districtShares(data, covered) {
  const shares = new Map();
  let total = 0;
  for (const district of data.districts) {
    let sum = 0;
    for (let i = 0; i < district.t.length; i += 2) {
      if (covered[district.t[i]]) sum += district.t[i + 1];
    }
    total += sum;
    shares.set(district.id, sum / district.p);
  }
  return { shares, total };
}

const DistrictShapes = React.memo(function DistrictShapes({ shapes, shares }) {
  return shapes.districts.map((shape, i) => (
    <path
      key={i}
      d={shape.d}
      data-id={shape.id}
      fill={shares.has(shape.id) ? binColor(shares.get(shape.id)) : NO_DATA}
    />
  ));
});

function Choice({ label, options, value, onChange }) {
  return (
    <div className="voices-choice" role="group" aria-label={label}>
      <span className="voices-choice-label">{label}</span>
      <div className="voices-chips">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`voices-chip${value === option.id ? " voices-chip--on" : ""}`}
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function DistrictPanel({ data, district, share, covered, count }) {
  const byHeading = count === "heading";
  const rows = [];
  for (let i = 0; i < district.t.length && rows.length < 6; i += 2) {
    rows.push({ tongue: data.tongues[district.t[i]], index: district.t[i], count: district.t[i + 1] });
  }
  return (
    <div className="voices-panel">
      <div className="voices-panel-name">{district.n}</div>
      <div className="voices-panel-state">
        {district.st} · {district.p.toLocaleString("en-US")} people in 2011
      </div>
      <div className="voices-panel-share">
        <span className="voices-panel-number">{percent(share)}</span>{" "}
        {byHeading ? "are filed under a listed language" : "have a mother tongue on this list"}
      </div>
      <table className="voices-panel-table">
        <caption>Largest mother tongues</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.index}>
              <td>
                <span
                  className={`voices-mark${covered[row.index] ? " voices-mark--on" : ""}`}
                  aria-hidden="true"
                />
                {row.tongue.n}
                {!isBucket(row.tongue) && data.groups[row.tongue.g].n !== row.tongue.n && (
                  <span className="voices-under"> under {data.groups[row.tongue.g].n}</span>
                )}
              </td>
              <td className="voices-num">{percent(row.count / district.p)}</td>
              <td className="voices-listed">
                {covered[row.index] ? "" : "not "}
                {byHeading ? "counted" : "listed"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TongueMatrix({ data }) {
  const rows = data.tongues.filter((t) => !isBucket(t)).slice(0, 25);
  return (
    <div className="voices-matrix-scroll">
      <table className="voices-matrix">
        <thead>
          <tr>
            <th scope="col">Mother tongue</th>
            <th scope="col" className="voices-num">
              Speakers
            </th>
            {data.models.map((model) => (
              <th scope="col" key={model.id} className="voices-matrix-model">
                {model.vendor.replace(" and Bodhan AI", "")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((tongue) => (
            <tr key={tongue.n}>
              <th scope="row">
                {tongue.n}
                {data.groups[tongue.g].n !== tongue.n && (
                  <span className="voices-under"> under {data.groups[tongue.g].n}</span>
                )}
              </th>
              <td className="voices-num">{people(tongue.p)}</td>
              {data.models.map((model, i) => {
                const hears = (tongue.h >> i) & 1;
                const speaks = (tongue.s >> i) & 1;
                const text =
                  hears && speaks
                    ? "listens and speaks"
                    : hears
                      ? "listens only"
                      : speaks
                        ? "speaks only"
                        : "not listed";
                return (
                  <td key={model.id} className="voices-matrix-cell" title={text}>
                    <span className={`voices-mark${hears ? " voices-mark--on" : ""}`} />
                    <span className={`voices-mark voices-mark--round${speaks ? " voices-mark--on" : ""}`} />
                    <span className="voices-sr">{text}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Voices = () => {
  const [data, setData] = useState(null);
  const [shapes, setShapes] = useState(null);
  const [failed, setFailed] = useState(false);
  const [initial] = useState(readHash);
  const [model, setModel] = useState(initial.model);
  const [direction, setDirection] = useState(initial.direction);
  const [count, setCount] = useState(initial.count);
  const [pinned, setPinned] = useState(initial.pinned);
  const [hover, setHover] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    document.title = "Who can talk to AI? · Nithin Kumar";
    const load = (url) => fetch(url).then((res) => (res.ok ? res.json() : Promise.reject(res.status)));
    Promise.all([load("/data/voices.json"), load("/data/india-districts.json")])
      .then(([voices, map]) => {
        setData(voices);
        setShapes(map);
      })
      .catch(() => setFailed(true));
    return () => {
      document.title = "Nithin Kumar";
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ m: model, d: direction, by: count });
    if (pinned) params.set("at", pinned);
    window.history.replaceState(null, "", `#${params}`);
  }, [model, direction, count, pinned]);

  const view = useMemo(() => {
    if (!data) return null;
    const covered = coveredTongues(data, model, direction, count);
    const byTongue = districtShares(data, coveredTongues(data, model, direction, "tongue"));
    const byHeading = districtShares(data, coveredTongues(data, model, direction, "heading"));
    const byState = new Map();
    for (const district of data.districts) {
      const gap = (byHeading.shares.get(district.id) - byTongue.shares.get(district.id)) * district.p;
      byState.set(district.st, (byState.get(district.st) || 0) + gap);
    }
    const gapStates = [...byState].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return {
      covered,
      byTongue,
      byHeading,
      gapStates,
      current: count === "heading" ? byHeading : byTongue,
    };
  }, [data, model, direction, count]);

  const districtById = useMemo(
    () => (data ? new Map(data.districts.map((d) => [d.id, d])) : new Map()),
    [data]
  );

  const hindi = useMemo(() => {
    if (!data) return null;
    const group = data.groups.find((g) => g.n === "Hindi");
    const index = data.groups.indexOf(group);
    const own = data.tongues[group.t];
    const others = data.tongues.filter((t) => t.g === index && t !== own && !isBucket(t));
    return { group, own, others };
  }, [data]);

  if (failed) {
    return (
      <div className="voices-page">
        <p className="voices-lede">The data for this page did not load. Reload to try again.</p>
      </div>
    );
  }

  const modelOptions = [
    { id: ANY, label: "Any of the seven" },
    ...(data ? data.models.map((m) => ({ id: m.id, label: m.vendor.replace(" and Bodhan AI", "") })) : []),
  ];
  const chosen = data && data.models.find((m) => m.id === model);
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

  const listNames = () => {
    if (!chosen) return "at least one of the seven lists";
    if (direction === "both") return `${chosen.vendor}'s lists for ${chosen.hear.name} and ${chosen.speak.name}`;
    return `${chosen.vendor}'s list for ${chosen[direction].name}`;
  };

  const gap = view ? view.byHeading.total - view.byTongue.total : 0;

  return (
    <div className="voices-page">
      <div className="section-header">
        <Link to="/" className="back-button" aria-label="Back to the home page">
          <ArrowBackRoundedIcon />
        </Link>
        <span className="section-title">/ who can talk to AI?</span>
      </div>

      <p className="voices-lede">
        Every speech model publishes the languages it supports. This page checks seven of those
        lists against the mother tongue of each person counted in India&rsquo;s 2011 Census. The map
        shows, district by district, the share of people whose mother tongue a list names.
      </p>

      {!view || !shapes ? (
        <p className="voices-loading">Loading the Census data…</p>
      ) : (
        <>
          <div className="voices-controls">
            <Choice label="Model" options={modelOptions} value={model} onChange={setModel} />
            <Choice label="What it does" options={DIRECTIONS} value={direction} onChange={setDirection} />
            <Choice label="Count people by" options={COUNTS} value={count} onChange={setCount} />
          </div>

          <div className="voices-headline">
            <div className={`voices-stat${count === "tongue" ? " voices-stat--on" : ""}`}>
              <div className="voices-stat-number">{percent(view.byTongue.total / data.total)}</div>
              <div className="voices-stat-label">
                of people have a mother tongue named on {listNames()}
              </div>
            </div>
            <div className={`voices-stat${count === "heading" ? " voices-stat--on" : ""}`}>
              <div className="voices-stat-number">{percent(view.byHeading.total / data.total)}</div>
              <div className="voices-stat-label">
                if you count everyone the Census files under a listed language
              </div>
            </div>
            <div className="voices-stat voices-stat--gap">
              <div className="voices-stat-number">{people(gap)}</div>
              <div className="voices-stat-label">
                people sit between the two counts. The Census files their mother tongue under a
                listed language, but the list does not name it.
              </div>
            </div>
          </div>

          <div className="voices-main">
            <div className="voices-map">
              <svg
                viewBox={`0 0 ${shapes.width} ${shapes.height}`}
                role="img"
                aria-label={`Map of India's districts shaded by the share of people whose mother tongue is named on ${listNames()}. The table below gives the same information by language.`}
                onMouseMove={onMove}
                onMouseLeave={() => setHover(null)}
                onClick={onPick}
              >
                <g className="voices-districts">
                  <DistrictShapes shapes={shapes} shares={view.current.shares} />
                </g>
                <path className="voices-states" d={shapes.stateBorders} />
                {hoverShape && <path className="voices-hover" d={hoverShape.d} />}
              </svg>
              <div className="voices-legend">
                <span className="voices-legend-title">
                  {count === "heading"
                    ? "Share of each district's people filed under a listed language"
                    : "Share of each district's people whose mother tongue is on the list"}
                </span>
                <div className="voices-legend-bins">
                  {BINS.map((bin) => (
                    <span key={bin.label} className="voices-legend-bin">
                      <i style={{ background: bin.color }} />
                      {bin.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="voices-side">
              <label className="voices-search">
                <span>Find a district</span>
                <input
                  list="voices-districts"
                  value={search}
                  onChange={onSearch}
                  placeholder="Type a district name"
                />
                <datalist id="voices-districts">
                  {data.districts.map((d) => (
                    <option key={d.id} value={`${d.n}, ${d.st}`} />
                  ))}
                </datalist>
              </label>
              {shownDistrict ? (
                <DistrictPanel
                  data={data}
                  district={shownDistrict}
                  share={view.current.shares.get(shownDistrict.id)}
                  covered={view.covered}
                  count={count}
                />
              ) : (
                <p className="voices-hint">
                  Point at a district to see its mother tongues. Click to keep it open.
                </p>
              )}
              {chosen && (
                <p className="voices-source">
                  Lists used:{" "}
                  <a href={chosen.hear.url} target="_blank" rel="noopener noreferrer">
                    {chosen.hear.name}
                  </a>{" "}
                  to listen and{" "}
                  <a href={chosen.speak.url} target="_blank" rel="noopener noreferrer">
                    {chosen.speak.name}
                  </a>{" "}
                  to speak. {chosen[direction === "speak" ? "speak" : "hear"].note}
                </p>
              )}
              {!chosen && direction === "both" && (
                <p className="voices-source">
                  With all seven lists, a tongue counts when one model listens to it and one
                  speaks it. They need not be the same model.
                </p>
              )}
            </div>
          </div>

          <h2 className="voices-h2">Why the two counts differ</h2>
          <p className="voices-text">
            The Census files {people(hindi.group.p)} people under Hindi. Only {people(hindi.own.p)}{" "}
            of them named Hindi as their mother tongue. The other{" "}
            {people(hindi.group.p - hindi.own.p)} named something else:{" "}
            {hindi.others
              .slice(0, 4)
              .map((t) => `${t.n.split("/")[0]} (${people(t.p)})`)
              .join(", ")}{" "}
            and {hindi.others.length - 4} more. A list that says &ldquo;Hindi&rdquo; covers all of
            them by the Census heading and only the first group by mother tongue. For the list
            chosen above, the two counts are furthest apart in{" "}
            {view.gapStates.map(([state, n], i) => (
              <React.Fragment key={state}>
                {i === 1 && ", "}
                {i === 2 && " and "}
                {state} ({people(Math.round(n))})
              </React.Fragment>
            ))}
            .
          </p>

          <h2 className="voices-h2">The 25 largest mother tongues and who lists them</h2>
          <p className="voices-text voices-key">
            <span>
              <span className="voices-mark voices-mark--on" />
              listens (speech to text)
            </span>
            <span>
              <span className="voices-mark voices-mark--round voices-mark--on" />
              speaks (text to speech)
            </span>
            <span>
              <span className="voices-mark" />
              not on the list
            </span>
          </p>
          <TongueMatrix data={data} />

          <h2 className="voices-h2">What this does not show</h2>
          <ul className="voices-notes">
            <li>
              A name on a list says nothing about how well a model works in that language, and a
              missing name does not mean the model fails. Many people whose mother tongue is
              Bhojpuri or Marwari also speak Hindi, and a Hindi model may understand some of their
              speech. Nothing here measures that.
            </li>
            <li>
              The people are counted from the 2011 Census, the latest with published language
              tables. India had {(data.total / 1e9).toFixed(2)} billion people then.
            </li>
            <li>
              The lists were copied from each company&rsquo;s public documentation on{" "}
              {new Date(`${data.retrieved}T00:00:00`).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}{" "}
              and will change. ElevenLabs introduces its lists with &ldquo;90+ languages,
              including&rdquo;, so they may be incomplete. OpenAI publishes no list for its newest
              transcription model, so this uses Whisper&rsquo;s. Meta&rsquo;s MMS is a 2023
              research model, not a hosted product.
            </li>
            <li>
              A language counts whichever country&rsquo;s variety a list names. Nepali (Nepal) and
              Sindhi (Pakistan) count for speakers in India.
            </li>
            <li>
              Tongues are matched to lists by ISO 639-3 code. {percent(data.reviewed / data.total)}{" "}
              of people have a mother tongue that was matched by hand. The rest are small tongues
              and the Census&rsquo;s &ldquo;other&rdquo; rows, which count as not listed.
            </li>
          </ul>

          <h2 className="voices-h2">Sources</h2>
          <ul className="voices-notes">
            <li>
              People:{" "}
              <a
                href="https://censusindia.gov.in/nada/index.php/catalog/10191"
                target="_blank"
                rel="noopener noreferrer"
              >
                Census of India 2011, table C-16, population by mother tongue
              </a>
              , district rows from the 35 state files.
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
              Model lists:{" "}
              {data.models.map((m, i) => (
                <React.Fragment key={m.id}>
                  {i > 0 && ", "}
                  <a href={m.hear.url} target="_blank" rel="noopener noreferrer">
                    {m.vendor} {m.hear.name}
                  </a>
                  {m.speak.url !== m.hear.url && (
                    <>
                      {" and "}
                      <a href={m.speak.url} target="_blank" rel="noopener noreferrer">
                        {m.speak.name}
                      </a>
                    </>
                  )}
                </React.Fragment>
              ))}
              .
            </li>
            <li>
              The script that builds the data, and the table matching Census tongues to language
              codes, are in{" "}
              <a
                href="https://github.com/nithinkumar-99/personalwebsite/tree/main/scripts/voices"
                target="_blank"
                rel="noopener noreferrer"
              >
                the repository
              </a>
              .
            </li>
          </ul>
          <p className="voices-text voices-disclosure">
            I work at ElevenLabs. This page uses only public documentation and public data.
          </p>
        </>
      )}
    </div>
  );
};

export default Voices;
