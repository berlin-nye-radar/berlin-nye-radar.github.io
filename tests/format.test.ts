import { describe, expect, it } from "vitest";
import {
  formatBerlinTime,
  formatTotalValue,
  summaryWithoutUnconfirmedNote,
  unconfirmedReason,
} from "../src/format";

describe("Berlin time formatting", () => {
  it("formats an incident time in Europe/Berlin", () => {
    expect(formatBerlinTime("2027-01-01T01:40:00+01:00")).toBe("01:40");
    expect(formatBerlinTime("2027-01-01T01:40:00+01:00", true)).toBe("01 Jan 01:40");
  });
});

describe("summary figures", () => {
  it("keeps the published qualifier with the value", () => {
    expect(formatTotalValue(259, "exact")).toBe("259");
    expect(formatTotalValue(4000, "about")).toBe("about 4000");
    expect(formatTotalValue(240, "more than")).toBe("more than 240");
    expect(formatTotalValue(null, "not yet reported")).toBe("not yet reported");
  });
});

describe("unconfirmed notes", () => {
  const summary =
    "A viral X video shows a speed camera being blown up. Unconfirmed: no official or media report yet, and the exact street is not given.";

  it("reads the one-line reason shown on the detail card", () => {
    expect(unconfirmedReason(summary)).toBe(
      "no official or media report yet, and the exact street is not given.",
    );
  });

  it("removes that note from the summary body", () => {
    expect(summaryWithoutUnconfirmedNote(summary)).toBe(
      "A viral X video shows a speed camera being blown up.",
    );
  });
});
