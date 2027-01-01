import { describe, expect, it } from "vitest";
import { assetUrl } from "../src/assetUrl";

describe("assetUrl", () => {
  it("keeps root-hosted paths when the Pages base is /", () => {
    expect(assetUrl("/data/events/nye-2026/manifest.json", "/")).toBe(
      "/data/events/nye-2026/manifest.json",
    );
    expect(assetUrl("/data/events/nye-2026/incidents.json", "/")).toBe(
      "/data/events/nye-2026/incidents.json",
    );
    expect(assetUrl("/geo/dark-style.json", "/")).toBe("/geo/dark-style.json");
  });

  it("prefixes paths when a non-root base is set", () => {
    expect(assetUrl("/data/events/nye-2026/incidents.json", "/preview/")).toBe(
      "/preview/data/events/nye-2026/incidents.json",
    );
  });
});
