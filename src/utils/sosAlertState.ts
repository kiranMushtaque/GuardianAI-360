import { getNotifiedCount, getTotalTargets } from "./notifiedCount";

export type SosAlertState =
  | "nobody"
  | "queued"
  | "sending"
  | "slow"
  | "unconfirmed"
  | "delivered"
  | "notDelivered";

export interface SosAlertStateParams {
  contacts?: any[];
  contactsCount?: number;
  userProfile?: { linkedGuardianUids?: string[] } | null;
  linkedGuardiansCount?: number;
  activeIncident?: any | null;
  isOffline?: boolean;
  isQueued?: boolean;
  notifiedCount?: number;
  pendingTimedOut?: boolean;
  unconfirmedTimedOut?: boolean;
  elapsedSeconds?: number;
  elapsedMs?: number;
  dispatchFailed?: boolean;
  hasServerResult?: boolean;
}

const UNRESOLVED_ADDRESS_PLACEHOLDERS = new Set([
  "waiting for gps signal",
  "location not yet available",
  "location acquiring...",
  "location acquiring…",
  "location still resolving",
  "address not available",
  "location not available yet for this person.",
  "unknown location",
  "مقام فی الحال دستیاب نہیں",
  "مقام حاصل کیا جا رہا ہے...",
  "مقام حاصل کیا جا رہا ہے…",
  "gps سگنل کا انتظار ہے",
  "نامعلوم مقام",
]);

export function isLocationPlaceholder(text?: string | null): boolean {
  if (!text) return true;
  const trimmed = text.trim().toLowerCase();
  if (!trimmed) return true;
  return UNRESOLVED_ADDRESS_PLACEHOLDERS.has(trimmed);
}

export function hasValidCoordinates(lat?: number | null, lng?: number | null): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    !isNaN(lat) &&
    !isNaN(lng) &&
    !(lat === 0 && lng === 0)
  );
}

export function formatCoordinates(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function getIncidentDisplayAddress(
  address?: string | null,
  lat?: number | null,
  lng?: number | null,
  fallbackPlaceholder: string = "Location acquiring..."
): string {
  const hasCoords = hasValidCoordinates(lat, lng);
  const isPlaceholder = isLocationPlaceholder(address);

  if (!isPlaceholder && address && address.trim()) {
    return address.trim();
  }

  if (hasCoords && lat != null && lng != null) {
    return formatCoordinates(lat, lng);
  }

  return fallbackPlaceholder;
}

export function getSosAlertState(params: SosAlertStateParams): SosAlertState {
  const contactsCount = params.contactsCount ?? params.contacts?.length ?? 0;
  const linkedGuardiansCount =
    params.linkedGuardiansCount ??
    params.userProfile?.linkedGuardianUids?.length ??
    0;
  const incidentGuardiansCount = Array.isArray(params.activeIncident?.guardians)
    ? params.activeIncident.guardians.length
    : 0;

  if (contactsCount === 0 && linkedGuardiansCount === 0 && incidentGuardiansCount === 0) {
    return "nobody";
  }

  const realTargetCount = getTotalTargets(params.activeIncident, params.contacts || [], linkedGuardiansCount);

  if (realTargetCount === 0) {
    return "nobody";
  }

  const isQueued =
    params.isQueued === true ||
    params.isOffline === true ||
    params.activeIncident?.status === "QUEUED";

  if (isQueued) {
    return "queued";
  }

  const notified =
    params.notifiedCount ??
    (params.activeIncident
      ? getNotifiedCount(params.activeIncident, params.contacts || [], linkedGuardiansCount)
      : 0);

  if (notified > 0) {
    return "delivered";
  }

  const hasServerResult =
    params.hasServerResult ??
    (typeof params.activeIncident?.delivered === "number" ||
      Array.isArray(params.activeIncident?.guardians));

  const dispatchFailed =
    params.dispatchFailed ??
    Boolean(
      params.activeIncident?.fcmLogs &&
        params.activeIncident.fcmLogs.length > 0 &&
        params.activeIncident.fcmLogs.every((l: any) => l.status === "FAILED")
    );

  if (hasServerResult || dispatchFailed) {
    // Result arrived with zero delivered or dispatch finally failed
    return "notDelivered";
  }

  const isUnconfirmed =
    params.elapsedSeconds !== undefined
      ? params.elapsedSeconds >= 45
      : params.elapsedMs !== undefined
        ? params.elapsedMs >= 45000
        : Boolean(params.unconfirmedTimedOut);

  if (isUnconfirmed) {
    return "unconfirmed";
  }

  const isTimedOut =
    params.elapsedSeconds !== undefined
      ? params.elapsedSeconds >= 8
      : params.elapsedMs !== undefined
        ? params.elapsedMs >= 8000
        : Boolean(params.pendingTimedOut);

  if (isTimedOut) {
    return "slow";
  }

  return "sending";
}

export const sosAlertState = getSosAlertState;
export default getSosAlertState;
