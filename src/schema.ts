import { z } from "zod";

export const CATEGORIES = [
  "pyro_attack_on_emergency_services",
  "fire",
  "vehicle_fire",
  "injury",
  "assault",
  "arrest",
  "property_damage",
  "other",
] as const;

export const categorySchema = z.enum(CATEGORIES);
export const statusSchema = z.enum(["confirmed", "unconfirmed"]);
export const timePrecisionSchema = z.enum(["exact", "approx", "night"]);
export const locationPrecisionSchema = z.enum(["exact", "street", "district"]);
export const sourceTypeSchema = z.enum(["official", "media", "social"]);

const isoTime = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid ISO timestamp");

const httpUrl = z
  .string()
  .url()
  .refine((value) => value.startsWith("https://") || value.startsWith("http://"), {
    message: "Source URL must be http(s)",
  });

export const sourceSchema = z.object({
  name: z.string().min(1),
  type: sourceTypeSchema,
  url: httpUrl,
  has_video: z.boolean(),
  posted_at: isoTime.optional(),
});

export const incidentSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  category: categorySchema,
  severity: z.number().int().min(1).max(5),
  status: statusSchema,
  time: isoTime,
  time_precision: timePrecisionSchema,
  location: z.object({
    label: z.string().min(1),
    district: z.string().min(1),
    lat: z.number().gte(52.3).lte(52.7),
    lng: z.number().gte(13.0).lte(13.8),
    precision: locationPrecisionSchema,
  }),
  casualties: z.object({
    injured: z.number().int().min(0),
    officers_injured: z.number().int().min(0),
    deaths: z.number().int().min(0),
    arrests: z.number().int().min(0),
  }),
  sources: z.array(sourceSchema).min(1),
});

export const incidentsSchema = z.array(incidentSchema).superRefine((incidents, ctx) => {
  const ids = new Set<string>();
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

export const summarySourceSchema = z.object({
  name: z.string().min(1),
  url: httpUrl,
});

export const summaryTotalSchema = z.object({
  metric: z.string().min(1),
  value: z.number().nullable(),
  qualifier: z.string().min(1),
  scope: z.string().min(1),
  source: summarySourceSchema.nullable(),
});

export const summarySchema = z.object({
  event: z.string().min(1),
  window: z.object({
    start: isoTime,
    end: isoTime,
    timezone: z.string().min(1),
  }),
  as_of: isoTime,
  note: z.string().min(1),
  totals: z.array(summaryTotalSchema).min(1),
});

export const manifestSchema = z.object({
  eventId: z.string().min(1),
  title: z.string().min(1),
  timezone: z.string().min(1),
  windowStart: isoTime,
  windowEnd: isoTime,
  coverageUntil: isoTime,
  incidentsPath: z.string().min(1),
  summaryPath: z.string().min(1),
});

export type Category = z.infer<typeof categorySchema>;
export type Incident = z.infer<typeof incidentSchema>;
export type Summary = z.infer<typeof summarySchema>;
export type Manifest = z.infer<typeof manifestSchema>;
export type Source = z.infer<typeof sourceSchema>;
