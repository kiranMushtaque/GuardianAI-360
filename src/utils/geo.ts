import type { SafeZone } from "../types";

export const toRadians = (degrees: number): number => {
  return (degrees * Math.PI) / 180;
};

export const getHaversineDistanceMeters = (
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number => {
  const earthRadiusMeters = 6371000; // mean radius of the earth in meters
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusMeters * c;
};

// ---------------------------------------------------------------------------
// Geofence event detection
// ---------------------------------------------------------------------------

export interface GeofenceEvent {
  type: "entry" | "exit";
  zoneId: string;
  zoneName: string;
  distanceMeters: number;
}

/**
 * Detects safe-zone entry and exit transitions.
 *
 * - "entry" fires when the user crosses FROM outside-into the zone perimeter.
 * - "exit" fires when the user crosses FROM inside-outside the zone perimeter.
 * - The perimeter boundary (distance === radiusMeters) is treated as INSIDE.
 * - Events are only emitted when `shouldNotify` is true (skips the initial
 *   bootstrap pass so the first known position does not fire spurious alerts).
 * - Zones with isActive === false are skipped.
 * - The caller is responsible for updating `previousStatuses` between calls;
 *   this function is pure.
 */
export const detectGeofenceEvents = (
  safeZones: SafeZone[],
  previousStatuses: Record<string, boolean>,
  currentLat: number,
  currentLng: number,
  shouldNotify: boolean
): GeofenceEvent[] => {
  const events: GeofenceEvent[] = [];

  for (const zone of safeZones) {
    if (!zone.isActive) continue;

    const distanceMeters = getHaversineDistanceMeters(
      currentLat,
      currentLng,
      zone.lat,
      zone.lng
    );
    const isInside = distanceMeters <= zone.radiusMeters;
    const previouslyInside = previousStatuses[zone.id] ?? false;

    if (shouldNotify) {
      if (isInside && !previouslyInside && zone.notifyOnEntry) {
        events.push({ type: "entry", zoneId: zone.id, zoneName: zone.name, distanceMeters });
      }
      if (!isInside && previouslyInside && zone.notifyOnExit) {
        events.push({ type: "exit", zoneId: zone.id, zoneName: zone.name, distanceMeters });
      }
    }
  }

  return events;
};

// ---------------------------------------------------------------------------
// Reverse geocoding (OSM Nominatim)
// ---------------------------------------------------------------------------

export interface GeocodeResult {
  currentAddress: string;
  lastLocationName: string;
  cityState: string;
}

/**
 * Reverse geocodes latitude/longitude coordinates using OpenStreetMap's Nominatim API.
 * Parses detailed address components for a concise location name, full address, and city/state.
 */
export const reverseGeocodeCoordinates = async (
  lat: number,
  lng: number
): Promise<GeocodeResult | null> => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    const response = await fetch(
      `/api/geocode/reverse?lat=${lat}&lng=${lng}`,
      {
        signal: controller.signal,
        headers: {
          "Accept": "application/json",
        },
      }
    );
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Nominatim HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.display_name) {
      return null;
    }

    const addr = data.address || {};

    // 1. Build concise landmark / location name
    const locationName =
      addr.amenity ||
      addr.building ||
      addr.shop ||
      addr.office ||
      addr.leisure ||
      addr.tourism ||
      addr.road ||
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.residential ||
      data.name ||
      data.display_name.split(",")[0]?.trim() ||
      `Coordinates (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

    // 2. Build city / state summary
    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.county ||
      addr.state_district ||
      "";
    const state = addr.state || addr.province || addr.region || "";
    const country = addr.country || "";

    const cityStateParts = [city, state, country].filter(Boolean);
    const cityState = cityStateParts.length > 0 ? cityStateParts.slice(0, 2).join(", ") : "Known Region";

    return {
      currentAddress: data.display_name,
      lastLocationName: locationName,
      cityState,
    };
  } catch (error) {
    console.warn("Nominatim reverse geocode lookup error:", error);
    return null;
  }
};

/**
 * Formats battery level and freshness of lastSeen timestamp:
 * - Validates date (rejects missing, NaN, time-of-day strings).
 * - lastSeen under 2 minutes ago: live status, normal battery, "Live" label.
 * - lastSeen older than 2 minutes: offline status, muted battery with age (e.g. "72% - 4 min ago"), "Offline" label.
 * - unknown lastSeen with known battery: "Offline - last seen unknown".
 * - no lastSeen/battery: "--".
 */
export const formatLastSeen = (
  lastSeen?: string,
  batteryLevel?: number,
  translate?: (key: string, count?: number) => string,
) => {
  const text = (key: string, fallback: string, count?: number) =>
    translate ? translate(key, count) : fallback;
  const batt = (batteryLevel !== undefined && batteryLevel !== null && batteryLevel > 0) ? `${batteryLevel}%` : "--";
  
  let parsedTime = NaN;
  if (lastSeen && typeof lastSeen === "string" && !lastSeen.match(/^\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?$/i)) {
    const t = new Date(lastSeen).getTime();
    if (!isNaN(t)) {
      parsedTime = t;
    }
  }

  if (isNaN(parsedTime)) {
    if (batt !== "--") {
      return {
        isLive: false,
        label: text("common.offlineLastSeenUnknown", "Offline - last seen unknown"),
        displayBattery: batt,
        muted: true,
        ageStr: text("common.lastSeenUnknown", "last seen unknown"),
      };
    }
    return {
      isLive: false,
      label: "--",
      displayBattery: "--",
      muted: true,
      ageStr: "",
    };
  }

  const diffMs = Date.now() - parsedTime;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHrs = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHrs / 24);

  let ageStr = "";
  if (diffSec < 60) {
    ageStr = text("common.justNow", "just now");
  } else if (diffMin < 60) {
    ageStr = text("common.minutesAgo", `${diffMin} min ago`, diffMin);
  } else if (diffHrs < 24) {
    ageStr = text("common.hoursAgo", `${diffHrs} h ago`, diffHrs);
  } else {
    ageStr = text("common.daysAgo", `${diffDays} d ago`, diffDays);
  }

  if (diffMs < 2 * 60 * 1000) {
    return {
      isLive: true,
      label: text("common.live", "Live"),
      displayBattery: batt,
      muted: false,
      ageStr,
    };
  } else {
    return {
      isLive: false,
      label: text("common.offline", "Offline"),
      displayBattery: batt !== "--" ? `${batt} · ${ageStr}` : `-- · ${ageStr}`,
      muted: true,
      ageStr,
    };
  }
};

export const formatUserName = (name?: string): string => {
  if (!name) return "";
  return name.trim().split(/\s+/).map(w => w ? w.charAt(0).toUpperCase() + w.slice(1) : "").join(" ");
};

export const formatZoneAddress = (addr?: string): string => {
  if (!addr) return "";
  return addr.trim().split(/\s+/).map(w => w ? w.charAt(0).toUpperCase() + w.slice(1) : "").join(" ");
};
