import { describe, expect, it } from "vitest";
import { isIncidentVisibleAt, matchesIncidentFilters } from "../src/filter";
import { incidentTone } from "../src/format";
import { CATEGORIES, type Incident } from "../src/schema";

function incident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: "test-001",
    title: "Test incident",
    summary: "A confirmed test incident.",
    category: "fire",
    severity: 2,
    status: "confirmed",
    time: "2026-12-31T22:00:00+01:00",
    time_precision: "approx",
    location: {
      label: "Test street",
      district: "Mitte",
      lat: 52.52,
      lng: 13.4,
      precision: "street",
    },
    casualties: { injured: 0, officers_injured: 0, deaths: 0, arrests: 0 },
    sources: [
      {
        name: "rbb24",
        type: "media",
        url: "https://example.com/report",
        has_video: false,
      },
    ],
    ...overrides,
  };
}

const allCategories = new Set(CATEGORIES);

describe("incident filters", () => {
  it("hides a category that is switched off", () => {
    const filters = {
      categories: new Set(CATEGORIES.filter((category) => category !== "fire")),
      showConfirmed: true,
      showUnconfirmed: true,
    };
    expect(matchesIncidentFilters(incident(), filters)).toBe(false);
    expect(matchesIncidentFilters(incident({ category: "arrest" }), filters)).toBe(true);
  });

  it("hides unconfirmed incidents when that layer is off", () => {
    const filters = { categories: allCategories, showConfirmed: true, showUnconfirmed: false };
    expect(matchesIncidentFilters(incident({ status: "unconfirmed" }), filters)).toBe(false);
    expect(matchesIncidentFilters(incident(), filters)).toBe(true);
  });

  it("shows an incident only once the replay cursor reaches its time", () => {
    const item = incident({ time: "2027-01-01T01:40:00+01:00" });
    expect(isIncidentVisibleAt(item, Date.parse("2027-01-01T01:39:00+01:00"))).toBe(false);
    expect(isIncidentVisibleAt(item, Date.parse("2027-01-01T01:40:00+01:00"))).toBe(true);
  });
});

describe("incident tone", () => {
  it("marks social-only reports as unconfirmed", () => {
    expect(incidentTone(incident({ status: "unconfirmed" }))).toBe("unconfirmed");
  });

  it("marks a confirmed report sourced only from the fire brigade", () => {
    const fireOnly = incident({
      sources: [
        {
          name: "Berliner Feuerwehr",
          type: "official",
          url: "https://example.com/fire",
          has_video: false,
        },
      ],
    });
    expect(incidentTone(fireOnly)).toBe("fire");
  });

  it("keeps a confirmed news report on the confirmed layer", () => {
    expect(incidentTone(incident())).toBe("confirmed");
  });
});
