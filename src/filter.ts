import type { Category, Incident } from "./schema";

export type IncidentFilters = {
  categories: ReadonlySet<Category>;
  showConfirmed: boolean;
  showUnconfirmed: boolean;
};

export function matchesIncidentFilters(incident: Incident, filters: IncidentFilters): boolean {
  if (!filters.categories.has(incident.category)) return false;
  if (incident.status === "confirmed" && !filters.showConfirmed) return false;
  if (incident.status === "unconfirmed" && !filters.showUnconfirmed) return false;
  return true;
}

export function isIncidentVisibleAt(incident: Incident, cursorMs: number): boolean {
  return Date.parse(incident.time) <= cursorMs;
}
