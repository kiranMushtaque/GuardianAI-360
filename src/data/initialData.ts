import { UserProfile, EmergencyContact, SafeZone, SafetyAlert, DeviceTelemetry, AppSettings, LinkedFamilyMember } from "../types";

export const initialTelemetry: DeviceTelemetry = {
  batteryLevel: 0,
  isCharging: false,
  batteryHealth: "Good",
  isPowerSaveMode: false,
  isGpsActive: false,
  gpsAccuracyMeters: 0,
  speedKmH: 0,
  networkStatus: "Online",
  isOnline: true,
  isNightTime: false,
  lastLocationName: "Location not yet available",
  currentAddress: "Waiting for GPS signal",
  cityState: "N/A",
  currentLat: 0,
  currentLng: 0,
  lastUpdatedTimestamp: "Never",
  locationPermissionForeground: "prompt",
  locationPermissionBackground: "prompt",
};

export const defaultTelemetry: DeviceTelemetry = initialTelemetry;

export const defaultLinkedMembers: LinkedFamilyMember[] = [];

export const defaultProfile: UserProfile = {
  id: "",
  name: "",
  email: "",
  phone: "",
  role: "Woman",
  pairingCode: "",
  linkedGuardianUids: [],
  linkedMemberUids: [],
  linkedMembers: [],
  bloodType: "",
  medicalConditions: "",
  isBiometricsEnabled: false,
  createdDate: "",
  isEmergencyActive: false,
  consentPreferences: {
    shareLocationWithGuardians: true,
    shareContactsWithGuardians: true,
    shareAiConversations: true,
  },
};

export const defaultContacts: EmergencyContact[] = [
  {
    id: "cnt_03",
    name: "National Rescue Helpline (15)",
    phone: "15",
    relationship: "Emergency Services",
    priority: 1,
    notifySMS: true,
    notifyCall: true,
    notifyPush: false,
    avatarColor: "#3b82f6", // Blue
  },
];

export const defaultSafeZones: SafeZone[] = [];

export const defaultAlerts: SafetyAlert[] = [
  {
    id: "alt_101",
    title: "Safe Zone Exit Detected",
    description: "User exited 'Tech Campus' boundary at 18:45 PKT.",
    severity: "INFO",
    timestamp: "10 mins ago",
    locationName: "Civil Lines, Karachi",
    lat: 24.8512,
    lng: 67.028,
    isResolved: true,
    type: "GEOFENCE_EXIT",
  },
  {
    id: "alt_102",
    title: "AI Safety Recommendation",
    description: "Low lighting detected on current route during night hours. Agentic AI recommends taking Main Boulevard.",
    severity: "WARNING",
    timestamp: "25 mins ago",
    locationName: "Near Shahrah-e-Faisal Junction",
    isResolved: true,
    type: "AI_RISK_WARN",
  },
  {
    id: "alt_103",
    title: "Low Battery Caution",
    description: "Device battery dropped to 18%. Guardian alert dispatched to primary contact.",
    severity: "WARNING",
    timestamp: "2 hours ago",
    locationName: "Clifton Block 4",
    isResolved: true,
    type: "LOW_BATTERY",
  },
];

export const defaultSettings: AppSettings = {
  theme: "light",
  language: "en",
  sosSensitivity: "high",
  sosHoldDurationSec: 3,
  shakeToSos: true,
  volumeButtonShortcut: true,
  silentSosMode: false,
  aiAutoAssessIntervalMin: 15,
  voiceTriggerEnabled: false,
  voiceTriggerCodeword: "help me guardian",
  speedJumpAlertEnabled: false,
  permissions: {
    camera: true,
    microphone: true,
    location: true,
    backgroundLocation: true,
    notifications: true,
  },
  privacy: {
    endToEndEncryption: true,
    anonymousIncidentReporting: true,
    autoPurgeHistoryDays: 30,
    shareLocationWithGuardians: true,
    shareContactsWithGuardians: true,
    shareAiConversations: true,
  },
};

export const srsDocumentation = {
  title: "GuardianAI 360 - Software Requirements Specification (SRS)",
  version: "1.0.0 (Graduation Project Milestone 1 & 2)",
  disclaimer: "Legal & Ethical Safeguard: GuardianAI 360 is solely designed for personal protection, real-time family safety monitoring, emergency assistance, and situational hazard prevention. It strictly DOES NOT perform criminal profiling, identify suspects, make legal assertions, or replace official emergency authorities.",
  functionalRequirements: [
    {
      code: "FR-01",
      title: "Role-Based Safety Engine",
      description: "Supports Parent, Child, and Woman safety profiles with tailored UI layouts, telemetry frequency, and guardian permissions."
    },
    {
      code: "FR-02",
      title: "Agentic AI Safety Companion",
      description: "Integrates Gemini 3.6 Flash to analyze situational contexts (time, battery, geofence, user inputs) and return real-time safety scores, risk mitigation steps, and emergency instructions."
    },
    {
      code: "FR-03",
      title: "SOS Emergency Engine",
      description: "SOS by press and hold (duration selectable 1, 3 or 5 seconds, default 3), instant one-tap dispatch, optional shake gesture, live location and battery in the alert, push alerts to linked guardians, and an SMS fallback that opens the phone SMS app where the user presses Send (automatic SMS/call triggers and volume shortcut are unavailable)."
    },
    {
      code: "FR-04",
      title: "Priority Emergency Contacts Management",
      description: "Full Create, Read, Update, Delete functionality for trusted contacts with relationship labeling, priority ordering, and channel selection."
    },
    {
      code: "FR-05",
      title: "Dynamic Safe Zones & Circular Geofencing",
      description: "Define home, school, and work safe perimeters (100m - 1000m radius) with instant notification triggers on entry or exit."
    },
    {
      code: "FR-06",
      title: "Biometric Protection & Privacy Lock",
      description: "Face ID and Fingerprint simulation to secure sensitive settings, guardian pairing codes, and location history."
    }
  ],
  nonFunctionalRequirements: [
    {
      code: "NFR-01",
      title: "Ultra-Low Latency SOS",
      description: "Target panic alert dispatch latency under 1.5 seconds under standard cellular/5G/Wi-Fi connection."
    },
    {
      code: "NFR-02",
      title: "Offline Emergency Cache",
      description: "Local persistence via IndexedDB ensuring offline emergency numbers and SOS triggers function without active internet."
    },
    {
      code: "NFR-03",
      title: "Privacy & Zero Criminal Profiling",
      description: "Data is sent over HTTPS and stored in Google Firebase with zero third-party data tracking."
    }
  ]
};
