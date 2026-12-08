export type UserRole = "Parent" | "Child" | "Woman" | "Family Member";

export interface LinkedFamilyMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  pairingCode: string;
  linkedAt: string;
  relationship: string;
  telemetry?: DeviceTelemetry;
  isEmergencyActive?: boolean;
  activeSafeZoneName?: string;
  lastSeen?: string;
  fcmToken?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  pairingCode: string; // Used to link parent-child or woman-guardian
  linkedGuardianUids: string[];
  linkedMemberUids?: string[]; // Wards / Children / Family members linked to this guardian
  linkedMembersInfo?: Record<string, { name: string; role: UserRole; relationship: string; linkedAt: string }>;
  linkedMembers?: LinkedFamilyMember[];
  bloodType?: string;
  medicalConditions?: string;
  isBiometricsEnabled: boolean;
  guardianId?: string;
  createdDate: string;
  fcmToken?: string;
  lastTelemetry?: DeviceTelemetry;
  isEmergencyActive?: boolean;
  // Stored in Firestore — records what the user consented to at signup time.
  consentPreferences?: ConsentPreferences;
  hasSeenWelcomeTour?: boolean;
  hasSeenSosTooltip?: boolean;
  hasSeenPairingTooltip?: boolean;
  hasSeenCheckInTooltip?: boolean;
  hasSeenSafeZoneTooltip?: boolean;
}

/**
 * Per-category consent choices stored on the user document in Firestore.
 * Written at signup; can be updated in Settings.
 */
export interface ConsentPreferences {
  shareLocationWithGuardians: boolean;
  shareContactsWithGuardians: boolean;
  shareAiConversations: boolean;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: "Parent" | "Spouse" | "Sibling" | "Friend" | "Guardian" | "Emergency Services";
  priority: number; // 1 = Highest
  notifySMS: boolean;
  notifyCall: boolean;
  notifyPush: boolean;
  avatarColor: string;
}

export interface SafeZone {
  id: string;
  name: string;
  category: "Home" | "School" | "Office" | "Hospital" | "Custom" | "Workplace" | "Relative" | "Safe Haven";
  address: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  isActive: boolean;
  notifyOnEntry: boolean;
  notifyOnExit: boolean;
  lastSyncedTimestamp?: string;
  firestoreDocId?: string;
}

export interface CheckInTimerState {
  isActive: boolean;
  totalDurationSec: number;
  remainingSec: number;
  activityName: string; // e.g. "Cab Ride Home", "Late Night Walk", "Meeting Stranger"
  destinationAddress?: string;
  startedAt: string;
  expiresAt: string;
  isWarningPhase: boolean; // True when remaining <= warning threshold (e.g. 60s)
  requirePinToCancel: boolean;
  pinCode?: string; // e.g. "1234"
  warningBeepEnabled: boolean;
  isExpired?: boolean;
}

export interface SafetyAlert {
  id: string;
  title: string;
  description: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  timestamp: string;
  locationName: string;
  lat?: number;
  lng?: number;
  isResolved: boolean;
  type: "SOS_PANIC" | "GEOFENCE_EXIT" | "GEOFENCE_ENTRY" | "LOW_BATTERY" | "INACTIVITY" | "AI_RISK_WARN" | "VOICE_TRIGGER" | "CHECKIN_EXPIRED" | "CHECKIN_SAFE" | "INCIDENT_RESOLVED" | "GUARDIAN_LINK";
}

export interface DeviceTelemetry {
  batteryLevel: number;
  isCharging: boolean;
  batteryHealth?: "Good" | "Fair" | "Critical";
  isPowerSaveMode?: boolean;
  isGpsActive: boolean;
  gpsAccuracyMeters: number;
  speedKmH: number;
  headingDegrees?: number | null;
  networkStatus: "Online" | "Offline" | "Wi-Fi" | "5G" | "4G" | "3G" | "2G" | "SLOW-2G";
  signalDbm?: number;
  pingMs?: number;
  isOnline?: boolean;
  isNightTime: boolean;
  lastLocationName: string;
  currentAddress: string;
  cityState: string;
  currentLat: number;
  currentLng: number;
  lastUpdatedTimestamp: string;
  lastSeen?: string;
  locationPermissionForeground: "granted" | "denied" | "prompt";
  locationPermissionBackground: "granted" | "denied" | "prompt";
}

