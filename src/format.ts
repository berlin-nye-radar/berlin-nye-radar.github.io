import type { Category, Incident } from "./schema";

export const BERLIN = "Europe/Berlin";

export const CATEGORY_LABEL: Record<Category, string> = {
  pyro_attack_on_emergency_services: "Pyro / emergency",
  fire: "Fire",
  vehicle_fire: "Vehicle fire",
  injury: "Injury",
  assault: "Assault",
  arrest: "Arrest",
  property_damage: "Property damage",
  other: "Other",
};

export function isFireBrigadeOnly(incident: Incident): boolean {
  if (incident.status !== "confirmed") return false;
  const confirming = incident.sources.filter((source) => source.type !== "social");
  if (confirming.length === 0) return false;
  return confirming.every((source) => /feuerwehr/i.test(source.name));
}

export function incidentTone(incident: Incident): "confirmed" | "fire" | "unconfirmed" {
  if (incident.status === "unconfirmed") return "unconfirmed";
  if (isFireBrigadeOnly(incident)) return "fire";
  return "confirmed";
}

export const METRIC_LABEL: Record<string, string> = {
  police_officers_deployed: "Police deployed",
  fire_brigade_personnel_deployed: "Fire brigade personnel",
  arrests: "Arrests",
  fire_brigade_fire_callouts: "Fire call-outs",
  rescue_service_alerts: "Rescue alerts",
  technical_assistance_callouts: "Technical assistance",
  fire_brigade_fires: "Fires attended",
  rescue_service_deployments: "Rescue deployments",
  officers_injured: "Officers injured",
  fireworks_injured_ukb: "Firework injuries, UKB",
  fire_brigade_alerts_after_midnight: "Fire brigade alerts after midnight",
  fire_brigade_fires_first_two_hours: "Fires in the first two hours",
  police_investigations: "Police investigations",
  fire_brigade_operations_night: "Fire brigade operations",
  rescue_service_operations_night: "Rescue service operations",
  firefighters_injured: "Firefighters injured",
  fire_brigade_violence_reports: "Violence against fire brigade",
  fireworks_injured_charite: "Firework injuries, Charité",
  deaths_berlin: "Deaths",
  pyrotechnics_seized_before_nye: "Pyrotechnics seized before NYE",
};

export function formatTotalValue(value: number | null, qualifier: string): string {
  if (value === null) return qualifier;
  if (qualifier === "exact") return String(value);
  if (qualifier === "about") return `about ${value}`;
  if (qualifier === "more than") return `more than ${value}`;
  return `${qualifier} ${value}`;
}

export function formatBerlinTime(iso: string, withDate = false): string {
  const date = new Date(iso);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: BERLIN,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  if (!withDate) return time;
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: BERLIN,
    day: "2-digit",
    month: "short",
  }).format(date);
  return `${day} ${time}`;
}

export function formatBerlinClock(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: BERLIN,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatCoord(lat: number, lng: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)} ${ns}  ${Math.abs(lng).toFixed(4)} ${ew}`;
}

export function precisionLabel(precision: Incident["location"]["precision"]): string {
  if (precision === "exact") return "Exact";
  if (precision === "street") return "Street";
  return "District";
}

export function unconfirmedReason(summary: string): string | null {
  const match = summary.match(/Unconfirmed:\s*(.+?\.)(?:\s|$)/);
  return match ? match[1].trim() : null;
}

export function summaryWithoutUnconfirmedNote(summary: string): string {
  return summary
    .replace(/\s*Unconfirmed:\s*.+?\.(?:\s+|$)/, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function timePrecisionLabel(precision: Incident["time_precision"]): string {
  if (precision === "exact") return "Exact time";
  if (precision === "approx") return "Approximate time";
  return "Night window";
}
