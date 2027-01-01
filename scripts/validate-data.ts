import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { incidentsSchema, manifestSchema, summarySchema, type Incident } from "../src/schema.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const eventDir = join(root, "public/data/events/nye-2026");
const publicDir = join(root, "public");

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function walk(dir: string, hits: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, hits);
    else if (/sample/i.test(entry.name)) hits.push(path);
  }
  return hits;
}

function validateZod<T>(
  path: string,
  schema: {
    safeParse: (
      value: unknown,
    ) => { success: true; data: T } | { success: false; error: { toString(): string } };
  },
  label: string,
): T {
  const parsed = schema.safeParse(readJson(path));
  if (!parsed.success) {
    fail(`Invalid ${label}: ${path}\n${parsed.error.toString()}`);
  }
  return parsed.data;
}

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);

function validateSchema(path: string, schemaPath: string, label: string): void {
  const validate = ajv.compile(readJson(schemaPath) as object);
  if (!validate(readJson(path))) {
    fail(`Invalid ${label} against ${schemaPath}: ${path}\n${ajv.errorsText(validate.errors)}`);
  }
}

const sampleInPublic = walk(publicDir);
if (sampleInPublic.length > 0) {
  fail(
    `Sample files must stay out of public/ and production builds:\n${sampleInPublic.map((path) => `  ${path}`).join("\n")}`,
  );
}

const manifestPath = join(eventDir, "manifest.json");
const incidentsPath = join(eventDir, "incidents.json");
const summaryPath = join(eventDir, "summary.json");

validateSchema(manifestPath, join(root, "schemas/manifest.schema.json"), "manifest");
validateSchema(incidentsPath, join(root, "schemas/incidents.schema.json"), "incidents");
validateSchema(summaryPath, join(root, "schemas/summary.schema.json"), "summary");

const manifest = validateZod(manifestPath, manifestSchema, "manifest");
const incidents = validateZod(incidentsPath, incidentsSchema, "incidents");
const summary = validateZod(summaryPath, summarySchema, "summary");

if (!existsSync(join(root, "data/sample/incidents.sample.json"))) {
  fail("Missing data/sample/incidents.sample.json");
}

const ids = new Set<string>();
for (const incident of incidents) {
  if (ids.has(incident.id)) fail(`Duplicate incident id ${incident.id}`);
  ids.add(incident.id);
  if (incident.status === "unconfirmed" && !/Unconfirmed:\s*.+?\./.test(incident.summary)) {
    fail(`Unconfirmed incident ${incident.id} is missing an "Unconfirmed:" sentence`);
  }
}

const confirmed = incidents.filter((incident: Incident) => incident.status === "confirmed").length;
const unconfirmed = incidents.filter(
  (incident: Incident) => incident.status === "unconfirmed",
).length;

console.log(
  `Validated ${incidents.length} incidents (${confirmed} confirmed, ${unconfirmed} unconfirmed) and ${summary.totals.length} summary totals for ${manifest.eventId}`,
);
