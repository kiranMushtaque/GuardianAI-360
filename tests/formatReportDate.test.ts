import { describe, it, expect } from "vitest";
import { formatReportDate } from "../src/utils/formatReportDate";

describe("formatReportDate", () => {
  it("formats a valid ISO string correctly", () => {
    const result = formatReportDate("2026-11-11T08:47:17.000Z", "UTC");
    expect(result).toContain("11 Nov 2026");
  });

  it("returns a time-only string unchanged when it does not parse to a valid date", () => {
    const timeStr = "10:00:00 AM";
    expect(formatReportDate(timeStr)).toBe(timeStr);
  });

  it("returns an unparseable locale string unchanged", () => {
    const unparseable = "not-a-date-string";
    expect(formatReportDate(unparseable)).toBe(unparseable);
  });

  it("returns an empty string for an invalid Date object without throwing", () => {
    const invalidDate = new Date("invalid");
    expect(formatReportDate(invalidDate)).toBe("");
  });

  it("handles unknown time zone names gracefully without throwing", () => {
    const result = formatReportDate("2026-11-11T08:47:17.000Z", "Mars/Colony_Central");
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });
});
