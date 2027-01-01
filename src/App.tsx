import { useEffect, useMemo, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { MapCanvas, flyHome } from "./MapCanvas";
import { isIncidentVisibleAt, matchesIncidentFilters } from "./filter";
import { loadDataset, type Dataset } from "./load";
import { CATEGORIES, type Category, type Incident } from "./schema";
import {
  CATEGORY_LABEL,
  METRIC_LABEL,
  formatBerlinClock,
  formatBerlinTime,
  formatCoord,
  formatTotalValue,
  incidentTone,
  precisionLabel,
  summaryWithoutUnconfirmedNote,
  timePrecisionLabel,
  unconfirmedReason,
} from "./format";

const SPEEDS = [1, 4, 12] as const;

function sum(incidents: Incident[], key: keyof Incident["casualties"]) {
  return incidents.reduce((total, incident) => total + incident.casualties[key], 0);
}

export function App() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [cursor, setCursor] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(4);
  const [categories, setCategories] = useState<Set<Category>>(new Set(CATEGORIES));
  const [showConfirmed, setShowConfirmed] = useState(true);
  const [showUnconfirmed, setShowUnconfirmed] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [map, setMap] = useState<MapLibreMap | null>(null);

  useEffect(() => {
    loadDataset()
      .then((loaded) => {
        setDataset(loaded);
        setCursor(Date.parse(loaded.manifest.windowEnd));
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to load dataset");
      });
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!map) return;
    const frame = window.requestAnimationFrame(() => {
      map.resize();
      map.triggerRepaint();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [map, sheetOpen, timelineOpen, selectedId]);

  const windowStart = dataset ? Date.parse(dataset.manifest.windowStart) : 0;
  const windowEnd = dataset ? Date.parse(dataset.manifest.windowEnd) : 0;
  const cursorMs = cursor ?? windowEnd;

  useEffect(() => {
    if (!playing || !dataset) return;
    const id = window.setInterval(() => {
      setCursor((current) => {
        const next = (current ?? windowStart) + speed * 60_000;
        if (next >= windowEnd) {
          setPlaying(false);
          return windowEnd;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [playing, speed, dataset, windowStart, windowEnd]);

  const filtered = useMemo(() => {
    if (!dataset) return [];
    return dataset.incidents.filter((incident) =>
      matchesIncidentFilters(incident, { categories, showConfirmed, showUnconfirmed }),
    );
  }, [dataset, categories, showConfirmed, showUnconfirmed]);

  const visible = useMemo(
    () => filtered.filter((incident) => isIncidentVisibleAt(incident, cursorMs)),
    [filtered, cursorMs],
  );

  const pulseIds = useMemo(() => {
    const appeared = visible.filter((incident) => {
      const t = Date.parse(incident.time);
      return cursorMs - t < 12 * 60_000;
    });
    return new Set(appeared.map((incident) => incident.id));
  }, [visible, cursorMs]);

  const selected = visible.find((incident) => incident.id === selectedId) ?? null;

  const histogram = useMemo(() => {
    const buckets = Array.from({ length: 48 }, () => 0);
    for (const incident of filtered) {
      const t = Date.parse(incident.time);
      if (t < windowStart || t > windowEnd) continue;
      const index = Math.min(47, Math.floor((t - windowStart) / (15 * 60_000)));
      buckets[index] += 1;
    }
    return buckets;
  }, [filtered, windowStart, windowEnd]);

  const maxBucket = Math.max(1, ...histogram);

  if (error) {
    return (
      <div className="boot">
        <p className="boot-kicker">DATASET ERROR</p>
        <p>{error}</p>
      </div>
    );
  }

  if (!dataset || cursor === null) {
    return (
      <div className="boot">
        <p className="boot-kicker">BERLIN // SILVESTER 2026/27</p>
        <p>Loading incident record…</p>
      </div>
    );
  }

  const confirmedVisible = visible.filter((incident) => incident.status === "confirmed");
  const progress = (cursorMs - windowStart) / (windowEnd - windowStart);
  const summarySources = Array.from(
    new Map(
      dataset.summary.totals
        .filter((total) => total.source)
        .map((total) => [total.source!.url, total.source!]),
    ).values(),
  );

  function toggleCategory(category: Category) {
    setCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  function selectIncident(id: string) {
    setSelectedId(id);
    if (window.innerWidth < 900) setSheetOpen(false);
    else setSheetOpen(true);
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">BERLIN</span>
          <span className="brand-sep">//</span>
          <span>SILVESTER 2026/27</span>
        </div>
        <div className="topbar-center">
          <span className="live-flag">COVERAGE TO ~03:37</span>
          <span className="topbar-meta">REPLAY 31 DEC 18:00 → 01 JAN 06:00 CET</span>
        </div>
        <div className="topbar-right">
          <span className="mono">{formatBerlinClock(now)}</span>
          <button type="button" className="text-btn" onClick={() => setAboutOpen(true)}>
            METHOD
          </button>
        </div>
      </header>

      <div className="coverage-banner">
        Interim record as of {formatBerlinTime(dataset.summary.as_of, true)} CET. Coverage currently
        runs to about 03:37 and will be updated after the morning police and fire brigade reports.
      </div>

      <div className="workspace">
        <aside className="rail">
          <section>
            <h2>Mapped incidents</h2>
            <div className="counter-grid">
              <Counter label="Incidents" value={visible.length} />
              <Counter label="Injured" value={sum(confirmedVisible, "injured")} />
              <Counter label="Officers inj." value={sum(confirmedVisible, "officers_injured")} />
              <Counter label="Arrests" value={sum(confirmedVisible, "arrests")} />
              <Counter label="Deaths" value={sum(confirmedVisible, "deaths")} />
              <Counter
                label="Fires"
                value={
                  visible.filter(
                    (incident) =>
                      incident.category === "fire" || incident.category === "vehicle_fire",
                  ).length
                }
              />
            </div>
            <p className="section-note">
              Counts from mapped incidents only. They are not the citywide night totals.
            </p>
          </section>

          <section>
            <h2>Layers</h2>
            <label className="toggle">
              <input
                type="checkbox"
                checked={showConfirmed}
                onChange={(event) => setShowConfirmed(event.target.checked)}
              />
              <span className="swatch confirmed" />
              Confirmed
            </label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={showUnconfirmed}
                onChange={(event) => setShowUnconfirmed(event.target.checked)}
              />
              <span className="swatch unconfirmed" />
              Unconfirmed social
            </label>
            <div className="legend-row">
              <span className="swatch fire" /> Fire brigade only
            </div>
          </section>

          <section>
            <h2>Categories</h2>
            <div className="filters">
              {CATEGORIES.map((category) => {
                const count = dataset.incidents.filter(
                  (incident) => incident.category === category,
                ).length;
                return (
                  <button
                    key={category}
                    type="button"
                    className={`filter ${categories.has(category) ? "on" : ""}`}
                    onClick={() => toggleCategory(category)}
                  >
                    <span>{CATEGORY_LABEL[category]}</span>
                    <span className="mono">{count}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rail-figures">
            <h2>Interim official figures</h2>
            <p className="section-note">Separate cut-off times. Figures are not additive.</p>
            <div className="fire-pair">
              {dataset.summary.totals
                .filter(
                  (total) =>
                    total.metric === "fire_brigade_fire_callouts" ||
                    total.metric === "fire_brigade_fires",
                )
                .map((total) => (
                  <article key={total.metric} className="total fire-total">
                    <div className="total-head">
                      <span>{METRIC_LABEL[total.metric] ?? total.metric}</span>
                      <span className="mono">{formatTotalValue(total.value, total.qualifier)}</span>
                    </div>
                    <p>
                      {total.scope}
                      {total.source ? (
                        <>
                          {" · "}
                          <a href={total.source.url} target="_blank" rel="noreferrer">
                            {total.source.name}
                          </a>
                        </>
                      ) : null}
                    </p>
                  </article>
                ))}
            </div>
            <div className="totals">
              {dataset.summary.totals.map((total) => (
                <article key={total.metric} className="total">
                  <div className="total-head">
                    <span>{METRIC_LABEL[total.metric] ?? total.metric}</span>
                    <span className="mono">{formatTotalValue(total.value, total.qualifier)}</span>
                  </div>
                  <p>
                    {total.scope}
                    {total.source ? (
                      <>
                        {" · "}
                        <a href={total.source.url} target="_blank" rel="noreferrer">
                          {total.source.name}
                        </a>
                      </>
                    ) : (
                      " · no source published"
                    )}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="rail-foot">
            <p>As of {formatBerlinTime(dataset.summary.as_of, true)} CET</p>
            <button type="button" className="text-btn" onClick={() => flyHome(map)}>
              RESET VIEW
            </button>
          </section>
        </aside>

        <main className="stage">
          <MapCanvas
            incidents={dataset.incidents}
            visibleIds={new Set(visible.map((incident) => incident.id))}
            selectedId={selectedId}
            pulseIds={pulseIds}
            onSelect={selectIncident}
            onReady={setMap}
          />
          <div className="hud hud-tl mono">52.5200 N&nbsp;&nbsp;13.4050 E</div>
          <div className="hud hud-tr mono">{visible.length.toString().padStart(2, "0")} ON MAP</div>
          <div className="hud hud-bl">TOP-DOWN // BEZIRKE</div>
          {selected ? (
            <article className="detail">
              <header>
                <span className={`pill ${incidentTone(selected)}`}>{selected.status}</span>
                <span className="mono">{formatBerlinTime(selected.time, true)}</span>
                <button type="button" className="text-btn" onClick={() => setSelectedId(null)}>
                  CLOSE
                </button>
              </header>
              <h3>{selected.title}</h3>
              <p className="detail-loc">
                {selected.location.label}
                <span>
                  {precisionLabel(selected.location.precision)} · {selected.location.district}
                </span>
              </p>
              <p className="mono coords">
                {formatCoord(selected.location.lat, selected.location.lng)}
              </p>
              <dl>
                <div>
                  <dt>Category</dt>
                  <dd>{CATEGORY_LABEL[selected.category]}</dd>
                </div>
                <div>
                  <dt>Severity</dt>
                  <dd className="mono">{selected.severity} / 5</dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd>{timePrecisionLabel(selected.time_precision)}</dd>
                </div>
                <div>
                  <dt>Injured</dt>
                  <dd className="mono">{selected.casualties.injured}</dd>
                </div>
                <div>
                  <dt>Officers</dt>
                  <dd className="mono">{selected.casualties.officers_injured}</dd>
                </div>
                <div>
                  <dt>Arrests</dt>
                  <dd className="mono">{selected.casualties.arrests}</dd>
                </div>
              </dl>
              {selected.status === "unconfirmed" ? (
                <p className="unconfirmed-note">
                  Why unconfirmed:{" "}
                  {unconfirmedReason(selected.summary) ??
                    "Only social posts were found for this report."}
                </p>
              ) : null}
              <p className="summary">
                {selected.status === "unconfirmed"
                  ? summaryWithoutUnconfirmedNote(selected.summary)
                  : selected.summary}
              </p>
              <ul className="sources">
                {selected.sources.map((source) => (
                  <li key={`${source.url}-${source.name}`}>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.name}
                    </a>
                    <span className="source-meta">
                      <span className="mono">{source.type}</span>
                      {source.posted_at ? (
                        <span className="mono muted">
                          {formatBerlinTime(source.posted_at, true)}
                        </span>
                      ) : null}
                      {source.has_video ? <span className="video-badge">VIDEO</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ) : null}
        </main>

        <aside className={`feed ${sheetOpen ? "open" : ""}`}>
          <div className="feed-head">
            <h2>Chronological feed</h2>
            <button
              type="button"
              className="text-btn sheet-toggle"
              onClick={() => setSheetOpen((open) => !open)}
            >
              {sheetOpen ? "HIDE" : "FEED"}
            </button>
          </div>
          <ol>
            {visible
              .slice()
              .reverse()
              .map((incident) => (
                <li key={incident.id}>
                  <button
                    type="button"
                    className={`feed-item ${selectedId === incident.id ? "active" : ""}`}
                    onClick={() => selectIncident(incident.id)}
                  >
                    <span className={`dot ${incidentTone(incident)}`} />
                    <span className="feed-time mono">{formatBerlinTime(incident.time)}</span>
                    <span className="feed-body">
                      <strong>{incident.title}</strong>
                      <em>
                        {incident.location.district} · {CATEGORY_LABEL[incident.category]}
                      </em>
                    </span>
                  </button>
                </li>
              ))}
          </ol>
        </aside>
      </div>

      <footer className={`timeline ${timelineOpen ? "open" : ""}`}>
        <div className="timeline-controls">
          <button
            type="button"
            className="play"
            onClick={() => {
              if (cursorMs >= windowEnd) setCursor(windowStart);
              setPlaying((value) => !value);
            }}
          >
            {playing ? "PAUSE" : "PLAY"}
          </button>
          <div className="speeds">
            {SPEEDS.map((value) => (
              <button
                key={value}
                type="button"
                className={speed === value ? "on" : ""}
                onClick={() => setSpeed(value)}
              >
                {value}×
              </button>
            ))}
          </div>
          <span className="mono cursor-label">
            {formatBerlinTime(new Date(cursorMs).toISOString(), true)}
          </span>
          <button
            type="button"
            className="text-btn timeline-toggle"
            onClick={() => setTimelineOpen((open) => !open)}
          >
            {timelineOpen ? "COLLAPSE" : "TIMELINE"}
          </button>
        </div>
        <div className="histogram" aria-hidden="true">
          {histogram.map((count, index) => (
            <span
              key={index}
              style={{ height: `${(count / maxBucket) * 100}%` }}
              className={index / 48 <= progress ? "past" : ""}
            />
          ))}
        </div>
        <input
          className="scrubber"
          type="range"
          min={windowStart}
          max={windowEnd}
          step={60_000}
          value={cursorMs}
          onChange={(event) => {
            setPlaying(false);
            setCursor(Number(event.target.value));
          }}
        />
        <div className="timeline-scale mono">
          <span>31 DEC 18:00</span>
          <span>00:00</span>
          <span>01 JAN 06:00</span>
        </div>
      </footer>

      <div className="mobile-bar">
        <Counter label="Incidents" value={visible.length} />
        <Counter label="Injured" value={sum(confirmedVisible, "injured")} />
        <Counter label="Arrests" value={sum(confirmedVisible, "arrests")} />
        <button type="button" className="text-btn" onClick={() => setAboutOpen(true)}>
          METHOD
        </button>
        <button type="button" className="text-btn" onClick={() => setTimelineOpen((open) => !open)}>
          TIME
        </button>
        <button type="button" className="text-btn" onClick={() => setSheetOpen(true)}>
          FEED
        </button>
      </div>

      {aboutOpen ? (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="method-title">
          <div className="modal-card">
            <header>
              <h2 id="method-title">Methodology</h2>
              <button type="button" className="text-btn" onClick={() => setAboutOpen(false)}>
                CLOSE
              </button>
            </header>
            <p>
              Coverage currently runs to about 03:37 on 1 January 2027. The map will be updated
              after the morning police and fire brigade reports. Later incidents between 03:37 and
              06:00 are not yet covered.
            </p>
            <p>
              Confirmed incidents are those reported by an official source — Polizei Berlin or
              Berliner Feuerwehr — or by at least one established news outlet. Unconfirmed incidents
              are social posts from X or Reddit with a specific place and time. They sit on a
              separate grey layer.
            </p>
            <p>
              When a confirmed report matches a social post in the same area, within about 45
              minutes, and of the same type, the social post is attached as an extra source on the
              confirmed incident.
            </p>
            <p>
              Night-wide figures are interim and use different cut-off times. The fire brigade
              reported 259 fire call-outs up to midnight, separately more than 240 fires attended as
              of 01:48, and separately more than 600 fires in the first two hours of 2027. Those
              figures are shown with their times and sources. They are not merged.
            </p>
            <p>
              Locations may be approximate. District-only reports are drawn as a wide circle, not a
              street address. The later Neukölln apartment-fire reports were merged into the
              Böhmische Straße incident once the street was published. The Gropiusstadt fire stays
              separate. Follow official police channels for public safety information. This page
              does not re-host video; source links open the original post or article.
            </p>
            <p>
              No names or faces of private people are published here beyond what official sources
              already released.
            </p>
            <h3>Interim official figures</h3>
            <p className="section-note">Separate cut-off times. Figures are not additive.</p>
            <div className="totals modal-totals">
              {dataset.summary.totals.map((total) => (
                <article key={total.metric} className="total">
                  <div className="total-head">
                    <span>{METRIC_LABEL[total.metric] ?? total.metric}</span>
                    <span className="mono">{formatTotalValue(total.value, total.qualifier)}</span>
                  </div>
                  <p>
                    {total.scope}
                    {total.source ? (
                      <>
                        {" · "}
                        <a href={total.source.url} target="_blank" rel="noreferrer">
                          {total.source.name}
                        </a>
                      </>
                    ) : (
                      " · no source published"
                    )}
                  </p>
                </article>
              ))}
            </div>
            <h3>Night-wide sources</h3>
            <ul className="sources">
              {summarySources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.name}
                  </a>
                </li>
              ))}
            </ul>
            <h3>Credits</h3>
            <p>
              Map data ©{" "}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                OpenStreetMap
              </a>{" "}
              contributors. Tiles and the dark style come from{" "}
              <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
                OpenFreeMap
              </a>
              , ©{" "}
              <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
                OpenMapTiles
              </a>
              . District boundaries are the official Berlin ALKIS data, simplified, under
              dl-de-zero-2.0.
            </p>
            <p className="section-note">
              Record compiled {formatBerlinTime(dataset.summary.as_of, true)} CET.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <div className="counter">
      <span className="mono">{value.toString().padStart(2, "0")}</span>
      <em>{label}</em>
    </div>
  );
}
