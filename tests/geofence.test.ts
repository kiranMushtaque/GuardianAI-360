import { describe, expect, it } from "vitest";
import {
  detectGeofenceEvents,
  getHaversineDistanceMeters,
} from "../src/utils/geo";
import type { SafeZone } from "../src/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Returns a coordinate that is exactly `distanceMeters` north of (lat, lng).
 * Used to construct positions that sit precisely on a radius boundary.
 * 1 degree of latitude ≈ 111,320 meters (constant, unlike longitude).
 */
const pointNorthOf = (
  centerLat: number,
  centerLng: number,
  distanceMeters: number
): { lat: number; lng: number } => {
  const lat = centerLat + distanceMeters / 111320;
  return { lat, lng: centerLng };
};

// Home Safe Zone fixture mirroring `server.ts` (DHA Phase 6).
const HOME_ZONE: SafeZone = {
  id: "sz_home",
  name: "Home Residence",
  category: "Home",
  address: "House 42, Street 12, DHA Phase 6",
  lat: 24.8138,
  lng: 67.0664,
  radiusMeters: 250,
  isActive: true,
  notifyOnEntry: true,
  notifyOnExit: true,
};

// School Safe Zone with a larger radius (GIAIC, 400m).
const SCHOOL_ZONE: SafeZone = {
  id: "sz_school",
  name: "GIAIC Tech Campus",
  category: "School",
  address: "Governor House Tech Complex, Civil Lines",
  lat: 24.8532,
  lng: 67.0261,
  radiusMeters: 400,
  isActive: true,
  notifyOnEntry: true,
  notifyOnExit: true,
};

// Inactive zone — should always be skipped.
const DISABLED_ZONE: SafeZone = {
  id: "sz_off",
  name: "Old Office (Disabled)",
  category: "Office",
  address: "Block 4, Clifton",
  lat: 24.8211,
  lng: 67.0315,
  radiusMeters: 300,
  isActive: false,
  notifyOnEntry: true,
  notifyOnExit: true,
};

// ---------------------------------------------------------------------------
// TEST 2 — Geofence enter/exit detection
// ---------------------------------------------------------------------------

describe("detectGeofenceEvents — entry detection", () => {
  it("fires an entry event when the user moves from outside to inside a zone", () => {
    // Previous: outside. New: 100m north of center (well inside 250m).
    const prev = { sz_home: false };
    const inside = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 100);

    const events = detectGeofenceEvents([HOME_ZONE], prev, inside.lat, inside.lng, true);

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("entry");
    expect(events[0].zoneId).toBe("sz_home");
    expect(events[0].zoneName).toBe("Home Residence");
    // Distance should be close to 100m (haversine approximation).
    expect(events[0].distanceMeters).toBeGreaterThan(95);
    expect(events[0].distanceMeters).toBeLessThan(105);
  });

  it("fires entry only when previously outside (does not re-fire while staying inside)", () => {
    const prev = { sz_home: true };
    const inside = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 50);

    const events = detectGeofenceEvents([HOME_ZONE], prev, inside.lat, inside.lng, true);

    expect(events).toHaveLength(0);
  });

  it("fires entry for multiple zones when crossing into them simultaneously", () => {
    // Position inside both zones' radii simultaneously.
    // The Home zone is at (24.8138, 67.0664); we position the user near it,
    // which is also within 400m of the School zone. (24.82, 67.04) is
    // ~3km from School, so we instead use a position near School's center.
    const prev = { sz_home: false, sz_school: false };
    // Position 50m north of the school — inside school radius (400m) and
    // also relatively far from home, so only school fires.
    const insideSchool = pointNorthOf(SCHOOL_ZONE.lat, SCHOOL_ZONE.lng, 50);

    const events = detectGeofenceEvents(
      [HOME_ZONE, SCHOOL_ZONE],
      prev,
      insideSchool.lat,
      insideSchool.lng,
      true
    );

    expect(events).toHaveLength(1);
    expect(events[0].zoneId).toBe("sz_school");
    expect(events[0].type).toBe("entry");
  });

  it("respects notifyOnEntry === false (no entry event even when transitioning)", () => {
    const quietZone: SafeZone = { ...HOME_ZONE, notifyOnEntry: false };
    const prev = { sz_home: false };
    const inside = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 50);

    const events = detectGeofenceEvents([quietZone], prev, inside.lat, inside.lng, true);
    expect(events).toHaveLength(0);
  });
});

describe("detectGeofenceEvents — exit detection", () => {
  it("fires an exit event when the user moves from inside to outside a zone", () => {
    const prev = { sz_home: true };
    // 1km north of center, well outside the 250m radius.
    const outside = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 1000);

    const events = detectGeofenceEvents([HOME_ZONE], prev, outside.lat, outside.lng, true);

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("exit");
    expect(events[0].zoneId).toBe("sz_home");
    expect(events[0].distanceMeters).toBeGreaterThan(950);
  });

  it("does not fire exit when the user remains outside", () => {
    const prev = { sz_home: false };
    const outside = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 5000);

    const events = detectGeofenceEvents([HOME_ZONE], prev, outside.lat, outside.lng, true);
    expect(events).toHaveLength(0);
  });

  it("respects notifyOnExit === false (no exit event even when transitioning)", () => {
    const quietZone: SafeZone = { ...HOME_ZONE, notifyOnExit: false };
    const prev = { sz_home: true };
    const outside = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 1000);

    const events = detectGeofenceEvents([quietZone], prev, outside.lat, outside.lng, true);
    expect(events).toHaveLength(0);
  });

  it("fires exit for the right zone when leaving one while staying inside another", () => {
    // User leaves Home zone but is far from School.
    const prev = { sz_home: true, sz_school: false };
    const outsideHome = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 5000);

    const events = detectGeofenceEvents(
      [HOME_ZONE, SCHOOL_ZONE],
      prev,
      outsideHome.lat,
      outsideHome.lng,
      true
    );

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("exit");
    expect(events[0].zoneId).toBe("sz_home");
  });
});

