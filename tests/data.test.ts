import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import { incidentsSchema, summarySchema } from "../src/schema";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(join(root, path), "utf8"));
}

describe("live event data", () => {
  const incidents = incidentsSchema.parse(readJson("public/data/events/nye-2026/incidents.json"));
  const summary = summarySchema.parse(readJson("public/data/events/nye-2026/summary.json"));

  it("keeps the published 03:08 counts", () => {
    expect(incidents).toHaveLength(25);
    expect(incidents.filter((incident) => incident.status === "confirmed")).toHaveLength(21);
    expect(incidents.filter((incident) => incident.status === "unconfirmed")).toHaveLength(4);
  });

  it("matches the published JSON Schema files", () => {
    const ajv = new Ajv2020({ allErrors: true, strict: true });
    addFormats(ajv);
    const validateIncidents = ajv.compile(readJson("schemas/incidents.schema.json") as object);
    const validateSummary = ajv.compile(readJson("schemas/summary.schema.json") as object);
    expect(validateIncidents(readJson("public/data/events/nye-2026/incidents.json"))).toBe(true);
    expect(validateSummary(readJson("public/data/events/nye-2026/summary.json"))).toBe(true);
    expect(summary.as_of).toBe("2027-01-01T03:08:00+01:00");
  });

  it("rejects an incident with no sources", () => {
    const broken = structuredClone(incidents);
    broken[0]!.sources = [];
    expect(incidentsSchema.safeParse(broken).success).toBe(false);
  });
});
