import { describe, it, expect } from "vitest";
import { sanitizePhone, buildSmsLink, buildMapsLink } from "../src/utils/sms";

describe("SMS Utilities", () => {
  it("sanitizes phone numbers", () => {
    expect(sanitizePhone("+92 300 1234567")).toBe("+923001234567");
    expect(sanitizePhone("0300-1234567")).toBe("03001234567");
  });

  it("builds Android SMS links", () => {
    expect(buildSmsLink("+923001234567", "Help", false)).toBe(
      "sms:+923001234567?body=Help",
    );
    expect(buildSmsLink(undefined, "Help", false)).toBe("sms:?body=Help");
  });

  it("builds iOS SMS links", () => {
    expect(buildSmsLink("+923001234567", "Help", true)).toBe(
      "sms:+923001234567&body=Help",
    );
    expect(buildSmsLink(undefined, "Help & Me", true)).toBe(
      "sms:&body=Help%20%26%20Me",
    );
  });

  it("builds Maps links", () => {
    expect(buildMapsLink(33.6844, 73.0479)).toBe(
      "https://maps.google.com/?q=33.6844,73.0479",
    );
  });
});