export interface AppSettings {
  theme: "light" | "dark";
  language: "en" | "ur";
  sosSensitivity: "high" | "medium" | "low";
  sosHoldDurationSec: number;
  shakeToSos: boolean;
  volumeButtonShortcut: boolean;
  silentSosMode: boolean;
  aiAutoAssessIntervalMin: number;
  voiceTriggerEnabled: boolean;
  voiceTriggerCodeword: string;
  speedJumpAlertEnabled?: boolean;
  permissions: {
    camera: boolean;
    microphone: boolean;
    location: boolean;
    backgroundLocation: boolean;
    notifications: boolean;
  };
  privacy: {
    endToEndEncryption: boolean;
    anonymousIncidentReporting: boolean;
    autoPurgeHistoryDays: number;
    // Granular consent flags (user-controlled, default true)
    shareLocationWithGuardians: boolean;    // GPS location shared with linked family members
    shareContactsWithGuardians: boolean;   // Emergency contacts shared with linked guardians
    shareAiConversations: boolean;         // AI chat conversations sent to Gemini for analysis
  };
}

export interface AIAssessmentResponse {
  safetyScore: number;
  statusCategory: "OPTIMAL" | "CAUTION" | "WARNING" | "CRITICAL" | "AI_CONSENT_DECLINED";
  assessment: string;
  actionableTips: string[];
  recommendedEmergencyAction?: string;
  source?: string;
  fallbackReason?: string;
  generatedAt?: string;
}

export interface AIChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface IncidentTimelineEvent {
  id: string;
  timeOffsetSec: number;
  timestamp: string;
  title: string;
  description: string;
  category: "ACTIVATION" | "GPS_CAP" | "FIRESTORE_SYNC" | "FCM_DISPATCH" | "SIREN_STROBE" | "MIC_AUDIO" | "GUARDIAN_ACK" | "RESOLVED" | "VOICE_TRIGGER" | "CHECKIN_TIMER";
  status: "completed" | "in_progress" | "alert";
}

export interface FCMNotificationLog {
  id: string;
  contactName: string;
  contactPhone: string;
  relationship: string;
  fcmMessageId: string | null;
  channel: "FCM_PUSH" | "SMS_GATEWAY" | "VOICE_CALL";
  status: "PENDING" | "DELIVERED" | "FAILED" | "NO_DEVICE_LINKED";
  timestamp: string;
  }

export interface IncidentRecord {
  id: string; // e.g. "INC-2026-8492"
  userId: string;
  userName: string;
  userPhone: string;
  userRole: UserRole;
  timestamp: string;
  locationName: string;
  currentAddress: string;
  lat: number;
  lng: number;
  batteryLevel: number;
  status: "DISPATCHED" | "INVESTIGATING" | "RESOLVED" | "QUEUED";
  silentMode: boolean;
  contactsNotifiedCount: number;
  fcmLogs: FCMNotificationLog[];
  timeline: IncidentTimelineEvent[];
  isSirenActive?: boolean;
  isStrobeActive?: boolean;
  isRecordingAudio?: boolean;
  guardianAcknowledged?: boolean;
  guardianName?: string;
  resolvedTimestamp?: string;
  triggerSource?: "MANUAL_BUTTON" | "VOICE_TRIGGER" | "CHECKIN_EXPIRED" | "SHAKE_GESTURE" | "HARDWARE_KEY";
  guardiansFound?: number;
  tokensFound?: number;
  delivered?: number;
  failed?: number;
  guardians?: Array<{ name: string; status: "delivered" | "no_device" | "failed" }>;
  dispatchPending?: boolean;
}

export interface ActiveIncidentDoc {
  incidentId: string;
  userId: string;
  userName: string;
  userPhone?: string;
  lat: number;
  lng: number;
  currentAddress: string;
  timestamp: string;
  status: "DISPATCHED" | "RESOLVED";
  resolvedAt?: string;
}

export interface WatchedIncidentAlert {
  incidentId: string;
  userId: string;
  userName: string;
  userPhone?: string;
  currentAddress: string;
  lat: number;
  lng: number;
  timestamp: string;
  status: "DISPATCHED" | "RESOLVED";
}

