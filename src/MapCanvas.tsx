import { useEffect, useRef } from "react";
import { Map, setWorkerUrl, type GeoJSONSource, type MapLayerMouseEvent } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { assetUrl } from "./assetUrl";
import type { Incident } from "./schema";
import { incidentTone } from "./format";

setWorkerUrl(workerUrl);

const BERLIN_CENTER: [number, number] = [13.405, 52.52];

type Props = {
  incidents: Incident[];
  visibleIds: Set<string>;
  selectedId: string | null;
  pulseIds: Set<string>;
  onSelect: (id: string) => void;
  onReady?: (map: Map) => void;
};

function toFeatureCollection(
  incidents: Incident[],
  visibleIds: Set<string>,
  pulseIds: Set<string>,
) {
  return {
    type: "FeatureCollection" as const,
    features: incidents
      .filter((incident) => visibleIds.has(incident.id))
      .map((incident) => ({
        type: "Feature" as const,
        properties: {
          id: incident.id,
          tone: incidentTone(incident),
          severity: incident.severity,
          precision: incident.location.precision,
          pulse: pulseIds.has(incident.id) ? 1 : 0,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [incident.location.lng, incident.location.lat],
        },
      })),
  };
}

export function MapCanvas({
  incidents,
  visibleIds,
  selectedId,
  pulseIds,
  onSelect,
  onReady,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const radarRef = useRef<HTMLCanvasElement | null>(null);
  const incidentsRef = useRef(incidents);
  const visibleRef = useRef(visibleIds);
  const pulseRef = useRef(pulseIds);
  const selectRef = useRef(onSelect);

  useEffect(() => {
    incidentsRef.current = incidents;
    visibleRef.current = visibleIds;
    pulseRef.current = pulseIds;
    selectRef.current = onSelect;
  }, [incidents, visibleIds, pulseIds, onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = new Map({
      container,
      style: assetUrl("/geo/dark-style.json"),
      center: BERLIN_CENTER,
      zoom: window.innerWidth < 900 ? 10.15 : 10.72,
      minZoom: 9.4,
      maxZoom: 15.5,
      maxBounds: [
        [12.85, 52.28],
        [13.95, 52.78],
      ],
      pitch: 0,
      bearing: 0,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    });
    mapRef.current = map;
    onReady?.(map);

    const resize = () => map.resize();
    window.addEventListener("resize", resize);
    const observer = new ResizeObserver(() => {
      map.resize();
      map.triggerRepaint();
    });
    observer.observe(container);
    map.on("load", () => {
      map.resize();
      map.addSource("bezirke", { type: "geojson", data: assetUrl("/geo/bezirke.geojson") });
      map.addSource("bezirk-labels", {
        type: "geojson",
        data: assetUrl("/geo/bezirk-labels.geojson"),
      });
      map.addSource("incidents", {
        type: "geojson",
        data: toFeatureCollection(incidentsRef.current, visibleRef.current, pulseRef.current),
      });

      map.addLayer({
        id: "bezirke-fill",
        type: "fill",
        source: "bezirke",
        paint: {
          "fill-color": "#0d171c",
          "fill-opacity": 0.18,
        },
      });
      map.addLayer({
        id: "bezirke-line",
        type: "line",
        source: "bezirke",
        paint: {
          "line-color": "#3a5560",
          "line-width": 0.8,
          "line-opacity": 0.55,
        },
      });
      map.addLayer({
        id: "bezirk-labels",
        type: "symbol",
        source: "bezirk-labels",
        layout: {
          "text-field": ["get", "short"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 10,
          "text-letter-spacing": 0.16,
          "text-transform": "uppercase",
          "text-max-width": 8,
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#6f8791",
          "text-halo-color": "#07090b",
          "text-halo-width": 1.2,
          "text-opacity": 0.78,
        },
      });

      map.addLayer({
        id: "incident-district",
        type: "circle",
        source: "incidents",
        filter: ["==", ["get", "precision"], "district"],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "severity"], 1, 28, 5, 52],
          "circle-color": [
            "match",
            ["get", "tone"],
            "fire",
            "#e8a317",
            "unconfirmed",
            "#8b939c",
            "#ff3b30",
          ],
          "circle-opacity": ["match", ["get", "tone"], "unconfirmed", 0.22, 0.16],
          "circle-stroke-width": 1.2,
          "circle-stroke-color": [
            "match",
            ["get", "tone"],
            "fire",
            "#e8a317",
            "unconfirmed",
            "#8b939c",
            "#ff3b30",
          ],
          "circle-stroke-opacity": ["match", ["get", "tone"], "unconfirmed", 0.85, 0.45],
        },
      });

      map.addLayer({
        id: "incident-halo",
        type: "circle",
        source: "incidents",
        filter: ["!=", ["get", "precision"], "district"],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "severity"], 1, 10, 5, 18],
          "circle-color": [
            "match",
            ["get", "tone"],
            "fire",
            "#e8a317",
            "unconfirmed",
            "#8b939c",
            "#ff3b30",
          ],
          "circle-opacity": 0.18,
          "circle-blur": 0.4,
        },
      });

      map.addLayer({
        id: "incident-core",
        type: "circle",
        source: "incidents",
        filter: ["!=", ["get", "precision"], "district"],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "severity"], 1, 3.5, 5, 7],
          "circle-color": [
            "match",
            ["get", "tone"],
            "fire",
            "#e8a317",
            "unconfirmed",
            "#c5ced6",
            "#ff3b30",
          ],
          "circle-stroke-width": 1,
          "circle-stroke-color": "#07090b",
        },
      });

      map.addLayer({
        id: "incident-pulse",
        type: "circle",
        source: "incidents",
        filter: ["==", ["get", "pulse"], 1],
        paint: {
          "circle-radius": 8,
          "circle-color": "rgba(0,0,0,0)",
          "circle-stroke-width": 1.4,
          "circle-stroke-color": "#d7dee3",
          "circle-stroke-opacity": 0.8,
        },
      });

      map.addLayer({
        id: "incident-selected",
        type: "circle",
        source: "incidents",
        filter: ["==", ["get", "id"], ""],
        paint: {
          "circle-radius": 14,
          "circle-color": "rgba(0,0,0,0)",
          "circle-stroke-width": 1.2,
          "circle-stroke-color": "#3ec8d4",
        },
      });

      const hitLayers = ["incident-core", "incident-district"];
      for (const layer of hitLayers) {
        map.on("mouseenter", layer, () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", layer, () => {
          map.getCanvas().style.cursor = "";
        });
        map.on("click", layer, (event: MapLayerMouseEvent) => {
          const id = event.features?.[0]?.properties?.id;
          if (typeof id === "string") selectRef.current(id);
        });
      }
    });

    return () => {
      window.removeEventListener("resize", resize);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [onReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getSource("incidents")) return;
    const source = map.getSource("incidents") as GeoJSONSource;
    source.setData(toFeatureCollection(incidents, visibleIds, pulseIds));
  }, [incidents, visibleIds, pulseIds]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("incident-selected")) return;
    map.setFilter("incident-selected", ["==", ["get", "id"], selectedId ?? ""]);
  }, [selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const incident = incidents.find((item) => item.id === selectedId);
    if (!incident) return;
    const mobile = window.innerWidth < 900;
    map.flyTo({
      center: [incident.location.lng, incident.location.lat],
      zoom: incident.location.precision === "district" ? 11.2 : 12.6,
      speed: 0.9,
      essential: true,
      padding: mobile
        ? { top: 24, bottom: 280, left: 16, right: 16 }
        : { top: 24, bottom: 24, left: 24, right: 24 },
    });
  }, [selectedId, incidents]);

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const canvas = radarRef.current;
    const map = mapRef.current;
    if (!canvas || !map) return;

    const draw = (now: number) => {
      const current = mapRef.current;
      const surface = radarRef.current;
      if (!current || !surface) return;
      const rect = current.getContainer().getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      if (
        surface.width !== Math.floor(rect.width * dpr) ||
        surface.height !== Math.floor(rect.height * dpr)
      ) {
        surface.width = Math.floor(rect.width * dpr);
        surface.height = Math.floor(rect.height * dpr);
        surface.style.width = `${rect.width}px`;
        surface.style.height = `${rect.height}px`;
      }
      const ctx = surface.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      const point = current.project(BERLIN_CENTER);
      const angle = ((now - start) / 1000) * 0.35;
      const radius = Math.max(rect.width, rect.height) * 0.72;

      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.strokeStyle = "rgba(62, 200, 212, 0.08)";
      ctx.lineWidth = 1;
      for (const ring of [70, 140, 220, 310]) {
        ctx.beginPath();
        ctx.arc(0, 0, ring, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.rotate(angle);
      const gradient = ctx.createLinearGradient(0, 0, radius, 0);
      gradient.addColorStop(0, "rgba(62, 200, 212, 0.16)");
      gradient.addColorStop(1, "rgba(62, 200, 212, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, -0.18, 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("incident-pulse")) return;
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = ((now - started) % 1400) / 1400;
      const radius = 8 + t * 16;
      map.setPaintProperty("incident-pulse", "circle-radius", radius);
      map.setPaintProperty("incident-pulse", "circle-stroke-opacity", 0.85 * (1 - t));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pulseIds]);

  return (
    <div className="map-canvas">
      <div ref={containerRef} className="map-root" />
      <canvas ref={radarRef} className="radar-canvas" aria-hidden="true" />
      <div className="map-grid" aria-hidden="true" />
    </div>
  );
}

export function flyHome(map: Map | null) {
  map?.flyTo({
    center: BERLIN_CENTER,
    zoom: window.innerWidth < 900 ? 10.15 : 10.72,
    pitch: 0,
    bearing: 0,
    essential: true,
  });
}
