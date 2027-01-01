import { describe, expect, it } from "vitest";
import { assetUrl } from "../src/assetUrl";

describe("assetUrl", () => {
  it("keeps root-hosted paths when the base is /", () => {
    expect(assetUrl("/data/events/nye-2026/manifest.json", "/")).toBe(
      "/data/events/nye-2026/manifest.json",
    );
  });

  it("prefixes paths when the app is served under a Pages base", () => {
    expect(assetUrl("/data/events/nye-2026/incidents.json", "/berlin-nye-tracker/")).toBe(
      "/berlin-nye-tracker/data/events/nye-2026/incidents.json",
    );
    expect(assetUrl("/geo/dark-style.json", "/berlin-nye-tracker/")).toBe(
      "/berlin-nye-tracker/geo/dark-style.json",
    );
  });
});