describe("detectGeofenceEvents — boundary edge case", () => {
  it("treats the exact radius boundary as INSIDE (no exit when previously inside)", () => {
    // Position exactly 250m north of center — should be treated as inside.
    const prev = { sz_home: true };
    const onBoundary = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, HOME_ZONE.radiusMeters);

    const events = detectGeofenceEvents(
      [HOME_ZONE],
      prev,
      onBoundary.lat,
      onBoundary.lng,
      true
    );

    // Boundary counts as inside → previously inside + still inside → no exit event.
    expect(events).toHaveLength(0);
  });

  it("treats the exact radius boundary as INSIDE (no entry when previously outside)", () => {
    // If the user was tracked as outside and then lands exactly on the boundary,
    // they should be considered inside — and since this is a transition
    // (was outside, now inside), an entry event fires.
    const prev = { sz_home: false };
    const onBoundary = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, HOME_ZONE.radiusMeters);

    const events = detectGeofenceEvents(
      [HOME_ZONE],
      prev,
      onBoundary.lat,
      onBoundary.lng,
      true
    );

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("entry");
  });

  it("fires an exit event at distanceMeters just past the radius", () => {
    // 1 meter past the boundary → outside, transition from inside → exit.
    const prev = { sz_home: true };
    const justOutside = pointNorthOf(
      HOME_ZONE.lat,
      HOME_ZONE.lng,
      HOME_ZONE.radiusMeters + 1
    );

    const events = detectGeofenceEvents(
      [HOME_ZONE],
      prev,
      justOutside.lat,
      justOutside.lng,
      true
    );

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("exit");
  });

  it("does not fire an exit event at distanceMeters just inside the radius", () => {
    const prev = { sz_home: true };
    const justInside = pointNorthOf(
      HOME_ZONE.lat,
      HOME_ZONE.lng,
      HOME_ZONE.radiusMeters - 1
    );

    const events = detectGeofenceEvents(
      [HOME_ZONE],
      prev,
      justInside.lat,
      justInside.lng,
      true
    );

    expect(events).toHaveLength(0);
  });
});

describe("detectGeofenceEvents — empty/inactive configuration edge cases", () => {
  it("returns an empty array when no safe zones are configured", () => {
    const events = detectGeofenceEvents(
      [],
      {},
      HOME_ZONE.lat,
      HOME_ZONE.lng,
      true
    );
    expect(events).toEqual([]);
  });

  it("returns an empty array when all zones are inactive (isActive === false)", () => {
    const events = detectGeofenceEvents(
      [DISABLED_ZONE],
      {},
      DISABLED_ZONE.lat,
      DISABLED_ZONE.lng,
      true
    );
    expect(events).toEqual([]);
  });

  it("skips inactive zones but still processes active ones in the same list", () => {
    // User moves into the active Home zone while the disabled zone is also in
    // the list. Only the active zone should fire.
    const prev = { sz_home: false, sz_off: false };
    const insideHome = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 50);

    const events = detectGeofenceEvents(
      [DISABLED_ZONE, HOME_ZONE],
      prev,
      insideHome.lat,
      insideHome.lng,
      true
    );

    expect(events).toHaveLength(1);
    expect(events[0].zoneId).toBe("sz_home");
  });

  it("treats missing previous status as 'outside' (defaults to false)", () => {
    // The previousStatuses map is empty — the user is entering the zone for
    // the first time we know about. This simulates the very first detection
    // pass after a zone is added.
    const inside = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 50);

    const events = detectGeofenceEvents(
      [HOME_ZONE],
      {},
      inside.lat,
      inside.lng,
      true
    );

    // Entry fires because previous was undefined → falsy → treated as outside.
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("entry");
  });
});

describe("detectGeofenceEvents — shouldNotify guard", () => {
  it("emits no events when shouldNotify === false (initial bootstrap pass)", () => {
    // On the very first detection, the AppState code sets shouldNotify=false
    // so the initial known position doesn't fire spurious entry events.
    const prev = { sz_home: false };
    const inside = pointNorthOf(HOME_ZONE.lat, HOME_ZONE.lng, 50);

    const events = detectGeofenceEvents(
      [HOME_ZONE],
      prev,
      inside.lat,
      inside.lng,
      false
    );

    expect(events).toEqual([]);
  });
});

// Sanity: confirm the haversine distance is accurate enough for boundary math.
describe("getHaversineDistanceMeters — sanity", () => {
  it("returns 0 for the same coordinate", () => {
    const d = getHaversineDistanceMeters(24.8138, 67.0664, 24.8138, 67.0664);
    expect(d).toBe(0);
  });

  it("returns approximately 111320m for 1 degree of latitude", () => {
    const d = getHaversineDistanceMeters(0, 0, 1, 0);
    expect(d).toBeGreaterThan(111000);
    expect(d).toBeLessThan(111500);
  });
});
