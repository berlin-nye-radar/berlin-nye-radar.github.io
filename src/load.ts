import { assetUrl } from "./assetUrl";
import {
  incidentsSchema,
  manifestSchema,
  summarySchema,
  type Incident,
  type Manifest,
  type Summary,
} from "./schema";

export type Dataset = {
  manifest: Manifest;
  incidents: Incident[];
  summary: Summary;
};

async function readJson(path: string): Promise<unknown> {
  const response = await fetch(path, { cache: "no-store" });
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || !contentType.includes("json")) {
    throw new Error(`Failed to load ${path}`);
  }
  return response.json();
}

export async function loadDataset(): Promise<Dataset> {
  const manifest = manifestSchema.parse(
    await readJson(assetUrl("/data/events/nye-2026/manifest.json")),
  );
  const incidents = incidentsSchema.parse(await readJson(assetUrl(manifest.incidentsPath)));
  const summary = summarySchema.parse(await readJson(assetUrl(manifest.summaryPath)));
  incidents.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  return { manifest, incidents, summary };
}
