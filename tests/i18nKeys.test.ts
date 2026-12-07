import { describe, it, expect } from "vitest";
import en from "../src/i18n/en.json";
import ur from "../src/i18n/ur.json";

describe("i18n Keys", () => {
  const keys = [
    "sos.smsFallback.title",
    "sos.smsFallback.helperText",
    "sos.smsFallback.smsTo",
    "sos.smsFallback.smsSomeoneElse",
    "sos.smsFallback.copyMessage",
    "sos.smsFallback.messageBody",
    "sos.status.alertSent",
    "sos.status.alertNotDelivered",
    "sos.status.nobodyAlertedTitle",
    "sos.status.nobodyAlertedBody",
    "sos.status.sendingAlert",
    "sos.status.alertQueued",
    "profile.linkNote",
    "dashboard.httpsSecure",
    "dashboard.noSafeZones",
  ];

  it("should have all smsFallback keys defined", () => {
    keys.forEach((key) => {
      const enValue = key.split(".").reduce((obj, k) => (obj as any)[k], en);
      const urValue = key.split(".").reduce((obj, k) => (obj as any)[k], ur);
      expect(enValue).toBeDefined();
      expect(urValue).toBeDefined();
      expect(typeof enValue).toBe("string");
      expect(typeof urValue).toBe("string");
      expect((enValue as string).length).toBeGreaterThan(0);
      expect((urValue as string).length).toBeGreaterThan(0);
    });
  });

  it("messageBody should have placeholders", () => {
    const placeholders = ["name", "mapsLink", "lat", "lng", "battery"];
    const enBody = en.sos.smsFallback.messageBody;
    const urBody = ur.sos.smsFallback.messageBody;
    
    placeholders.forEach((p) => {
      expect(enBody).toContain(`{{${p}}}`);
      expect(urBody).toContain(`{{${p}}}`);
    });
  });
});
