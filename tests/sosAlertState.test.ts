import { describe, it, expect } from "vitest";
import {
  getSosAlertState,
  isLocationPlaceholder,
  hasValidCoordinates,
  formatCoordinates,
  getIncidentDisplayAddress,
} from "../src/utils/sosAlertState";

describe("sosAlertState", () => {
  it("returns nobody when user has no contacts and no guardians", () => {
    const result = getSosAlertState({
      contactsCount: 0,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED" },
    });
    expect(result).toBe("nobody");
  });

  it("returns queued when offline", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      isOffline: true,
      activeIncident: { status: "DISPATCHED" },
    });
    expect(result).toBe("queued");
  });

  it("returns queued when status is QUEUED", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "QUEUED" },
    });
    expect(result).toBe("queued");
  });

  it("returns queued when isQueued flag is true", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      isQueued: true,
    });
    expect(result).toBe("queued");
  });

  it("returns sending when no server result has arrived and elapsed time is 3 seconds", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED" },
      elapsedSeconds: 3,
    });
    expect(result).toBe("sending");
  });

  it("returns sending when pendingTimedOut is false and no result arrived", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED" },
      pendingTimedOut: false,
    });
    expect(result).toBe("sending");
  });

  it("returns slow (never notDelivered) when no server result has arrived and elapsed time is 9 seconds", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED" },
      elapsedSeconds: 9,
    });
    expect(result).toBe("slow");
    expect(result).not.toBe("notDelivered");
  });

  it("returns slow (never notDelivered) when pendingTimedOut is true and no server result arrived", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED" },
      pendingTimedOut: true,
    });
    expect(result).toBe("slow");
    expect(result).not.toBe("notDelivered");
  });

  it("returns delivered when result arrives with 1 delivered", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED", delivered: 1 },
      notifiedCount: 1,
    });
    expect(result).toBe("delivered");
  });

  it("returns notDelivered when result arrives with 0 delivered", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED", delivered: 0 },
      hasServerResult: true,
      notifiedCount: 0,
    });
    expect(result).toBe("notDelivered");
  });

  it("returns notDelivered when dispatch has finally failed", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      dispatchFailed: true,
      notifiedCount: 0,
    });
    expect(result).toBe("notDelivered");
  });

  it("returns notDelivered when activeIncident has fcmLogs that all failed", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: {
        status: "DISPATCHED",
        fcmLogs: [
          { contactName: "Alice", status: "FAILED" },
          { contactName: "Bob", status: "FAILED" },
        ],
      },
      notifiedCount: 0,
    });
    expect(result).toBe("notDelivered");
  });
});

describe("location formatting & placeholder detection", () => {
  it("detects known address placeholders", () => {
    expect(isLocationPlaceholder("Waiting for GPS signal")).toBe(true);
    expect(isLocationPlaceholder("Location not yet available")).toBe(true);
    expect(isLocationPlaceholder("Location acquiring...")).toBe(true);
    expect(isLocationPlaceholder("Location acquiring…")).toBe(true);
    expect(isLocationPlaceholder("Location still resolving")).toBe(true);
    expect(isLocationPlaceholder("Address not available")).toBe(true);
    expect(isLocationPlaceholder("")).toBe(true);
    expect(isLocationPlaceholder("   ")).toBe(true);
    expect(isLocationPlaceholder(null)).toBe(true);
    expect(isLocationPlaceholder(undefined)).toBe(true);
    expect(isLocationPlaceholder("DHA Phase 6, Karachi")).toBe(false);
  });

  it("validates coordinates correctly", () => {
    expect(hasValidCoordinates(24.85123, 67.02891)).toBe(true);
    expect(hasValidCoordinates(0, 0)).toBe(false);
    expect(hasValidCoordinates(undefined, undefined)).toBe(false);
    expect(hasValidCoordinates(null, null)).toBe(false);
    expect(hasValidCoordinates(NaN, 67.02891)).toBe(false);
  });

  it("formats coordinates with 5 decimal places", () => {
    expect(formatCoordinates(24.85123456, 67.02891234)).toBe("24.85123, 67.02891");
  });

  it("replaces placeholder address with 5 decimal coordinates", () => {
    const formatted = getIncidentDisplayAddress(
      "Waiting for GPS signal",
      24.85123456,
      67.02891234
    );
    expect(formatted).toBe("24.85123, 67.02891");

    const formatted2 = getIncidentDisplayAddress(
      "Location not yet available",
      24.85123456,
      67.02891234
    );
    expect(formatted2).toBe("24.85123, 67.02891");
  });

  it("replaces empty address with 5 decimal coordinates when available", () => {
    const formatted = getIncidentDisplayAddress("", 24.85123456, 67.02891234);
    expect(formatted).toBe("24.85123, 67.02891");
  });

  it("returns Location acquiring... when no coordinates exist", () => {
    const formatted = getIncidentDisplayAddress("Waiting for GPS signal", 0, 0);
    expect(formatted).toBe("Location acquiring...");

    const formatted2 = getIncidentDisplayAddress(null, undefined, undefined);
    expect(formatted2).toBe("Location acquiring...");
  });

  it("returns unconfirmed when elapsedSeconds is 45 or unconfirmedTimedOut is true", () => {
    const result1 = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED" },
      elapsedSeconds: 45,
    });
    expect(result1).toBe("unconfirmed");

    const result2 = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED" },
      unconfirmedTimedOut: true,
    });
    expect(result2).toBe("unconfirmed");
  });

  it("returns notDelivered even if elapsedSeconds >= 45 when server result arrived", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED", delivered: 0 },
      hasServerResult: true,
      elapsedSeconds: 50,
    });
    expect(result).toBe("notDelivered");
  });

  it("returns sending when no activeIncident and elapsedSeconds is 3", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: null,
      elapsedSeconds: 3,
    });
    expect(result).toBe("sending");
  });

  it("returns slow when no activeIncident and elapsedSeconds is 9", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: null,
      elapsedSeconds: 9,
    });
    expect(result).toBe("slow");
  });

  it("returns unconfirmed when elapsedSeconds is 46 with no result", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED" },
      elapsedSeconds: 46,
    });
    expect(result).toBe("unconfirmed");
  });

  it("returns delivered when a result arrives after 46 seconds with notified > 0", () => {
    const result = getSosAlertState({
      contactsCount: 1,
      linkedGuardiansCount: 0,
      activeIncident: { status: "DISPATCHED", delivered: 1 },
      notifiedCount: 1,
      elapsedSeconds: 50,
    });
    expect(result).toBe("delivered");
  });

  it("returns slow when activeIncident is null and pendingTimedOut is true", () => {
    const result = getSosAlertState({
      contactsCount: 2,
      linkedGuardiansCount: 1,
      activeIncident: null,
      pendingTimedOut: true,
    });
    expect(result).toBe("slow");
  });
});
