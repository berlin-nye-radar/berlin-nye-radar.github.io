import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const eventDir = join(root, "public/data/events/nye-2026");
const publicDir = join(root, "public");

const CATEGORIES = [
  "pyro_attack_on_emergency_services",
  "fire",
  "vehicle_fire",
  "injury",
  "assault",
  "arrest",
  "property_damage",
  "other",
];

const isoTime = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid ISO timestamp");

const httpUrl = z
  .string()
  .url()
  .refine((value) => value.startsWith("https://") || value.startsWith("http://"), {
    message: "Source URL must be http(s)",
  });

const sourceSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["official", "media", "social"]),
  url: httpUrl,
  has_video: z.boolean(),
  posted_at: isoTime.optional(),
});

const incidentSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  category: z.enum(CATEGORIES),
  severity: z.number().int().min(1).max(5),
  status: z.enum(["confirmed", "unconfirmed"]),
  time: isoTime,
  time_precision: z.enum(["exact", "approx", "night"]),
  location: z.object({
    label: z.string().min(1),
    district: z.string().min(1),
    lat: z.number().gte(52.3).lte(52.7),
    lng: z.number().gte(13.0).lte(13.8),
    precision: z.enum(["exact", "street", "district"]),
  }),
  casualties: z.object({
    injured: z.number().int().min(0),
    officers_injured: z.number().int().min(0),
    deaths: z.number().int().min(0),
    arrests: z.number().int().min(0),
  }),
  sources: z.array(sourceSchema).min(1),
});

const incidentsSchema = z.array(incidentSchema).superRefine((incidents, ctx) => {
  const ids = new Set();
  incidents.forEach((incident, index) => {
    if (ids.has(incident.id)) {
      ctx.addIssue({
        code: "custom",
        message: `Duplicate incident id ${incident.id}`,
        path: [index, "id"],
      });
    }
    ids.add(incident.id);
  });
});

const summarySchema = z.object({
  event: z.string().min(1),
  window: z.object({
    start: isoTime,
    end: isoTime,
    timezone: z.string().min(1),
  }),
  as_of: isoTime,
  note: z.string().min(1),
  totals: z
    .array(
      z.object({
        metric: z.string().min(1),
        value: z.number().nullable(),
        qualifier: z.string().min(1),
        scope: z.string().min(1),
        source: z
          .object({
            name: z.string().min(1),
            url: httpUrl,
          })
          .nullable(),
      }),
    )
    .min(1),
});

const manifestSchema = z.object({
  eventId: z.string().min(1),
  title: z.string().min(1),
  timezone: z.string().min(1),
  windowStart: isoTime,
  windowEnd: isoTime,
  coverageUntil: isoTime,
  incidentsPath: z.string().min(1),
  summaryPath: z.string().min(1),
});

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function validateFile(path, schema, label) {
  const parsed = schema.safeParse(readJson(path));
  if (!parsed.success) {
    console.error(`Invalid ${label}: ${path}`);
    console.error(parsed.error.toString());
    process.exit(1);
  }
  return parsed.data;
}

function walk(dir, hits = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, hits);
    else if (/sample/i.test(entry.name)) hits.push(path);
  }
  return hits;
}

const sampleInPublic = walk(publicDir);
if (sampleInPublic.length > 0) {
  console.error("Sample files must stay out of public/ and production builds:");
  for (const path of sampleInPublic) console.error(`  ${path}`);
  process.exit(1);
}

const manifest = validateFile(join(eventDir, "manifest.json"), manifestSchema, "manifest");
const incidents = validateFile(join(eventDir, "incidents.json"), incidentsSchema, "incidents");
const summary = validateFile(join(eventDir, "summary.json"), summarySchema, "summary");

if (!existsSync(join(root, "data/sample/incidents.sample.json"))) {
  console.error("Missing data/sample/incidents.sample.json");
  process.exit(1);
}

const confirmed = incidents.filter((incident) => incident.status === "confirmed").length;
const unconfirmed = incidents.filter((incident) => incident.status === "unconfirmed").length;

console.log(
  `Validated ${incidents.length} incidents (${confirmed} confirmed, ${unconfirmed} unconfirmed) and ${summary.totals.length} summary totals for ${manifest.eventId}`,
);
