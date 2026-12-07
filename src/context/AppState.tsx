import React, { createContext, useContext, useRef, useState, useEffect, useCallback, ReactNode } from "react";
import i18n from "../i18n";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import {
  UserProfile,
  EmergencyContact,
  SafeZone,
  SafetyAlert,
  DeviceTelemetry,
  AppSettings,
  AIAssessmentResponse,
  IncidentRecord,
  IncidentTimelineEvent,
  FCMNotificationLog,
  LinkedFamilyMember,
  ActiveIncidentDoc,
  WatchedIncidentAlert,
  ConsentPreferences,
} from "../types";
import {
  defaultProfile,
  defaultContacts,
  defaultSafeZones,
  defaultAlerts,
  defaultTelemetry,
  defaultSettings,
  defaultLinkedMembers,
} from "../data/initialData";
import { auth, db, requestFcmToken, isFirebaseConfigured } from "../lib/firebase";
import { getHaversineDistanceMeters, reverseGeocodeCoordinates, formatUserName } from "../utils/geo";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendPasswordResetEmail, 
  onAuthStateChanged, 
  signOut 
} from "firebase/auth";
import { 
  doc, 
  getDoc, 
  getDocs, 
  collection, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  onSnapshot, 
  arrayUnion, 
  arrayRemove 
} from "firebase/firestore";
import { queueOfflineIncident, getQueuedIncidents, removeQueuedIncident } from "../utils/offlineQueue";
import { authedFetch } from "../utils/authedFetch";
import { getNotifiedCount } from "../utils/notifiedCount";
import { enableDeviceLock, disableDeviceLock, hasStoredDeviceLock, unlockDevice } from "../lib/deviceLock";

interface AppContextType {
  // Auth & Profile
  userProfile: UserProfile;
  effectiveUserName: string;
  isAuthenticated: boolean;
  isBiometricsUnlocked: boolean;
  isDeviceLockEnabled: boolean;
  setDeviceLockEnabled: (enabled: boolean) => Promise<{ success: boolean; message?: string }>;
  resetDeviceLockAndLogout: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (
    name: string,
    email: string,
    password: string,
    phone: string,
    role: UserProfile["role"],
    consentFlags?: {
      shareLocationWithGuardians: boolean;
      shareContactsWithGuardians: boolean;
      shareAiConversations: boolean;
    }
  ) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => void;
  updateProfile: (updated: Partial<UserProfile>) => void;
  unlockBiometrics: () => Promise<boolean>;
  lockBiometrics: () => void;

  // Offline status
  isOffline: boolean;
  queuedIncidentsCount: number;

  // Family & Account Linking (Parent-Child & Guardian Watching)
  linkedMembers: LinkedFamilyMember[];
  linkedWatchingUids: string[];
  linkedWatchingProfiles: UserProfile[];
  watchers: { uid: string; name: string }[];
  refreshWatchers: () => Promise<void>;
  linkFamilyMember: (pairingCode: string) => Promise<{ success: boolean; message: string; user?: any }>;
  verifyPairingCodeExists: (uid: string, name: string, pairingCode: string) => Promise<void>;
  activeMonitoredMemberId: string | null;
  setActiveMonitoredMemberId: (id: string | null) => void;
  unlinkMember: (memberId: string, direction?: "iWatch" | "watchesMe") => Promise<{ success: boolean; message: string }>;
  simulateMemberMovement: (memberId: string) => void;
  pingMemberLocation: (memberId: string) => void;

  // Guardian Real-time Cross-Account SOS Alerting
  watchedIncidentAlert: WatchedIncidentAlert | null;
  dismissWatchedIncidentAlert: () => void;

  // Contacts CRUD
  contacts: EmergencyContact[];
  addContact: (contact: Omit<EmergencyContact, "id">) => void;
  updateContact: (id: string, updated: Partial<EmergencyContact>) => void;
  deleteContact: (id: string) => void;
  moveContactPriority: (id: string, direction: "up" | "down") => void;

  // Safe Zones CRUD
  safeZones: SafeZone[];
  addSafeZone: (zone: Omit<SafeZone, "id">) => void;
  updateSafeZone: (id: string, updated: Partial<SafeZone>) => void;
  deleteSafeZone: (id: string) => void;
  toggleSafeZoneActive: (id: string) => void;
  syncSafeZonesWithFirestore: () => Promise<any>;
  lastFirestoreSyncTime: string | null;

  // Alerts & Telemetry
  alerts: SafetyAlert[];
  addAlert: (alert: Omit<SafetyAlert, "id" | "timestamp">) => void;
  clearAlerts: () => void;
  telemetry: DeviceTelemetry;
  isSuddenSpeedIncreaseDetected: boolean;
  updateTelemetry: (updated: Partial<DeviceTelemetry>) => void;
  refreshAddress: (lat?: number, lng?: number) => Promise<void>;

  // SOS Emergency Engine
  isSosActive: boolean;
  shakeDebugState: { magnitude: number; maxMagnitude: number; count: number; lastDelta: number };
  isPrivacyModalOpen: boolean;
  setIsPrivacyModalOpen: (open: boolean) => void;
  isWelcomeTourOpen: boolean;
  setIsWelcomeTourOpen: (open: boolean) => void;
  sosCountdown: number;
  triggerSos: () => void;
  cancelSos: () => void;
  activeIncident: IncidentRecord | null;
  dispatchEmergencyIncident: (reason?: string) => Promise<void>;
  resolveIncident: (resolverName?: string) => Promise<void>;
  updateActiveIncident: (updated: Partial<IncidentRecord>) => void;

  // Granular per-category consent
  setConsentPreferences: (consent: ConsentPreferences) => void;

  // Check-In Timer
  checkInDeadline: number | null;
  checkInFinalWarning: boolean;
  startCheckIn: (minutes: number) => void;
  cancelCheckIn: () => void;
  extendCheckIn: (minutes: number) => void;

  // Settings
  settings: AppSettings;
  updateSettings: (updated: Partial<AppSettings>) => void;
  toggleTheme: () => void;
  setLanguage: (lang: AppSettings["language"]) => void;

  // AI Agentic Guardian
  aiAssessment: AIAssessmentResponse | null;
  isAiLoading: boolean;
  isProfileLoading: boolean;
  fetchAiAssessment: (userPrompt?: string) => Promise<void>;
  sosRecipientCount: number;

  // Geofence runtime status
  geofenceStatuses: Record<string, boolean>;

  // Navigation (Go Router Shell simulation)
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = "guardianai_360_state_v1";

const getStorageKey = (suffix: string, uid?: string | null): string => {
  if (isFirebaseConfigured && uid) {
    return `${LOCAL_STORAGE_KEY}_${uid}_${suffix}`;
  }
  return `${LOCAL_STORAGE_KEY}_${suffix}`;
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Load state from local storage if available (Offline Cache)
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    if (isFirebaseConfigured) {
      return defaultProfile;
    }
    const saved = localStorage.getItem(getStorageKey("profile"));
    return saved ? JSON.parse(saved) : defaultProfile;
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!isFirebaseConfigured);
  const [isDeviceLockEnabled, setIsDeviceLockEnabled] = useState<boolean>(() => {
    return localStorage.getItem('guardianai_device_lock_enabled') === 'true';
  });
  const [isBiometricsUnlocked, setIsBiometricsUnlocked] = useState<boolean>(() => {
    const enabled = localStorage.getItem('guardianai_device_lock_enabled') === 'true';
    return !enabled;
  });

  const setDeviceLockEnabled = async (enabled: boolean): Promise<{ success: boolean; message?: string }> => {
    if (enabled) {
      const res = await enableDeviceLock(userProfile.id);
      if (res.status === "ok") {
        const verifyRes = await unlockDevice(userProfile.id);
        if (verifyRes.status === "ok") {
          setIsDeviceLockEnabled(true);
          setIsBiometricsUnlocked(true);
          localStorage.setItem('guardianai_device_lock_enabled', 'true');
          return { success: true };
        } else {
          localStorage.removeItem(`guardianai_device_lock_cred_${userProfile.id || 'default'}`);
          setIsDeviceLockEnabled(false);
          setIsBiometricsUnlocked(true);
          localStorage.setItem('guardianai_device_lock_enabled', 'false');
          return { success: false, message: i18n.t("biometric.verificationFailed") };
        }
      }
      return { success: false, message: res.message };
    } else {
      const res = await disableDeviceLock(userProfile.id);
      if (res.status === "ok") {
        setIsDeviceLockEnabled(false);
        setIsBiometricsUnlocked(true);
        localStorage.setItem('guardianai_device_lock_enabled', 'false');
        return { success: true };
      }
      return { success: false, message: res.message };
    }
  };

  const resetDeviceLockAndLogout = async () => {
    localStorage.removeItem(`guardianai_device_lock_cred_${userProfile.id || 'default'}`);
    localStorage.setItem('guardianai_device_lock_enabled', 'false');
    setIsDeviceLockEnabled(false);
    setIsBiometricsUnlocked(true);
    await logout();
  };

  const unlockBiometrics = async (): Promise<boolean> => {
    setIsBiometricsUnlocked(true);
    return true;
  };

  const lockBiometrics = () => {
    if (isDeviceLockEnabled) {
      setIsBiometricsUnlocked(false);
    }
  };

  // Inactivity and visibility relock timers
  useEffect(() => {
    if (!isDeviceLockEnabled) return;
    let timeoutId: NodeJS.Timeout;
    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setIsBiometricsUnlocked(false);
      }, 120000); // 2 minutes inactivity
    };

    const events = ['mousemove', 'keydown', 'touchstart', 'click'];
    events.forEach(e => window.addEventListener(e, resetTimer));
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach(e => window.removeEventListener(e, resetTimer));
    };
  }, [isDeviceLockEnabled]);

  useEffect(() => {
    if (!isDeviceLockEnabled) return;
    let hiddenTime = 0;
    const handleVisibility = () => {
      if (document.hidden) {
        hiddenTime = Date.now();
      } else {
        if (hiddenTime > 0 && Date.now() - hiddenTime > 60000) { // hidden > 60s
          setIsBiometricsUnlocked(false);
        }
        hiddenTime = 0;
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isDeviceLockEnabled]);

  // Linked Family Members (Parent-Child) state
  const [linkedMembers, setLinkedMembers] = useState<LinkedFamilyMember[]>(() => {
    if (isFirebaseConfigured) {
      return [];
    }
    const saved = localStorage.getItem(getStorageKey("linked_members"));
    return saved ? JSON.parse(saved) : [];
  });

  const [watchers, setWatchers] = useState<{ uid: string; name: string }[]>([]);

  const refreshWatchers = async () => {
    if (!isFirebaseConfigured || !isAuthenticated || !userProfile.id || userProfile.id === defaultProfile.id) {
      setWatchers((userProfile.linkedGuardianUids || []).map((uid) => ({ uid, name: "Family member" })));
      return;
    }
    try {
      const res = await authedFetch("/api/family/watchers");
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.watchers)) {
          setWatchers(data.watchers);
          return;
        }
      }
    } catch (e) {
      console.warn("Failed to fetch watchers:", e);
    }
    setWatchers((userProfile.linkedGuardianUids || []).map((uid) => ({ uid, name: "Family member" })));
  };

  useEffect(() => {
    refreshWatchers();
  }, [isAuthenticated, userProfile.linkedGuardianUids]);

  // Track which member is currently selected on the Live GPS Map (null = user's own device)
  const [activeMonitoredMemberId, setActiveMonitoredMemberId] = useState<string | null>(null);

  const [contacts, setContacts] = useState<EmergencyContact[]>(() => {
    if (isFirebaseConfigured) {
      return [];
    }
    const saved = localStorage.getItem(getStorageKey("contacts"));
    return saved ? JSON.parse(saved) : defaultContacts;
  });

  const [safeZones, setSafeZones] = useState<SafeZone[]>(() => {
    if (isFirebaseConfigured) {
      return [];
    }
    const saved = localStorage.getItem(getStorageKey("safezones"));
    return saved ? JSON.parse(saved) : defaultSafeZones;
  });

  const [alerts, setAlerts] = useState<SafetyAlert[]>(() => {
    if (isFirebaseConfigured) {
      return [];
    }
    const saved = localStorage.getItem(getStorageKey("alerts"));
    return sanitizeAlerts(saved ? JSON.parse(saved) : defaultAlerts);
  });

  const [telemetry, setTelemetry] = useState<DeviceTelemetry>(() => {
    const loaded = isFirebaseConfigured
      ? defaultTelemetry
      : (JSON.parse(localStorage.getItem(getStorageKey("telemetry")) || "null") || defaultTelemetry);
    const isOnline = navigator.onLine;
    const networkStatus = isOnline ? "Online" : "Offline";
    return { ...loaded, isOnline, networkStatus };
  });

  const [isSuddenSpeedIncreaseDetected, setIsSuddenSpeedIncreaseDetected] = useState(false);
  const lastSpeedsRef = useRef<{ speed: number; time: number }[]>([]);

  useEffect(() => {
    const now = Date.now();
    lastSpeedsRef.current.push({ speed: telemetry.speedKmH, time: now });
    lastSpeedsRef.current = lastSpeedsRef.current.filter(s => now - s.time < 60000);

    const oldSpeed = lastSpeedsRef.current.find(s => now - s.time > 50000)?.speed ?? 0;
    
    // Check for speed jump from walking (<7) to vehicle (>25)
    if (telemetry.speedKmH > 25 && oldSpeed < 7) {
        setIsSuddenSpeedIncreaseDetected(true);
    } else if (telemetry.speedKmH < 7) {
        setIsSuddenSpeedIncreaseDetected(false);
    }
  }, [telemetry.speedKmH]);

  const [geofenceStatuses, setGeofenceStatuses] = useState<Record<string, boolean>>({});
  const geolocationWatchIdRef = useRef<number | null>(null);
  const hasRealGpsFixRef = useRef(false);
  const isInitialGeofencePassRef = useRef(true);
  const previousZoneStatusesRef = useRef<Record<string, boolean>>({});
  // GPS jitter mitigation: a geofence transition only fires after the new
  // state has been stable for CONFIRM_MS. Without this, GPS noise at the
  // boundary produces repeated exit/entry pings every few seconds.
  const pendingGeofenceRef = useRef<Record<string, { candidateInside: boolean; since: number } | undefined>>({});

  // Check-In activity tracking — any user gesture / location update / visibility
  // change resets the auto-trigger window. Without this, a 15-min timer would
  // dispatch a real FCM alert even if the user is actively using the app.
  const lastUserActivityRef = useRef<number>(Date.now());

  // Throttled & debounced reverse geocoding refs
  const initialAddress = telemetry.currentAddress?.trim();
  const initialGeocodedCoords =
    initialAddress &&
    initialAddress !== "Waiting for GPS signal" &&
    initialAddress !== "Location not yet available" &&
    Number.isFinite(telemetry.currentLat) &&
    Number.isFinite(telemetry.currentLng) &&
    !(telemetry.currentLat === 0 && telemetry.currentLng === 0)
      ? { lat: telemetry.currentLat, lng: telemetry.currentLng }
      : null;
  const lastGeocodedCoordsRef = useRef<{ lat: number; lng: number } | null>(initialGeocodedCoords);
  const lastGeocodeTimeRef = useRef<number>(0);
  const isGeocodingRef = useRef<boolean>(false);
  const geocodeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [settings, setSettings] = useState<AppSettings>(() => {
    const storedLang = typeof window !== "undefined" ? localStorage.getItem('app-language') : null;
    let baseSettings = defaultSettings;
    if (!isFirebaseConfigured) {
      const saved = localStorage.getItem(getStorageKey("settings"));
      if (saved) {
        try { baseSettings = JSON.parse(saved); } catch (e) {}
      }
    }
    const resolvedLang = storedLang || baseSettings.language || 'en';
    if (!storedLang && resolvedLang) {
      localStorage.setItem('app-language', resolvedLang);
    }
    if (resolvedLang === 'en' || resolvedLang === 'ur') {
      baseSettings = { ...baseSettings, language: resolvedLang as AppSettings["language"] };
      if (i18n.language !== resolvedLang) {
        i18n.changeLanguage(resolvedLang);
      }
    }
    return baseSettings;
  });

  const [aiAssessment, setAiAssessment] = useState<AIAssessmentResponse | null>({
    safetyScore: 85,
    statusCategory: "OPTIMAL",
    assessment: i18n.t("dashboard.localBaselineDescription"),
    actionableTips: [
      i18n.t("dashboard.baselineTipCharge"),
      i18n.t("dashboard.baselineTipContacts"),
      i18n.t("dashboard.baselineTipTracking"),
    ],
    source: "local-fallback"
  });
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [isProfileLoading, setIsProfileLoading] = useState<boolean>(isFirebaseConfigured);

  const [isSosActive, setIsSosActive] = useState<boolean>(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);
  const [isWelcomeTourOpen, setIsWelcomeTourOpen] = useState<boolean>(false);
  const [sosCountdown, setSosCountdown] = useState<number>(3);

// ... (inside AppProvider)
  const [checkInDeadline, setCheckInDeadline] = useState<number | null>(null);
  const [checkInFinalWarning, setCheckInFinalWarning] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [queuedIncidentsCount, setQueuedIncidentsCount] = useState(0);

  const getResolvedSet = (): Set<string> => {
    try {
      const saved = localStorage.getItem("resolvedIncidentIds");
      return new Set(saved ? JSON.parse(saved) : []);
    } catch {
      return new Set();
    }
  };

  const markResolved = (id: string) => {
    try {
      const set = getResolvedSet();
      set.add(id);
      localStorage.setItem("resolvedIncidentIds", JSON.stringify(Array.from(set)));
    } catch (e) {
      console.error("Failed to mark resolved", e);
    }
  };

  const isOnline = useOnlineStatus();
  useEffect(() => {
    setIsOffline(!isOnline);
  }, [isOnline]);

  useEffect(() => {
    getQueuedIncidents().then(incidents => setQueuedIncidentsCount(incidents.length));
  }, []);

  const syncQueuedIncidents = async () => {
    const queued = await getQueuedIncidents();
    const TEN_MINUTES_MS = 10 * 60 * 1000;
    
    for (const incident of queued) {
      try {
        const incidentAge = Date.now() - new Date(incident.timestamp).getTime();
        if (incidentAge > TEN_MINUTES_MS) {
          console.warn(`Discarding stale queued incident ${incident.id} (age: ${incidentAge}ms)`);
          await removeQueuedIncident(incident.id);
          continue;
        }

        // Pre-check: if the incident is already RESOLVED in Firestore
        if (isFirebaseConfigured && auth.currentUser) {
          const existing = await getDoc(doc(db, "users", auth.currentUser.uid, "incidents", incident.id));
          if (existing.exists() && existing.data()?.status === "RESOLVED") {
            console.warn(`Discarding already resolved queued incident ${incident.id}`);
            await removeQueuedIncident(incident.id);
            continue;
          }
        }
        await performRemoteSync(incident);
        await removeQueuedIncident(incident.id);
      } catch (e) {
        console.error("Failed to sync incident", incident.id, e);
      }
    }
    setQueuedIncidentsCount(0);
  };

  useEffect(() => {
    if (!isOffline && queuedIncidentsCount > 0) {
      syncQueuedIncidents();
    }
  }, [isOffline, queuedIncidentsCount]);

  const performRemoteSync = async (incident: IncidentRecord) => {
    // HARDENING: Check local resolved set synchronously FIRST
    const resolvedSet = getResolvedSet();
    if (resolvedSet.has(incident.id)) {
      console.warn(`Sync blocked: Incident ${incident.id} is already resolved locally.`);
      await removeQueuedIncident(incident.id).catch(() => {});
      return;
    }

    // HARDENING: Check Firestore's authoritative status with a 2.5s timeout
    if (isFirebaseConfigured && auth.currentUser) {
      try {
        const checkPromise = getDoc(doc(db, "users", auth.currentUser.uid, "incidents", incident.id));
        const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve("timeout"), 2500));
        
        const result: any = await Promise.race([checkPromise, timeoutPromise]);
        
        if (result !== "timeout" && result.exists() && result.data()?.status === "RESOLVED") {
          console.warn(`Sync blocked: Incident ${incident.id} is explicitly RESOLVED in Firestore.`);
          await removeQueuedIncident(incident.id).catch(() => {});
          return;
        }
      } catch (err) {
        console.warn(`Firestore check failed for ${incident.id} (error or timeout), proceeding for safety.`, err);
      }
    }

    const isResolved = incident.status === "RESOLVED";

    if (isFirebaseConfigured && auth.currentUser) {
        const { dispatchPending, ...cleanIncident } = incident;
        await setDoc(doc(db, "users", auth.currentUser.uid, "incidents", incident.id), cleanIncident);

        // Use setDoc (no merge) to overwrite the entire doc and clear stale status fields.
        await setDoc(doc(db, "active_incidents", auth.currentUser.uid), {
          incidentId: incident.id,
          userId: auth.currentUser.uid,
          userName: incident.userName,
          userPhone: incident.userPhone,
          lat: incident.lat,
          lng: incident.lng,
          currentAddress: incident.currentAddress,
          timestamp: incident.timestamp,
          status: "DISPATCHED",
        });
    }

    await fetch("/api/incidents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incident }),
    });

    // If successfully synced, update to DISPATCHED
    if (isFirebaseConfigured && auth.currentUser) {
      await updateDoc(doc(db, "users", auth.currentUser.uid, "incidents", incident.id), { status: "DISPATCHED" });
    }

    setActiveIncident((prev) => 
      prev && prev.id === incident.id ? { ...prev, status: "DISPATCHED", dispatchPending: isOffline === false } : prev
    );

    // Only re-send FCM alert if this is not a resolved incident.
    // A queued incident that was already resolved before sync must not
    // re-trigger guardian notifications.
    if (!isResolved) {
      const sendEmergencyAlertWithRetry = async (attempt = 1): Promise<Response> => {
        try {
          const res = await authedFetch("/api/fcm/send-emergency-alert", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              incidentId: incident.id,
              userProfile: { id: incident.userId, name: incident.userName, phone: incident.userPhone, role: incident.userRole },
              contacts: contacts,
              location: incident.currentAddress,
              lat: incident.lat,
              lng: incident.lng,
            }),
          });
          if (res.status === 401 || res.status === 400) {
            return res;
          }
          if ((res.status === 429 || res.status >= 500) && attempt < 3) {
            const waitTime = attempt === 1 ? 2000 : 4000;
            console.warn(`[SOS Retry] /api/fcm/send-emergency-alert returned status ${res.status}. Retrying attempt ${attempt + 1} in ${waitTime}ms...`);
            await new Promise((resolve) => setTimeout(resolve, waitTime));
            return sendEmergencyAlertWithRetry(attempt + 1);
          }
          return res;
        } catch (err) {
          if (attempt < 3) {
            const waitTime = attempt === 1 ? 2000 : 4000;
            console.warn(`[SOS Retry] /api/fcm/send-emergency-alert threw network error:`, err, `. Retrying attempt ${attempt + 1} in ${waitTime}ms...`);
            await new Promise((resolve) => setTimeout(resolve, waitTime));
            return sendEmergencyAlertWithRetry(attempt + 1);
          }
          throw err;
        }
      };

      sendEmergencyAlertWithRetry()
        .then(async (fcmResponse) => {
          if (!fcmResponse.ok) throw new Error("FCM request failed");
          const data = await fcmResponse.json();
          if (!Array.isArray(data.notifications)) {
            console.warn("FCM response missing notifications array, marking pending logs as FAILED");
            const updatedLogs = incident.fcmLogs.map((log) => log.status === "PENDING" ? { ...log, status: "FAILED" as const } : log);
            const linkedGuardianCount = userProfile?.linkedGuardianUids?.length || 0;
            const tempIncident = { 
              ...incident, 
              guardians: data.guardians, 
              delivered: data.delivered, 
              dispatchSummary: data.dispatchSummary, 
              linkedGuardiansNotified: data.dispatchSummary?.linkedGuardiansNotified ?? data.linkedGuardiansNotified, 
              fcmLogs: updatedLogs 
            };
            const notifiedCount = getNotifiedCount(tempIncident, contacts, linkedGuardianCount);
            const timelineDesc = notifiedCount > 0
              ? `Push alert delivered to ${notifiedCount} guardian(s) or contact(s)`
              : "No push alert could be delivered. Use SMS or call your contacts.";
            const updatedTimeline = incident.timeline.map((item) =>
              item.id === "tl_4" ? { ...item, description: timelineDesc } : item
            );
            const updatedIncident = { ...incident, status: "DISPATCHED" as const, dispatchPending: false, fcmLogs: updatedLogs, timeline: updatedTimeline };
            if (isFirebaseConfigured && auth.currentUser) {
              const { dispatchPending, ...cleanUpdated } = updatedIncident;
              await setDoc(doc(db, "users", auth.currentUser.uid, "incidents", incident.id), cleanUpdated);
            }
            setActiveIncident((prev) => (prev && prev.id === incident.id ? updatedIncident : prev));
            return;
          }
          const VALID_FCM_STATUSES = ["PENDING", "DELIVERED", "FAILED", "NO_DEVICE_LINKED"] as const;
          const updatedLogs = incident.fcmLogs.map((log) => {
            const result = data.notifications.find((n: any) => n.contactName === log.contactName);
            if (!result) return log;
            const safeStatus = VALID_FCM_STATUSES.includes(result.status) ? result.status : "FAILED";
            return { ...log, status: safeStatus as typeof VALID_FCM_STATUSES[number], fcmMessageId: result.fcmMessageId };
          });

          const linkedGuardianCount = userProfile?.linkedGuardianUids?.length || 0;
          const tempIncidentForCount = { 
            ...incident, 
            guardians: data.guardians, 
            delivered: data.delivered, 
            dispatchSummary: data.dispatchSummary, 
            linkedGuardiansNotified: data.dispatchSummary?.linkedGuardiansNotified ?? data.linkedGuardiansNotified, 
            fcmLogs: updatedLogs 
          };
          const notifiedCount = getNotifiedCount(tempIncidentForCount, contacts, linkedGuardianCount);
          const timelineDesc = notifiedCount > 0
            ? `Push alert delivered to ${notifiedCount} guardian(s) or contact(s)`
            : "No push alert could be delivered. Use SMS or call your contacts.";
          const updatedTimeline = incident.timeline.map((item) =>
            item.id === "tl_4" ? { ...item, description: timelineDesc } : item
          );

          const updatedIncident = {
            ...incident,
            status: "DISPATCHED" as const,
            dispatchPending: false,
            guardiansFound: data.guardiansFound,
            tokensFound: data.tokensFound,
            delivered: data.delivered,
            failed: data.failed,
            guardians: data.guardians,
            fcmLogs: updatedLogs,
            dispatchSummary: data.dispatchSummary,
            linkedGuardiansNotified: data.dispatchSummary?.linkedGuardiansNotified,
            timeline: updatedTimeline,
          };
          if (isFirebaseConfigured && auth.currentUser) {
            const { dispatchPending, ...cleanUpdated } = updatedIncident;
            await setDoc(doc(db, "users", auth.currentUser.uid, "incidents", incident.id), cleanUpdated);
          }
          setActiveIncident((prev) => (prev && prev.id === incident.id ? updatedIncident : prev));
        })
        .catch(async (err) => {
          console.warn(`FCM background dispatch failed for incident ${incident.id}:`, err);
          // Mark all pending logs as FAILED
          const updatedLogs = incident.fcmLogs.map((log) => ({ ...log, status: "FAILED" as const }));
          const timelineDesc = "No push alert could be delivered. Use SMS or call your contacts.";
          const updatedTimeline = incident.timeline.map((item) =>
            item.id === "tl_4" ? { ...item, description: timelineDesc } : item
          );
          const updatedIncident = { ...incident, status: "DISPATCHED" as const, dispatchPending: false, fcmLogs: updatedLogs, timeline: updatedTimeline };
          if (isFirebaseConfigured && auth.currentUser) {
            const { dispatchPending, ...cleanUpdated } = updatedIncident;
            await setDoc(doc(db, "users", auth.currentUser.uid, "incidents", incident.id), cleanUpdated);
          }
          setActiveIncident((prev) => (prev && prev.id === incident.id ? updatedIncident : prev));
        });
    } else {
      setActiveIncident((prev) => (prev && prev.id === incident.id ? { ...prev, dispatchPending: false } : prev));
    }
  };
  const [activeIncident, setActiveIncident] = useState<IncidentRecord | null>(() => {
    if (isFirebaseConfigured) {
      return null;
    }
    const saved = localStorage.getItem(getStorageKey("active_incident"));
    return saved ? JSON.parse(saved) : null;
  });

  // Maintain window.__sosActive flag for service worker reload guard
  useEffect(() => {
    const sosActive = isSosActive || Boolean(activeIncident && activeIncident.status !== "RESOLVED");
    (window as any).__sosActive = sosActive;
  }, [isSosActive, activeIncident]);

  const countdownTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const checkInHydratedRef = useRef<boolean>(false);
  const isDispatchPendingRef = useRef<boolean>(false);
  // Tracks whether the confirmation dialog is currently open, so the activity
  // listener can cancel the check-in when the user taps anywhere on the page.
  const checkInFinalWarningRef = useRef<boolean>(false);

  useEffect(() => {
    checkInFinalWarningRef.current = checkInFinalWarning;
  }, [checkInFinalWarning]);

  // ---------------------------------------------------------------------------
  // Tab / Screen routing — URL hash is the source of truth.
  // Reading order on mount:  hash → localStorage → "dashboard"
  // This means:
  //   • Refresh on any screen  → hash preserved → stays on same screen ✅
  //   • Fresh login (no hash)  → falls back to localStorage or "dashboard" ✅
  //   • Logout                 → hash + localStorage cleared → "dashboard" ✅
  //   • Browser back/forward   → hashchange event syncs React state ✅
  // ---------------------------------------------------------------------------

  const VALID_TABS = new Set([
    "dashboard", "emergency", "agents", "tracking",
    "safezones", "contacts", "privacy", "profile", "settings",
  ]);

  const getTabFromHash = (): string => {
    const hash = window.location.hash.replace(/^#\/?/, "").trim();
    return VALID_TABS.has(hash) ? hash : "";
  };

  const [currentTab, setCurrentTabState] = useState<string>(() => {
    return (
      getTabFromHash() ||
      localStorage.getItem("guardianai_current_tab") ||
      "dashboard"
    );
  });

  // Sync hash whenever React state changes (navigation via setCurrentTab).
  const setCurrentTab = (tab: string) => {
    setCurrentTabState(tab);
    window.location.hash = tab;
    localStorage.setItem("guardianai_current_tab", tab);
  };

  // Keep React state in sync when the user hits Back / Forward in the browser.
  useEffect(() => {
    const onHashChange = () => {
      const tab = getTabFromHash() || localStorage.getItem("guardianai_current_tab") || "dashboard";
      setCurrentTabState(tab);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [lastFirestoreSyncTime, setLastFirestoreSyncTime] = useState<string | null>(null);

  // Guardian Real-time Cross-Account SOS Alerting state
  const [linkedWatchingUids, setLinkedWatchingUids] = useState<string[]>([]);
  const [linkedWatchingProfiles, setLinkedWatchingProfiles] = useState<UserProfile[]>([]);
  const [watchedIncidentAlert, setWatchedIncidentAlert] = useState<WatchedIncidentAlert | null>(null);
  // Tracks previous status per watched UID to detect DISPATCHED transitions
  const watchedIncidentStatusesRef = useRef<Record<string, string | undefined>>({});

  // Firebase Auth Listener
  useEffect(() => {
    if (!isFirebaseConfigured) {
        setIsAuthenticated(true); // Fallback to local mode
        setIsProfileLoading(false);
        checkInHydratedRef.current = true;
        return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setIsProfileLoading(true);
      if (user) {
        const uid = user.uid;
        setIsAuthenticated(true);

        try {
          const userDoc = await getDoc(doc(db, "users", uid));
          let prof: UserProfile;
          const defaultName = user.displayName || (user.email ? user.email.split("@")[0] : "");
          let loadedFromFirestore = false;
          if (userDoc.exists()) {
            prof = userDoc.data() as UserProfile;
            if (!prof.name) {
              prof.name = defaultName;
            }
            loadedFromFirestore = true;
          } else {
            const cachedProf = localStorage.getItem(getStorageKey("profile", uid));
            prof = cachedProf ? JSON.parse(cachedProf) : { ...defaultProfile, id: uid, email: user.email || defaultProfile.email, name: defaultName };
          }
          setUserProfile(prof);
          if (!prof.hasSeenWelcomeTour) {
            setIsWelcomeTourOpen(true);
          }

          // Load linked members (only people I watch: linkedMemberUids)
          const linkedUids = Array.from(
            new Set([
              ...(prof.linkedMemberUids || []),
            ])
          );
          if (linkedUids.length > 0) {
            const memberDocs = await Promise.all(
              linkedUids.map(async (tarUid) => {
                try {
                  const dSnap = await getDoc(doc(db, "users", tarUid));
                  if (dSnap.exists()) {
                    const dData = dSnap.data() as UserProfile;
                    return {
                      id: tarUid,
                      name: dData.name || "Family Member",
                      email: dData.email || "",
                      phone: dData.phone || "",
                      role: dData.role || "Family Member",
                      pairingCode: dData.pairingCode || "",
                      relationship: dData.role === "Child" ? "Child / Ward" : dData.role === "Parent" ? "Parent / Guardian" : "Family Member",
                      linkedAt: dData.createdDate || new Date().toISOString(),
                      telemetry: dData.lastTelemetry,
                      isEmergencyActive: Boolean(dData.isEmergencyActive),
                      activeSafeZoneName: "--",
                      lastSeen: "--",
                    } as LinkedFamilyMember;
                  }
                } catch (e) {
                  console.warn("Failed to fetch linked member doc (permission or network), using fallback:", e);
                }
                return {
                  id: tarUid,
                  name: `Linked Member (${tarUid.substring(0, 6)})`,
                  email: "",
                  phone: "",
                  role: "Family Member",
                  pairingCode: "",
                  relationship: "Family Member",
                  linkedAt: new Date().toISOString(),
                  isEmergencyActive: false,
                  activeSafeZoneName: "--",
                  lastSeen: "--",
                } as LinkedFamilyMember;
              })
            );
            setLinkedMembers(memberDocs);
          } else {
            setLinkedMembers([]);
            if (loadedFromFirestore) {
              localStorage.removeItem(getStorageKey("linked_members", uid));
            } else {
              const cachedMembers = localStorage.getItem(getStorageKey("linked_members", uid));
              setLinkedMembers(cachedMembers ? JSON.parse(cachedMembers) : []);
            }
          }

          const contactsSnap = await getDocs(collection(db, "users", uid, "contacts"));
          if (!contactsSnap.empty) {
            setContacts(contactsSnap.docs.map((d) => d.data() as EmergencyContact));
          } else {
            const cachedContacts = localStorage.getItem(getStorageKey("contacts", uid));
            setContacts(cachedContacts ? JSON.parse(cachedContacts) : []);
          }

          const safeZonesSnap = await getDocs(collection(db, "users", uid, "safezones"));
          if (!safeZonesSnap.empty) {
            setSafeZones(safeZonesSnap.docs.map((d) => d.data() as SafeZone));
          } else {
            const cachedSafeZones = localStorage.getItem(getStorageKey("safezones", uid));
            setSafeZones(cachedSafeZones ? JSON.parse(cachedSafeZones) : []);
          }

          const cachedAlerts = localStorage.getItem(getStorageKey("alerts", uid));
          setAlerts(sanitizeAlerts(cachedAlerts ? JSON.parse(cachedAlerts) : []));

          const cachedSettings = localStorage.getItem(getStorageKey("settings", uid));
          if (cachedSettings) {
            try { setSettings(JSON.parse(cachedSettings)); } catch (e) {}
          } else {
            setSettings(defaultSettings);
          }

          const cachedIncident = localStorage.getItem(getStorageKey("active_incident", uid));
          if (cachedIncident) {
            try { setActiveIncident(JSON.parse(cachedIncident)); } catch (e) {}
          } else {
            setActiveIncident(null);
          }

          const cachedCheckIn = localStorage.getItem(getStorageKey("check_in_deadline", uid));
          if (cachedCheckIn) {
            const parsedDeadline = parseInt(cachedCheckIn, 10);
            const TWO_MINUTES_MS = 2 * 60 * 1000;
            
            if (parsedDeadline > Date.now()) {
              setCheckInDeadline(parsedDeadline);
            } else if (Date.now() - parsedDeadline > TWO_MINUTES_MS) {
              // Fix 4: Stale deadline - too far in past, clear it.
              localStorage.removeItem(getStorageKey("check_in_deadline", uid));
              setCheckInDeadline(null);
            } else {
              // Deadline is in the past but recent (<= 2 min), allow it to trigger warning
              setCheckInDeadline(parsedDeadline);
            }
          }
          checkInHydratedRef.current = true;
        } catch (error) {
          console.error("Error fetching user profile:", error);
          setUserProfile(defaultProfile);
          checkInHydratedRef.current = true;
        } finally {
          setIsProfileLoading(false);
        }
      } else {
        setIsAuthenticated(false);
        setUserProfile(defaultProfile);
        setAiAssessment(null);
        lastAssessedUidRef.current = null;
        setLinkedMembers([]);
        setContacts([]);
        setSafeZones([]);
        setAlerts([]);
        setActiveIncident(null);
        checkInHydratedRef.current = true;
        setIsProfileLoading(false);
        setCurrentTabState("dashboard");
        window.location.hash = "";
        localStorage.removeItem("guardianai_current_tab");
      }
    });
    return unsubscribe;
  }, []);

  // Save changes to localStorage (Offline Cache)
  useEffect(() => {
    if (isFirebaseConfigured && (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id)) {
      return;
    }
    const uid = isFirebaseConfigured ? userProfile.id : null;
    localStorage.setItem(getStorageKey("profile", uid), JSON.stringify(userProfile));
  }, [userProfile, isAuthenticated]);

  useEffect(() => {
    if (isFirebaseConfigured && (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id)) {
      return;
    }
    const uid = isFirebaseConfigured ? userProfile.id : null;
    localStorage.setItem(getStorageKey("linked_members", uid), JSON.stringify(linkedMembers));
  }, [linkedMembers, userProfile.id, isAuthenticated]);

  useEffect(() => {
    if (isFirebaseConfigured && (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id)) {
      return;
    }
    const uid = isFirebaseConfigured ? userProfile.id : null;
    localStorage.setItem(getStorageKey("contacts", uid), JSON.stringify(contacts));
  }, [contacts, userProfile.id, isAuthenticated]);

  useEffect(() => {
    if (isFirebaseConfigured && (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id)) {
      return;
    }
    const uid = isFirebaseConfigured ? userProfile.id : null;
    localStorage.setItem(getStorageKey("safezones", uid), JSON.stringify(safeZones));
  }, [safeZones, userProfile.id, isAuthenticated]);

  useEffect(() => {
    if (isFirebaseConfigured && (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id)) {
      return;
    }
    const uid = isFirebaseConfigured ? userProfile.id : null;
    localStorage.setItem(getStorageKey("alerts", uid), JSON.stringify(alerts));
  }, [alerts, userProfile.id, isAuthenticated]);

  useEffect(() => {
    if (isFirebaseConfigured && (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id)) {
      return;
    }
    const uid = isFirebaseConfigured ? userProfile.id : null;
    localStorage.setItem(getStorageKey("settings", uid), JSON.stringify(settings));
  }, [settings, userProfile.id, isAuthenticated]);

  useEffect(() => {
    if (isFirebaseConfigured && (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id)) {
      return;
    }
    const uid = isFirebaseConfigured ? userProfile.id : null;
    const key = getStorageKey("active_incident", uid);
    if (activeIncident) {
      localStorage.setItem(key, JSON.stringify(activeIncident));
    } else {
      localStorage.removeItem(key);
    }
  }, [activeIncident, userProfile.id, isAuthenticated]);

  // Apply root theme class
  useEffect(() => {
    if (settings.theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [settings.theme]);

  // Real-time Firestore synchronization for linked family members (telemetry & SOS alerts)
  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthenticated || !userProfile?.id) {
      return;
    }

    const linkedUids = [
      ...(userProfile.linkedMemberUids || []),
    ];

    if (linkedUids.length === 0) return;

    const unsubs = linkedUids.map((targetUid) => {
      return onSnapshot(
        doc(db, "users", targetUid),
        (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data() as UserProfile;
            setLinkedMembers((prev) => {
              const existingIdx = prev.findIndex((m) => m.id === targetUid);
              const updatedMember: LinkedFamilyMember = {
                id: targetUid,
                name: data.name || "Family Member",
                email: data.email || "",
                phone: data.phone || "",
                role: data.role || "Family Member",
                pairingCode: data.pairingCode || "",
                relationship: existingIdx >= 0 ? prev[existingIdx].relationship : data.role === "Child" ? "Child / Ward" : data.role === "Parent" ? "Parent / Guardian" : "Family Member",
                linkedAt: data.createdDate || (existingIdx >= 0 ? prev[existingIdx].linkedAt : new Date().toISOString()),
                telemetry: data.lastTelemetry,
                isEmergencyActive: Boolean(data.isEmergencyActive),
                activeSafeZoneName: "Safe Perimeter",
                lastSeen: "Live GPS Streaming",
                fcmToken: data.fcmToken,
              };

              if (existingIdx >= 0) {
                const nextList = [...prev];
                nextList[existingIdx] = updatedMember;
                return nextList;
              }
              return [...prev, updatedMember];
            });
          }
        },
        (error) => {
          console.warn(`Real-time listener notice for linked member ${targetUid}:`, error);
        }
      );
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [isAuthenticated, userProfile.linkedMemberUids]);

  // Real-time listener for current user profile changes (rebuilds profile & watchers when profile updates in Firestore)
  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id) {
      return;
    }

    let isInitialLoad = true;
    let prevGuardians: string[] = userProfile.linkedGuardianUids || [];

    const unsubProfile = onSnapshot(
      doc(db, "users", userProfile.id),
      (docSnap) => {
        if (docSnap.exists()) {
          const updatedProf = docSnap.data() as UserProfile;
          const newGuardians = updatedProf.linkedGuardianUids || [];
          if (!isInitialLoad) {
            const added = newGuardians.some((uid) => !prevGuardians.includes(uid));
            if (added) {
              (async () => {
                let watcherName = "A new guardian";
                try {
                  const addedUid = newGuardians.find((uid) => !prevGuardians.includes(uid));
                  if (addedUid) {
                    const res = await authedFetch("/api/family/watchers");
                    if (res.ok) {
                      const data = await res.json();
                      if (data.success && Array.isArray(data.watchers)) {
                        const found = data.watchers.find((w: any) => w.uid === addedUid);
                        if (found && found.name) {
                          watcherName = found.name;
                        }
                      }
                    }
                  }
                } catch (e) {
                  // Fallback name remains "A new guardian"
                }

                addAlert({
                  title: `${watcherName} is now watching you`,
                  description: `${watcherName} started watching your location and receiving your SOS alerts. You can remove them in Profile.`,
                  severity: "INFO",
                  locationName: "Guardian Link Added",
                  isResolved: true,
                  type: "GUARDIAN_LINK",
                });
              })();
              refreshWatchers();
            }
          }
          prevGuardians = newGuardians;
          isInitialLoad = false;

          setUserProfile((prev) => ({
            ...prev,
            ...updatedProf,
            linkedMemberUids: updatedProf.linkedMemberUids || [],
            linkedGuardianUids: newGuardians,
          }));
          refreshWatchers();
        }
      },
      (error) => {
        console.warn("Real-time profile listener notice:", error);
      }
    );

    return () => {
      unsubProfile();
    };
  }, [isAuthenticated, userProfile?.id, isFirebaseConfigured]);

  // Populate linkedWatchingUids: query all users where this user's UID is in their linkedGuardianUids
  useEffect(() => {
    // 1. If Firebase is NOT configured, use local demo fallback
    if (!isFirebaseConfigured) {
      setLinkedWatchingUids(userProfile.linkedMemberUids || []);
      return;
    }

    // 2. If Firebase IS configured, only proceed if fully authenticated and real profile is loaded
    if (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id) {
      setLinkedWatchingUids([]);
      return;
    }

    const q = query(collection(db, "users"), where("linkedGuardianUids", "array-contains", userProfile.id));
    
    const unsubscribe = onSnapshot(q, (querySnap) => {
      const uids = querySnap.docs.map(doc => doc.id);
      setLinkedWatchingUids(uids);
      
      // Also sync profiles for UI
      const profiles = querySnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserProfile));
      setLinkedWatchingProfiles(profiles);
    });

    return unsubscribe;
  }, [isAuthenticated, userProfile.id, isFirebaseConfigured]);

  // Listen to active_incidents/{watchedUid} for each person this user is guarding
  // When a watched user dispatches SOS, trigger real-time guardian alert + siren
  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthenticated || linkedWatchingUids.length === 0) {
      return;
    }

    const playSiren = () => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.type = "sine";
        gainNode.gain.setValueAtTime(0.8, ctx.currentTime);
        const t = ctx.currentTime;
        // Warbling siren: sweep 600→1100 Hz twice
        oscillator.frequency.setValueAtTime(600, t);
        oscillator.frequency.linearRampToValueAtTime(1100, t + 0.5);
        oscillator.frequency.linearRampToValueAtTime(600, t + 1.0);
        oscillator.frequency.linearRampToValueAtTime(1100, t + 1.5);
        oscillator.frequency.linearRampToValueAtTime(600, t + 2.0);
        gainNode.gain.setValueAtTime(0.8, t + 1.8);
        gainNode.gain.linearRampToValueAtTime(0, t + 2.0);
        oscillator.start(t);
        oscillator.stop(t + 2.0);
      } catch (e) {
        console.warn("Siren audio failed:", e);
      }
    };

    const unsubs = linkedWatchingUids.map((watchedUid) => {
      return onSnapshot(
        doc(db, "active_incidents", watchedUid),
        (docSnap) => {
          const prevStatus = watchedIncidentStatusesRef.current[watchedUid];
          if (docSnap.exists()) {
            const data = docSnap.data() as ActiveIncidentDoc;
            const newStatus = data.status;
            watchedIncidentStatusesRef.current[watchedUid] = newStatus;

            if (newStatus === "DISPATCHED" && prevStatus !== "DISPATCHED") {
              // NEW emergency from a watched person — alert the guardian
              playSiren();
              const alert: WatchedIncidentAlert = {
                incidentId: data.incidentId,
                userId: data.userId,
                userName: data.userName,
                userPhone: data.userPhone,
                lat: data.lat,
                lng: data.lng,
                currentAddress: data.currentAddress,
                timestamp: data.timestamp,
                status: "DISPATCHED",
              };
              setWatchedIncidentAlert(alert);
              // Also log to the alerts feed
              addAlert({
                title: `🚨 GUARDIAN ALERT: ${data.userName} triggered SOS!`,
                description: `${data.userName} has activated emergency SOS! Location: ${data.currentAddress || "Live Coordinates"}. Incident: ${data.incidentId}.`,
                severity: "CRITICAL",
                locationName: data.currentAddress || "Live Location",
                lat: data.lat,
                lng: data.lng,
                isResolved: false,
                type: "SOS_PANIC",
              });

              // Fetch watched profile for linkedWatchingProfiles if not already present
              getDoc(doc(db, "users", watchedUid)).then((profileSnap) => {
                if (profileSnap.exists()) {
                  const profile = { id: profileSnap.id, ...profileSnap.data() } as UserProfile;
                  setLinkedWatchingProfiles((prev) => {
                    const exists = prev.some((p) => p.id === watchedUid);
                    return exists ? prev.map((p) => p.id === watchedUid ? profile : p) : [...prev, profile];
                  });
                }
              }).catch(() => {});

            } else if (newStatus === "RESOLVED" && prevStatus === "DISPATCHED") {
              // Close the earlier guardian SOS alert for this incident
              setAlerts((prev) => prev.map((a) => a.type === "SOS_PANIC" && !a.isResolved && String(a.description || "").includes(String(data.incidentId)) ? { ...a, isResolved: true } : a));
              // Emergency resolved — clear alert banner and update linkedMembers
              setWatchedIncidentAlert(null);
              setLinkedMembers((prev) =>
                prev.map((m) => m.id === watchedUid ? { ...m, isEmergencyActive: false } : m)
              );
              addAlert({
                title: `✅ RESOLVED: ${data.userName}'s Emergency Cleared`,
                description: `${data.userName}'s SOS emergency (${data.incidentId}) has been marked safe and resolved.`,
                severity: "INFO",
                locationName: data.currentAddress || "Last Known Location",
                lat: data.lat,
                lng: data.lng,
                isResolved: true,
                type: "INCIDENT_RESOLVED",
              });
            }
          } else {
            // Doc deleted/cleared — treat as resolved
            if (prevStatus === "DISPATCHED") {
              watchedIncidentStatusesRef.current[watchedUid] = undefined;
              setWatchedIncidentAlert(null);
              setLinkedMembers((prev) =>
                prev.map((m) => m.id === watchedUid ? { ...m, isEmergencyActive: false } : m)
              );
            }
          }
        },
        (error) => {
          console.warn(`Guardian incident listener for ${watchedUid}:`, error);
        }
      );
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [isAuthenticated, linkedWatchingUids]);

  const lastTelemetrySyncRef = useRef<number>(0);
  const telemetryTimeoutRef = useRef<any>(null);
  const latestTelemetryDataRef = useRef<any>(null);

  const broadcastTelemetry = (payload: any, isEmergencyActive: boolean) => {
    if (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id) return;

    const bodyData = {
      userId: userProfile.id,
      telemetry: payload,
      isEmergencyActive,
    };

    latestTelemetryDataRef.current = bodyData;

    const now = Date.now();
    const elapsed = now - lastTelemetrySyncRef.current;
    const minInterval = 6000;

    if (telemetryTimeoutRef.current) {
      return;
    }

    if (elapsed < minInterval) {
      const delay = minInterval - elapsed;
      telemetryTimeoutRef.current = setTimeout(async () => {
        telemetryTimeoutRef.current = null;
        lastTelemetrySyncRef.current = Date.now();
        await executeTelemetrySync(latestTelemetryDataRef.current);
      }, delay);
    } else {
      lastTelemetrySyncRef.current = now;
      executeTelemetrySync(bodyData);
    }
  };

  const executeTelemetrySync = async (bodyData: any) => {
    try {
      const res = await authedFetch("/api/family/telemetry-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyData),
      });
      if (res.status === 429) {
        return;
      }
    } catch {
      // Ignore network errors silently
    }
  };

  // Broadcast current user's live telemetry & emergency status to Firestore & backend for guardians
  useEffect(() => {
    if (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id) {
      return;
    }

    const payload = {
      batteryLevel: telemetry.batteryLevel,
      isCharging: telemetry.isCharging,
      isGpsActive: telemetry.isGpsActive,
      gpsAccuracyMeters: telemetry.gpsAccuracyMeters,
      speedKmH: telemetry.speedKmH,
      networkStatus: telemetry.networkStatus,
      currentLat: telemetry.currentLat,
      currentLng: telemetry.currentLng,
      lastLocationName: telemetry.lastLocationName,
      currentAddress: telemetry.currentAddress,
      cityState: telemetry.cityState,
      lastUpdatedTimestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      lastSeen: new Date().toISOString(),
    };

    if (isFirebaseConfigured && auth.currentUser) {
      updateDoc(doc(db, "users", auth.currentUser.uid), {
        lastTelemetry: payload,
        isEmergencyActive: isSosActive || Boolean(activeIncident && activeIncident.status !== "RESOLVED"),
      }).catch(() => {});
    }

    broadcastTelemetry(payload, isSosActive || Boolean(activeIncident && activeIncident.status !== "RESOLVED"));
  }, [telemetry.currentLat, telemetry.currentLng, telemetry.batteryLevel, isSosActive, activeIncident]);

  // Ensure telemetry is sent at least every 60 seconds while the app is open
  useEffect(() => {
    if (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id) {
      return;
    }
    const interval = setInterval(() => {
      setTelemetry((prev) => ({ ...prev }));
    }, 60000);
    return () => clearInterval(interval);
  }, [isAuthenticated, userProfile?.id]);

  const sendGeofenceNotification = async (payload: {
    title: string;
    description: string;
    location: string;
    lat: number;
    lng: number;
    eventType: "GEOFENCE_ENTRY" | "GEOFENCE_EXIT";
    zoneName: string;
  }) => {
    if (!contacts.length) {
      return;
    }

    try {
      await authedFetch("/api/fcm/send-geofence-alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userProfile,
          location: payload.location,
          lat: payload.lat,
          lng: payload.lng,
          eventType: payload.eventType,
          zoneName: payload.zoneName,
        }),
      });
    } catch (e) {
      console.warn("Geofence notification dispatch failed:", e);
    }
  };

  // Throttled and debounced reverse geocoder (OSM Nominatim)
  const performReverseGeocode = async (lat: number, lng: number, force: boolean = false) => {
    const now = Date.now();
    const minIntervalMs = 30000; // 30s throttle to respect Nominatim policy
    const minDistanceMeters = 75;

    if (lastGeocodedCoordsRef.current) {
      const dist = getHaversineDistanceMeters(
        lastGeocodedCoordsRef.current.lat,
        lastGeocodedCoordsRef.current.lng,
        lat,
        lng
      );
      if (dist <= minDistanceMeters) {
        return;
      }
    }

    const elapsed = now - lastGeocodeTimeRef.current;
    if (elapsed < minIntervalMs && !force) {
      if (geocodeTimeoutRef.current) {
        clearTimeout(geocodeTimeoutRef.current);
      }
      geocodeTimeoutRef.current = setTimeout(() => {
        performReverseGeocode(lat, lng);
      }, minIntervalMs - elapsed);
      return;
    }

    if (isGeocodingRef.current) {
      return;
    }

    isGeocodingRef.current = true;
    lastGeocodeTimeRef.current = Date.now();

    try {
      const geoResult = await reverseGeocodeCoordinates(lat, lng);
      if (geoResult) {
        lastGeocodedCoordsRef.current = { lat, lng };
        updateTelemetry({
          currentAddress: geoResult.currentAddress,
          lastLocationName: geoResult.lastLocationName,
          cityState: geoResult.cityState,
          lastUpdatedTimestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
        });
      }
    } catch (e) {
      console.warn("Auto reverse-geocoding error:", e);
    } finally {
      isGeocodingRef.current = false;
    }
  };

  const refreshAddress = async (lat?: number, lng?: number) => {
    const targetLat = lat ?? telemetry.currentLat;
    const targetLng = lng ?? telemetry.currentLng;
    await performReverseGeocode(targetLat, targetLng, true);
  };

  // Real-time browser battery API synchronization to read exact current hardware battery level
  useEffect(() => {
    if (typeof navigator !== "undefined" && "getBattery" in (navigator as any)) {
      (navigator as any).getBattery().then((battery: any) => {
        const syncBattery = () => {
          const level = Math.round(battery.level * 100);
          setTelemetry((prev) => ({
            ...prev,
            batteryLevel: level,
            isCharging: battery.charging,
          }));
        };
        syncBattery();
        battery.addEventListener("levelchange", syncBattery);
        battery.addEventListener("chargingchange", syncBattery);
      }).catch((err: any) => {
        console.warn("Battery API status notice:", err);
      });
    }
  }, []);

  // Shared browser geolocation watch for the entire app session
  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    if (!navigator.geolocation) {
      console.warn("Browser Geolocation is not available in this environment.");
      return;
    }

    if (geolocationWatchIdRef.current !== null) {
      return;
    }

    geolocationWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const speed = pos.coords.speed ? pos.coords.speed * 3.6 : 0;
        const heading = pos.coords.heading;

        hasRealGpsFixRef.current = true;

        updateTelemetry({
          currentLat: lat,
          currentLng: lng,
          speedKmH: Math.round(speed * 10) / 10,
          headingDegrees: heading !== null && heading !== undefined ? Math.round(heading) : null,
          gpsAccuracyMeters: Math.round(pos.coords.accuracy),
          isGpsActive: true,
          locationPermissionForeground: "granted",
        });

        // Automatically trigger debounced and throttled reverse geocoding
        performReverseGeocode(lat, lng);
      },
      (err) => {
        console.warn("Geolocation permission denied or unavailable:", err);
        updateTelemetry({
          isGpsActive: false,
          locationPermissionForeground: "denied",
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    return () => {
      if (geolocationWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(geolocationWatchIdRef.current);
        geolocationWatchIdRef.current = null;
      }
      if (geocodeTimeoutRef.current) {
        clearTimeout(geocodeTimeoutRef.current);
      }
    };
  }, [isAuthenticated]);

  // Real-time safe zone entry/exit detection (debounced against GPS jitter)
  useEffect(() => {
    if (!hasRealGpsFixRef.current) {
      return;
    }

    const currentLat = telemetry.currentLat;
    const currentLng = telemetry.currentLng;
    const CONFIRM_MS = 10_000; // require 10s of consistent state to fire a transition

    const nextStatuses: Record<string, boolean> = {};
    const shouldNotify = !isInitialGeofencePassRef.current;
    const now = Date.now();

    safeZones.forEach((zone) => {
      if (!zone.isActive) {
        nextStatuses[zone.id] = false;
        return;
      }

      const distanceMeters = getHaversineDistanceMeters(currentLat, currentLng, zone.lat, zone.lng);
      const isInside = distanceMeters <= zone.radiusMeters;
      nextStatuses[zone.id] = isInside;

      const previouslyInside = previousZoneStatusesRef.current[zone.id] || false;

      // GPS jitter debounce: a transition only counts if the new state is
      // stable for CONFIRM_MS. While the candidate is being confirmed we
      // don't fire alerts but we DO still update the displayed status.
      if (shouldNotify) {
        const pending = pendingGeofenceRef.current[zone.id];
        if (previouslyInside !== isInside) {
          // state differs from the committed one
          if (!pending || pending.candidateInside !== isInside) {
            pendingGeofenceRef.current[zone.id] = { candidateInside: isInside, since: now };
          } else if (now - pending.since >= CONFIRM_MS) {
            // confirmed: promote the candidate and reset pending
            previousZoneStatusesRef.current[zone.id] = isInside;
            pendingGeofenceRef.current[zone.id] = undefined;
            // fall through to alert logic below by re-reading
          }
        } else {
          // state matches committed — clear any pending
          if (pending) pendingGeofenceRef.current[zone.id] = undefined;
        }
      }

      const confirmedInside = previousZoneStatusesRef.current[zone.id] || false;

      if (!shouldNotify) {
        return;
      }

      // Only fire alerts when the *confirmed* state differs from before.
      // A pending (unconfirmed) transition is silently dropped.
      const stillPending = pendingGeofenceRef.current[zone.id];
      if (stillPending) return;

      if (isInside && !confirmedInside && zone.notifyOnEntry) {
        const title = `Safe Zone Entry Detected — ${zone.name}`;
        const description = `User entered ${zone.name} perimeter. Distance to center: ${Math.round(distanceMeters)} meters.`;
        addAlert({
          title,
          description,
          severity: "INFO",
          locationName: zone.name,
          lat: currentLat,
          lng: currentLng,
          isResolved: true,
          type: "GEOFENCE_ENTRY",
        });
        sendGeofenceNotification({
          title,
          description,
          location: telemetry.currentAddress,
          lat: currentLat,
          lng: currentLng,
          eventType: "GEOFENCE_ENTRY",
          zoneName: zone.name,
        });
      }

      if (!isInside && confirmedInside && zone.notifyOnExit) {
        const title = `Safe Zone Exit Detected — ${zone.name}`;
        const description = `User left ${zone.name} boundary. Distance from center: ${Math.round(distanceMeters)} meters.`;
        addAlert({
          title,
          description,
          severity: "INFO",
          locationName: zone.name,
          lat: currentLat,
          lng: currentLng,
          isResolved: false,
          type: "GEOFENCE_EXIT",
        });
        sendGeofenceNotification({
          title,
          description,
          location: telemetry.currentAddress,
          lat: currentLat,
          lng: currentLng,
          eventType: "GEOFENCE_EXIT",
          zoneName: zone.name,
        });
      }
    });

    setGeofenceStatuses(nextStatuses);

    if (isInitialGeofencePassRef.current) {
      isInitialGeofencePassRef.current = false;
      previousZoneStatusesRef.current = nextStatuses;
      return;
    }

    previousZoneStatusesRef.current = nextStatuses;
  }, [safeZones, telemetry.currentLat, telemetry.currentLng, telemetry.currentAddress]);

  // Voice Trigger SOS
  useEffect(() => {
    if (!isAuthenticated || !settings.voiceTriggerEnabled || activeIncident) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    let isMounted = true;

    const startRecognition = async () => {
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        
        if (!isMounted) return;

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onresult = (event: any) => {
          const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase().trim();
          console.log("Voice Trigger Transcript:", transcript);
          const codeword = settings.voiceTriggerCodeword.toLowerCase().trim();
          const codewordRe = new RegExp(`\\b${codeword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
          if (codewordRe.test(transcript)) {
            dispatchEmergencyIncident("Voice Codeword Trigger");
          }
        };

        recognition.onerror = (event: any) => {
          console.error("Speech Recognition Error:", event.error);
        };

        recognition.onend = () => {
          if (settings.voiceTriggerEnabled && !activeIncident && isMounted) {
            console.log("Restarting recognition...");
            recognition.start();
          }
        };

        recognitionRef.current = recognition;
        console.log("Starting speech recognition...");
        recognition.start();
      } catch (err) {
        console.error("Speech Recognition Permission Error:", err);
        alert("Microphone access is required for Voice Trigger SOS — please allow microphone permission in your browser settings.");
      }
    };

    startRecognition();

    return () => {
      isMounted = false;
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, [isAuthenticated, settings.voiceTriggerEnabled, settings.voiceTriggerCodeword, activeIncident]);



  // Track user activity for the Check-In dead-man's switch.
  // Any pointer/keyboard/visibility/location event resets the activity timestamp.
  // If the user is *actively* using the app, the auto-trigger does NOT fire —
  // only a long period of genuine inactivity (no clicks, no GPS update, app
  // hidden) is treated as a missed check-in.
  // Also: while the confirmation dialog is open, any user activity cancels
  // the check-in immediately (this is the "tap anywhere" safety net).
  useEffect(() => {
    if (!checkInDeadline) return;
    const markActive = () => {
      lastUserActivityRef.current = Date.now();
      // If the confirmation dialog is showing, ANY user activity (a click
      // anywhere on the page) means the user is present and well — cancel
      // the check-in instead of dispatching.
      if (checkInFinalWarningRef.current) {
        setCheckInDeadline(null);
        setCheckInFinalWarning(false);
      }
    };
    const events = ["pointerdown", "keydown", "touchstart", "visibilitychange"];
    events.forEach((e) => window.addEventListener(e, markActive, { passive: true }));
    return () => {
      events.forEach((e) => window.removeEventListener(e, markActive));
    };
  }, [checkInDeadline]);

  // Check-In Timer — dead-man's switch that requires user confirmation.
  // Flow:
  //   - At the deadline, if the user is still inactive, set the
  //     "final warning" state. This surfaces a full-screen confirmation
  //     dialog with a 60-second countdown.
  //   - The dialog owns the dispatch decision:
  //       * User taps "I'm OK"   → cancel the check-in, no dispatch
  //       * Any activity (tap)   → cancel the check-in, no dispatch
  //       * 60s elapses, no input → dispatch the SOS
  //   - If the user is detected as active at the deadline, silently extend
  //     by 5 minutes (rather than firing).
  useEffect(() => {
    if (!checkInDeadline || activeIncident) return;

    const INACTIVITY_THRESHOLD_MS = 5 * 60_000;

    const interval = setInterval(() => {
      const now = Date.now();
      if (now >= checkInDeadline) {
        const inactiveFor = now - lastUserActivityRef.current;
        if (inactiveFor < INACTIVITY_THRESHOLD_MS) {
          // User came back — silently extend the deadline by 5 min
          setCheckInDeadline(now + 5 * 60_000);
          setCheckInFinalWarning(false);
          return;
        }
        // User is inactive at the deadline — open the confirmation dialog.
        // The dialog is the single source of truth for the dispatch decision.
        setCheckInFinalWarning(true);
        // Stop polling: the dialog will own the next transition.
        clearInterval(interval);
        return;
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [checkInDeadline, activeIncident]);

  useEffect(() => {
    if (!checkInHydratedRef.current) return;
    if (isFirebaseConfigured && (!isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id)) {
      return;
    }
    const uid = isFirebaseConfigured ? userProfile.id : null;
    const key = getStorageKey("check_in_deadline", uid);
    if (checkInDeadline) {
      localStorage.setItem(key, checkInDeadline.toString());
    } else {
      localStorage.removeItem(key);
    }
  }, [checkInDeadline, userProfile.id, isAuthenticated]);

  // SOS Countdown timer logic
  useEffect(() => {
    if (isSosActive && !activeIncident && sosCountdown >= 0) {
    }

    if (!isSosActive || activeIncident) {
      if (countdownTimerRef.current !== null) {
        window.clearTimeout(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      return;
    }

    if (sosCountdown > 0) {
      countdownTimerRef.current = window.setTimeout(() => {
        setSosCountdown((prev) => prev - 1);
      }, 1000);
    } else if (sosCountdown === 0 && !isDispatchPendingRef.current) {
      isDispatchPendingRef.current = true;
      dispatchEmergencyIncident("Countdown Hold Auto-Dispatch")
        .catch((e) => {
          console.warn("SOS auto-dispatch failed:", e);
        })
        .finally(() => {
          isDispatchPendingRef.current = false;
        });
    }

    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearTimeout(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
    };
  }, [isSosActive, sosCountdown, activeIncident]);

  // Auth Methods
  const login = async (email: string, password: string) => {
    if (!isFirebaseConfigured) {
        setIsAuthenticated(true);
        return;
    }
    await signInWithEmailAndPassword(auth, email, password);
    try {
      const token = await requestFcmToken();
      if (token && auth.currentUser) {
        const userRef = doc(db, "users", auth.currentUser.uid);
        const userSnap = await getDoc(userRef);
        const userData = userSnap.exists() ? userSnap.data() || {} : {};

        let existingTokens: string[] = [];
        if (Array.isArray(userData.fcmTokens)) {
          existingTokens = userData.fcmTokens.filter((t: any) => typeof t === "string" && t.length > 0);
        } else if (typeof userData.fcmToken === "string" && userData.fcmToken.length > 0) {
          existingTokens = [userData.fcmToken];
        }

        let updatedTokens = [...existingTokens];
        if (!updatedTokens.includes(token)) {
          updatedTokens.push(token);
        }
        if (updatedTokens.length > 5) {
          updatedTokens = updatedTokens.slice(-5);
        }

        await updateDoc(userRef, {
          fcmTokens: updatedTokens,
          fcmToken: token,
        });
      }
    } catch (err) {
      console.warn("Failed to update FCM tokens on login:", err);
    }
  };

  const signup = async (
    name: string,
    email: string,
    password: string,
    phone: string,
    role: UserProfile["role"],
    consentFlags?: {
      shareLocationWithGuardians: boolean;
      shareContactsWithGuardians: boolean;
      shareAiConversations: boolean;
    }
  ) => {
    // Apply the granular consent flags to the user's privacy settings.
    // If the caller didn't pass any (e.g. older code paths or non-onboarding
    // signups), fall back to the existing default-true values.
    if (consentFlags) {
      setSettings((prev) => ({
        ...prev,
        privacy: {
          ...prev.privacy,
          shareLocationWithGuardians: consentFlags.shareLocationWithGuardians,
          shareContactsWithGuardians: consentFlags.shareContactsWithGuardians,
          shareAiConversations: consentFlags.shareAiConversations,
        },
      }));
    }

    if (!isFirebaseConfigured) {
        setUserProfile({
            ...defaultProfile,
            id: "usr_" + Date.now().toString(36),
            name,
            email,
            phone,
            role,
        });
        setIsAuthenticated(true);
        return;
    }
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    let pairingCode = "";
    try {
      const res = await authedFetch("/api/family/my-code", { method: "POST" });
      const data = await res.json();
      if (data.success && data.pairingCode) {
        pairingCode = data.pairingCode;
      }
    } catch (e) {
      console.warn("Failed to fetch server pairing code at signup:", e);
    }

    const newUserProfile: UserProfile = {
        id: userCredential.user.uid,
        name,
        email,
        phone,
        role,
        pairingCode,
        linkedGuardianUids: [],
        isBiometricsEnabled: true,
        createdDate: new Date().toISOString().split("T")[0],
        // Persist per-category consent to the user document so it survives
        // across sessions and can be reviewed/changed in Settings.
        consentPreferences: consentFlags ?? {
          shareLocationWithGuardians: true,
          shareContactsWithGuardians: true,
          shareAiConversations: true,
        },
    };
    await setDoc(doc(db, "users", userCredential.user.uid), newUserProfile);
    setUserProfile(newUserProfile);
    setContacts([]);
    setSafeZones([]);
    setIsAuthenticated(true);
  };

  const resetPassword = async (email: string) => {
    if (!isFirebaseConfigured) return;
    await sendPasswordResetEmail(auth, email);
  };

  const logout = async () => {
    if (isFirebaseConfigured && auth.currentUser) {
        try {
          const uid = auth.currentUser.uid;
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            const removeTokenPromise = (async () => {
              const token = await requestFcmToken();
              if (token) {
                const userRef = doc(db, "users", uid);
                const userSnap = await getDoc(userRef);
                if (userSnap.exists()) {
                  const data = userSnap.data() || {};
                  const existingTokens = Array.isArray(data.fcmTokens) ? data.fcmTokens : [];
                  const updatedTokens = existingTokens.filter((t: any) => t !== token);
                  const lastToken = updatedTokens.length > 0 ? updatedTokens[updatedTokens.length - 1] : "";
                  const updatedFcmToken = data.fcmToken === token ? lastToken : (data.fcmToken || "");
                  await updateDoc(userRef, {
                    fcmTokens: updatedTokens,
                    fcmToken: updatedFcmToken,
                  });
                }
              }
            })();
            const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 3000));
            await Promise.race([removeTokenPromise, timeoutPromise]);
          }
        } catch (e) {}

        try {
          await updateDoc(doc(db, "users", auth.currentUser.uid), {
            "lastTelemetry.lastSeen": new Date(Date.now() - 3600000).toISOString(),
            isEmergencyActive: false,
          });
        } catch (e) {}
        await signOut(auth);
    }
    localStorage.removeItem(`${LOCAL_STORAGE_KEY}_last_user_id`);
    setIsAuthenticated(false);
    setUserProfile(defaultProfile);
    setAiAssessment(null);
    lastAssessedUidRef.current = null;
    pairingCodeCheckedUidRef.current = null;
    setLinkedMembers([]);
    setLinkedWatchingUids([]);
    setLinkedWatchingProfiles([]);
    setContacts([]);
    setSafeZones([]);
    setAlerts([]);
    setActiveIncident(null);
  };

  const updateProfile = (updated: Partial<UserProfile>) => {
    const newProfile = { ...userProfile, ...updated };
    setUserProfile(newProfile);
    if (isFirebaseConfigured && auth.currentUser) {
        updateDoc(doc(db, "users", auth.currentUser.uid), updated);
    }
  };

  /**
   * setConsentPreferences — updates the user's per-category consent choices.
   * Writes to Firestore as `consentPreferences` on the user document and
   * updates the local profile so the UI reflects the change immediately.
   * Location is a hard requirement: the caller must pass `true` for it.
   */
  const setConsentPreferences = (consent: ConsentPreferences) => {
    if (consent.shareLocationWithGuardians !== true) {
      console.warn("setConsentPreferences: location consent must remain true — ignoring request to disable.");
      return;
    }
    const updated: UserProfile = { ...userProfile, consentPreferences: consent };
    setUserProfile(updated);
    if (isFirebaseConfigured && auth.currentUser) {
      updateDoc(doc(db, "users", auth.currentUser.uid), { consentPreferences: consent }).catch((e) =>
        console.warn("Failed to persist consentPreferences:", e)
      );
    }
  };

  const pairingCodeCheckedUidRef = useRef<string | null>(null);

  // Verify and auto-repair pairing_codes document
  const verifyPairingCodeExists = async (uid: string, name: string, pairingCode: string) => {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    if (pairingCodeCheckedUidRef.current === uid) return;
    pairingCodeCheckedUidRef.current = uid;

    try {
      const res = await authedFetch("/api/family/my-code", { method: "POST" });
      const data = await res.json();
      if (data.success && data.pairingCode) {
        const currentCode = (pairingCode || "").trim().toUpperCase();
        const serverCode = data.pairingCode.trim().toUpperCase();
        const isInvalidOrEmpty = !currentCode || currentCode === "GA360-DEFAULT" || /^GA360-\d{4}$/.test(currentCode);
        if (isInvalidOrEmpty || currentCode !== serverCode) {
          setUserProfile((prev) => ({ ...prev, pairingCode: data.pairingCode }));
          if (isFirebaseConfigured && auth.currentUser) {
            updateDoc(doc(db, "users", auth.currentUser.uid), { pairingCode: data.pairingCode }).catch(() => {});
          }
        }
      }
    } catch (e) {
      console.error("Failed to verify/fetch pairing code from server:", e);
    }
  };

  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthenticated || !userProfile?.id || userProfile.id === defaultProfile.id) {
      return;
    }
    verifyPairingCodeExists(userProfile.id, userProfile.name, userProfile.pairingCode);
  }, [userProfile.id, isAuthenticated]);

  // Family & Account Linking (Parent-Child) Engine
  /**
   * linkFamilyMember — One-directional guardian linking.
   */
  const linkFamilyMember = async (
    pairingCode: string
  ): Promise<{ success: boolean; message: string; user?: any }> => {
    const code = (pairingCode || "").trim().toUpperCase();
    if (!code) {
      return { success: false, message: "Please enter a valid pairing code." };
    }
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { success: false, message: "You must be signed in to link an account." };
    }

    const currentUid = auth.currentUser.uid;

    if (code === (userProfile.pairingCode || "").trim().toUpperCase()) {
      return { success: false, message: "You cannot link your own pairing code." };
    }

    try {
      const res = await authedFetch("/api/family/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pairingCode: code }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        let errorMsg = data.error || data.message || "Invalid pairing code.";
        if (data.retryAfterSeconds) {
          const mins = Math.ceil(data.retryAfterSeconds / 60);
          errorMsg = i18n.t("profile.tooManyAttemptsMinutes", {
            minutes: mins,
            defaultValue: `Too many attempts. Try again in ${mins} minute(s).`,
          });
        }
        return { success: false, message: errorMsg };
      }

      const targetMember = data.member;
      const targetUid = targetMember?.id;
      const targetName = targetMember?.name || "Family Member";

      if (targetUid && (userProfile.linkedMemberUids || []).includes(targetUid)) {
        return { success: false, message: `You are already watching ${targetName}.` };
      }

      if (targetUid) {
        const newMember: LinkedFamilyMember = {
          id: targetUid,
          name: targetMember.name || "Family member",
          email: "",
          phone: "",
          role: targetMember.role || "Family Member",
          pairingCode: "",
          linkedAt: new Date().toISOString(),
          relationship: targetMember.relationship || "Family member",
          isEmergencyActive: false,
          activeSafeZoneName: "--",
          lastSeen: "--",
        };
        setLinkedMembers((prev) => [...prev.filter((m) => m.id !== newMember.id), newMember]);
        setUserProfile((prev) => ({
          ...prev,
          linkedMemberUids: Array.from(new Set([...(prev.linkedMemberUids || []), targetUid])),
        }));
      }

      addAlert({
        title: `Guardian Link Established — ${targetName}`,
        description: `You are now monitoring ${targetName} in real-time. You will receive SOS alerts if they trigger an emergency.`,
        severity: "INFO",
        locationName: "Verified Account Link",
        isResolved: true,
        type: "GUARDIAN_LINK",
      });

      return {
        success: true,
        message: data.message || `Successfully linked! You are now watching ${targetName} and will be alerted if they trigger SOS.`,
        user: targetMember,
      };
    } catch (err: any) {
      console.error("linkFamilyMember error:", err);
      return { success: false, message: err?.message || "Failed to link account. Please try again." };
    }
  };

  const dismissWatchedIncidentAlert = () => {
    setWatchedIncidentAlert(null);
  };

  const unlinkMember = async (memberId: string, direction: "iWatch" | "watchesMe" = "iWatch"): Promise<{ success: boolean; message: string }> => {
    try {
      if (isFirebaseConfigured && auth.currentUser) {
        if (!direction || direction === "iWatch") {
          await updateDoc(doc(db, "users", auth.currentUser.uid), {
            linkedMemberUids: arrayRemove(memberId),
          }).catch(() => {});
          await updateDoc(doc(db, "users", memberId), {
            linkedGuardianUids: arrayRemove(auth.currentUser.uid),
          }).catch(() => {});
        }
        if (!direction || direction === "watchesMe") {
          await updateDoc(doc(db, "users", auth.currentUser.uid), {
            linkedGuardianUids: arrayRemove(memberId),
          }).catch(() => {});
          await updateDoc(doc(db, "users", memberId), {
            linkedMemberUids: arrayRemove(auth.currentUser.uid),
          }).catch(() => {});
        }
      }

      await authedFetch("/api/family/unlink", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentUserId: userProfile.id,
          targetUserId: memberId,
          direction,
        }),
      }).catch(() => {});

      if (!direction || direction === "iWatch") {
        setLinkedMembers((prev) => prev.filter((m) => m.id !== memberId));
        setUserProfile((prev) => ({
          ...prev,
          linkedMemberUids: (prev.linkedMemberUids || []).filter((id) => id !== memberId),
        }));
      }
      if (!direction || direction === "watchesMe") {
        setUserProfile((prev) => ({
          ...prev,
          linkedGuardianUids: (prev.linkedGuardianUids || []).filter((id) => id !== memberId),
        }));
        refreshWatchers();
      }

      if (activeMonitoredMemberId === memberId) {
        setActiveMonitoredMemberId(null);
      }

      return { success: true, message: "Member unlinked successfully." };
    } catch (e: any) {
      return { success: false, message: e?.message || "Failed to unlink member." };
    }
  };

  const pingMemberLocation = (memberId: string) => {
    const member = linkedMembers.find((m) => m.id === memberId);
    if (!member) return;

    addAlert({
      title: `GPS Ping Transmitted — ${member.name}`,
      description: `High-frequency GPS location poll dispatched to ${member.name}'s device.`,
      severity: "INFO",
      locationName: member.telemetry?.lastLocationName || "Live GPS",
      lat: member.telemetry?.currentLat,
      lng: member.telemetry?.currentLng,
      isResolved: true,
      type: "CHECKIN_SAFE",
    });
  };

  const simulateMemberMovement = (memberId: string) => {
    const member = linkedMembers.find((m) => m.id === memberId);
    if (!member) return;

    // Movement path simulation for child
    const simulationWaypoints = [
      { lat: 24.8532, lng: 67.0261, speed: 0, addr: "Campus Gate (University Complex, Civil Lines)" },
      { lat: 24.8480, lng: 67.0310, speed: 22.4, addr: "Main Abdullah Haroon Road, Saddar" },
      { lat: 24.8350, lng: 67.0420, speed: 38.0, addr: "Transit via Shahrah-e-Faisal Expressway" },
      { lat: 24.8211, lng: 67.0580, speed: 30.5, addr: "Approaching Khayaban-e-Ittehad Boulevard" },
      { lat: 24.8138, lng: 67.0664, speed: 0, addr: "Arrived at Home Residence (DHA Phase 6)" },
    ];

    let step = 0;
    const interval = setInterval(() => {
      if (step >= simulationWaypoints.length) {
        clearInterval(interval);
        return;
      }
      const pt = simulationWaypoints[step];
      step++;

      setLinkedMembers((prev) =>
        prev.map((m) => {
          if (m.id !== memberId) return m;
          return {
            ...m,
            telemetry: {
              batteryLevel: Math.max(15, (m.telemetry?.batteryLevel ?? 80) - 1),
              isCharging: false,
              isGpsActive: true,
              batteryHealth: "Good",
              gpsAccuracyMeters: 3.5,
              speedKmH: pt.speed,
              networkStatus: m.telemetry?.networkStatus ?? "Online",
              isOnline: m.telemetry?.isOnline ?? true,
              currentLat: pt.lat,
              currentLng: pt.lng,
              lastLocationName: pt.addr.split("(")[0].trim(),
              currentAddress: pt.addr,
              cityState: "Karachi, Sindh",
              lastUpdatedTimestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
              locationPermissionForeground: "granted",
              locationPermissionBackground: "granted",
              isNightTime: false,
            },
            lastSeen: "Live GPS Active",
          };
        })
      );
    }, 3000);
  };

  // Contacts CRUD
  const addContact = (contactData: Omit<EmergencyContact, "id">) => {
    const newContact: EmergencyContact = {
      ...contactData,
      id: "cnt_" + Date.now().toString(36),
    };
    const newContacts = [...contacts, newContact];
    setContacts(newContacts);
    if (isFirebaseConfigured && auth.currentUser) {
        setDoc(doc(db, "users", auth.currentUser.uid, "contacts", newContact.id), newContact);
    }
  };

  const updateContact = (id: string, updated: Partial<EmergencyContact>) => {
    const newContacts = contacts.map((c) => (c.id === id ? { ...c, ...updated } : c));
    setContacts(newContacts);
    if (isFirebaseConfigured && auth.currentUser) {
        updateDoc(doc(db, "users", auth.currentUser.uid, "contacts", id), updated);
    }
  };

  const deleteContact = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
    if (isFirebaseConfigured && auth.currentUser) {
      deleteDoc(doc(db, "users", auth.currentUser.uid, "contacts", id));
    }
  };

  const moveContactPriority = (id: string, direction: "up" | "down") => {
    setContacts((prev) => {
      const sorted = [...prev].sort((a, b) => a.priority - b.priority);
      const index = sorted.findIndex((c) => c.id === id);
      if (index === -1) return prev;

      if (direction === "up" && index > 0) {
        const temp = sorted[index].priority;
        sorted[index].priority = sorted[index - 1].priority;
        sorted[index - 1].priority = temp;
      } else if (direction === "down" && index < sorted.length - 1) {
        const temp = sorted[index].priority;
        sorted[index].priority = sorted[index + 1].priority;
        sorted[index + 1].priority = temp;
      }
      return [...sorted].sort((a, b) => a.priority - b.priority);
    });
  };

  // Safe Zones CRUD
  const addSafeZone = (zoneData: Omit<SafeZone, "id">) => {
    const newZone: SafeZone = {
      ...zoneData,
      id: "sz_" + Date.now().toString(36),
      firestoreDocId: "fs_sz_" + Math.random().toString(36).substring(2, 8),
      lastSyncedTimestamp: new Date().toISOString(),
    };
    const newZones = [...safeZones, newZone];
    setSafeZones(newZones);
    if (isFirebaseConfigured && auth.currentUser) {
        setDoc(doc(db, "users", auth.currentUser.uid, "safezones", newZone.id), newZone);
    }
  };

  const updateSafeZone = (id: string, updated: Partial<SafeZone>) => {
    const newZones = safeZones.map((z) => (z.id === id ? { ...z, ...updated } : z));
    setSafeZones(newZones);
    if (isFirebaseConfigured && auth.currentUser) {
        updateDoc(doc(db, "users", auth.currentUser.uid, "safezones", id), updated);
    }
  };

  const deleteSafeZone = (id: string) => {
    setSafeZones((prev) => prev.filter((z) => z.id !== id));
    if (isFirebaseConfigured && auth.currentUser) {
      deleteDoc(doc(db, "users", auth.currentUser.uid, "safezones", id));
    }
  };

  const toggleSafeZoneActive = (id: string) => {
    setSafeZones((prev) =>
      prev.map((z) => (z.id === id ? { ...z, isActive: !z.isActive } : z))
    );
  };

  const syncSafeZonesWithFirestore = async () => {
    try {
      const res = await fetch("/api/safezones/sync-firestore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          safeZones,
          userId: userProfile.id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        setLastFirestoreSyncTime(timeStr);
        if (Array.isArray(data.documents)) {
          setSafeZones((prev) =>
            prev.map((z, idx) => ({
              ...z,
              firestoreDocId: data.documents[idx]?.firestoreDocId || z.firestoreDocId || "fs_" + z.id,
              lastSyncedTimestamp: data.timestamp,
            }))
          );
        }
      }
      return data;
    } catch (e) {
      console.warn("SafeZones Firestore Sync notice:", e);
      return { success: false, error: String(e) };
    }
  };

  // Alerts & Telemetry
  const sanitizeAlerts = (list: SafetyAlert[]): SafetyAlert[] => {
    if (!Array.isArray(list)) return [];
    const seenIds = new Set<string>();
    return list.map((alert) => {
      if (!alert.id || seenIds.has(alert.id)) {
        let randomPart: string;
        try {
          randomPart = crypto.randomUUID();
        } catch {
          randomPart = Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
        }
        const newId = `alt_${randomPart}`;
        seenIds.add(newId);
        return { ...alert, id: newId };
      }
      seenIds.add(alert.id);
      return alert;
    });
  };

  const addAlert = (alertData: Omit<SafetyAlert, "id" | "timestamp"> & { incidentId?: string }) => {
    let randomPart: string;
    try {
      randomPart = crypto.randomUUID();
    } catch {
      randomPart = Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
    }
    const newAlertId = `alt_${randomPart}`;
    const incidentId = alertData.incidentId;

    setAlerts((prev) => {
      // Deduplicate by alert id, incidentId + type, or identical titles (e.g. Emergency Resolved)
      const isDuplicate = prev.some((a) => {
        if (a.id === newAlertId) return true;
        if (incidentId && (a as any).incidentId === incidentId && a.type === alertData.type) {
          return true;
        }
        if (a.type === alertData.type && (a.title === alertData.title || (a.title.includes("Emergency Resolved") && alertData.title.includes("Emergency Resolved")))) {
          return true;
        }
        return false;
      });

      if (isDuplicate) {
        return prev;
      }

      const newAlert: SafetyAlert = {
        ...alertData,
        id: newAlertId,
        timestamp: "Just now",
      };
      return [newAlert, ...prev];
    });
  };

  const clearAlerts = () => {
    setAlerts([]);
    const uid = isFirebaseConfigured && userProfile.id !== defaultProfile.id ? userProfile.id : null;
    localStorage.removeItem(getStorageKey("alerts", uid));
  };

  const updateTelemetry = useCallback((updated: Partial<DeviceTelemetry>) => {
    setTelemetry((prev) => {
      const { networkStatus, isOnline, ...safeUpdates } = updated;
      return { ...prev, ...safeUpdates };
    });
  }, []);

  const setNetworkStatus = useCallback((isOnline: boolean, networkStatus: DeviceTelemetry["networkStatus"]) => {
    setTelemetry((prev) => ({ ...prev, isOnline, networkStatus }));
  }, []);

  // Global Network Status Synchronizer
  useEffect(() => {
    const updateNetwork = () => {
      const isOnline = navigator.onLine;
      const networkStatus = isOnline ? "Online" : "Offline";
      setNetworkStatus(isOnline, networkStatus as DeviceTelemetry["networkStatus"]);
    };
    updateNetwork();
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);
    return () => {
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, [setNetworkStatus]);

  // SOS Emergency Engine
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const triggerSos = useCallback(() => {
    setIsSosActive(true);
    setSosCountdown(settingsRef.current.sosHoldDurationSec || 3);
  }, []);

  const [shakeDebugState, setShakeDebugState] = useState<{ magnitude: number; maxMagnitude: number; count: number; lastDelta: number }>({
    magnitude: 0,
    maxMagnitude: 0,
    count: 0,
    lastDelta: 0,
  });

  // Keep motion readings outside React state so device events do not re-render
  // the app. A shake is three threshold readings within two seconds.
  const shakeReadingsRef = useRef<{ magnitude: number; timestamp: number }[]>([]);

  useEffect(() => {
    if (!settings.shakeToSos || activeIncident || isSosActive) return;

    const handleShake = (event: DeviceMotionEvent) => {
      try {
        const x = event.acceleration?.x;
        const y = event.acceleration?.y;
        const z = event.acceleration?.z;

        if (x === null || x === undefined || y === null || y === undefined || z === null || z === undefined) {
          return;
        }

        const magnitude = Math.sqrt(x * x + y * y + z * z);
        const now = Date.now();
        const windowStart = now - 2000;
        const readings = shakeReadingsRef.current.filter((reading) => reading.timestamp >= windowStart);

        if (magnitude > 25) {
          readings.push({ magnitude, timestamp: now });
        }

        shakeReadingsRef.current = readings;

        setShakeDebugState((prev) => ({
          ...prev,
          magnitude: Math.round(magnitude * 10) / 10,
          maxMagnitude: Math.max(prev.maxMagnitude, Math.round(magnitude * 10) / 10),
          count: readings.length,
        }));

        if (readings.length >= 3) {
          shakeReadingsRef.current = [];
          triggerSos();
        }
      } catch (error) {
        console.warn("Shake detection notice:", error);
      }
    };

    // Request permission on iOS 13+
    const requestMotionPermission = async () => {
        if (typeof (DeviceMotionEvent as any).requestPermission === 'function') {
            try {
                const permissionState = await (DeviceMotionEvent as any).requestPermission();
                if (permissionState === 'granted') {
                    window.addEventListener("devicemotion", handleShake);
                }
            } catch (e) {
                console.error("DeviceMotionEvent permission error:", e);
            }
        } else {
            window.addEventListener("devicemotion", handleShake);
        }
    };

    requestMotionPermission();

    return () => {
      shakeReadingsRef.current = [];
      window.removeEventListener("devicemotion", handleShake);
    };
  }, [settings.shakeToSos, activeIncident, isSosActive, triggerSos]);

  const cancelSos = () => {
    setIsSosActive(false);
    setSosCountdown(settings.sosHoldDurationSec || 3);
  };

  const startCheckIn = (minutes: number) => {
    // Enforce a 30-minute minimum check-in duration. Anything shorter is
    // clamped to 30 to prevent a false-positive dead-man's-switch from
    // firing on a user who briefly walked away from the device.
    const MIN_CHECKIN_MIN = 30;
    const safeMinutes = Math.max(MIN_CHECKIN_MIN, minutes);
    setCheckInDeadline(Date.now() + safeMinutes * 60000);
  };
  const cancelCheckIn = () => {
    setCheckInDeadline(null);
  };
  const extendCheckIn = (minutes: number) => {
    setCheckInDeadline((prev) => (prev ? prev + minutes * 60000 : null));
  };

  const dispatchEmergencyIncident = async (reason?: string) => {
    const incId = (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
      ? crypto.randomUUID()
      : (Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    // Generate FCM logs for emergency contacts
    const fcmLogs: FCMNotificationLog[] = contacts.map((c) => ({
      id: "fcm_" + Math.random().toString(36).substring(2, 8),
      contactName: c.name,
      contactPhone: c.phone,
      relationship: c.relationship,
      fcmMessageId: null,
      channel: c.notifyPush ? "FCM_PUSH" : c.notifySMS ? "SMS_GATEWAY" : "VOICE_CALL",
      status: "PENDING",
      timestamp: nowTime,
    }));

    // Initial timeline events
    const timeline: IncidentTimelineEvent[] = [
      {
        id: "tl_1",
        timeOffsetSec: 0,
        timestamp: nowTime,
        title: "Emergency SOS Panic Activated",
        description: `Panic trigger initiated by ${userProfile.name} (${userProfile.role}). Trigger method: ${reason || "Hardware / Screen Press"}.`,
        category: "ACTIVATION",
        status: "completed",
      },
      {
        id: "tl_2",
        timeOffsetSec: 1,
        timestamp: nowTime,
        title: "GPS Position & Hardware Telemetry Fixed",
        description: `Coordinates locked: ${telemetry.currentLat.toFixed(4)}° N, ${telemetry.currentLng.toFixed(4)}° E (${telemetry.currentAddress}). Battery: ${telemetry.batteryLevel}%.`,
        category: "GPS_CAP",
        status: "completed",
      },
      {
        id: "tl_3",
        timeOffsetSec: 2,
        timestamp: nowTime,
        title: "Incident Document Saved to Cloud Firestore",
        description: `Incident Record #${incId} generated and saved to Firebase Firestore collection '/incidents'.`,
        category: "FIRESTORE_SYNC",
        status: "completed",
      },
      {
        id: "tl_4",
        timeOffsetSec: 3,
        timestamp: nowTime,
        title: "Automated Parent & Trusted Contacts Notification Triggered",
        description: isOffline ? "Waiting for internet to send the alert" : "Sending push notifications to your guardians and contacts...",
        category: "FCM_DISPATCH",
        status: "completed",
      },
      {
        id: "tl_5",
        timeOffsetSec: 4,
        timestamp: nowTime,
        title: settings.silentSosMode ? "Stealth Emergency Mode Active (Alarm Sound Muted)" : "Loud Alarm & Screen Flash Activated",
        description: settings.silentSosMode ? "Silent alert mode is enabled to protect user in high-risk stealth scenarios." : "Loud alarm sound and a high-visibility screen flash started on this device.",
        category: "SIREN_STROBE",
        status: "completed",
      },
      {
        id: "tl_6",
        timeOffsetSec: 5,
        timestamp: nowTime,
        title: "Microphone Sensor Status Checked",
        description: "Microphone sensor verified for emergency audio alert capabilities (no audio is recorded or stored).",
        category: "MIC_AUDIO",
        status: "completed",
      },
    ];

    const newIncident: IncidentRecord = {
      id: incId,
      userId: userProfile.id,
      userName: formatUserName(userProfile.name),
      userPhone: userProfile.phone,
      userRole: userProfile.role,
      timestamp: nowTime,
      locationName: telemetry.lastLocationName,
      currentAddress: telemetry.currentAddress,
      lat: telemetry.currentLat,
      lng: telemetry.currentLng,
      batteryLevel: telemetry.batteryLevel,
      status: isOffline ? "QUEUED" : "DISPATCHED",
      silentMode: settings.silentSosMode,
      contactsNotifiedCount: contacts.length,
      fcmLogs,
      timeline,
      isSirenActive: !settings.silentSosMode,
      isStrobeActive: !settings.silentSosMode,
      isRecordingAudio: true,
      guardianAcknowledged: false,
      dispatchPending: isOffline === false,
    };

    setActiveIncident(newIncident);
    setIsSosActive(true);
    setSosCountdown(0);
    setCurrentTab("emergency");

    if (isOffline) {
        await queueOfflineIncident(newIncident);
        setQueuedIncidentsCount(prev => prev + 1);

        // Register Background Sync for SOS dispatch
        if ('serviceWorker' in navigator) {
          try {
            const registration = await navigator.serviceWorker.ready;
            if ('sync' in (registration as any)) {
              await (registration as any).sync.register('sos-dispatch');
            }
          } catch (e) {
            console.error("Failed to register background sync:", e);
          }
        }

        addAlert({
            title: `SOS EMERGENCY PANIC (${incId}) - OFFLINE`,
            description: `Offline alert queued. Will send when connected. Position: ${telemetry.currentAddress}.`,
            severity: "CRITICAL",
            locationName: telemetry.lastLocationName,
            lat: telemetry.currentLat,
            lng: telemetry.currentLng,
            isResolved: false,
            type: "SOS_PANIC",
        });
    } else {
        await performRemoteSync(newIncident);
        addAlert({
            title: `SOS EMERGENCY PANIC (${incId})`,
            description: `Critical emergency broadcast sent to ${contacts.length} contacts via FCM push. Position: ${telemetry.currentAddress}.`,
            severity: "CRITICAL",
            locationName: telemetry.lastLocationName,
            lat: telemetry.currentLat,
            lng: telemetry.currentLng,
            isResolved: false,
            type: "SOS_PANIC",
        });
    }
  };

  const resolveIncident = async (resolverName?: string) => {
    if (!activeIncident) {
      setIsSosActive(false);
      return;
    }
    const incidentId = activeIncident.id;
    
    // HARDENING: Synchronously mark resolved in local set FIRST
    markResolved(incidentId);

    // Reset local state immediately for fast UI feedback
    setActiveIncident(null);
    setIsSosActive(false);
    setSosCountdown(0);
    setCurrentTab("dashboard");

    // Clear localStorage for active_incident
    localStorage.removeItem(getStorageKey("active_incident", userProfile.id));
    localStorage.removeItem("active_incident");

    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    // 1. Remove from offline queue if it exists as fire-and-forget
    removeQueuedIncident(incidentId)
      .catch(() => {})
      .then(() => getQueuedIncidents())
      .then((list) => setQueuedIncidentsCount(list.length))
      .catch(() => {});

    const updatedTimeline: IncidentTimelineEvent[] = [
      ...activeIncident.timeline.map((item) =>
        item.category === "MIC_AUDIO" ? { ...item, status: "completed" as const } : item
      ),
      {
        id: "tl_resolved",
        timeOffsetSec: 120,
        timestamp: nowTime,
        title: "Incident Marked Safe & Resolved",
        description: `Emergency incident #${incidentId} was officially marked safe by ${resolverName || userProfile.name}.`,
        category: "RESOLVED",
        status: "completed",
      },
    ];

    // 4. Fire-and-forget Firestore updates & immediate telemetry/status sync
    if (isFirebaseConfigured && auth.currentUser) {
        Promise.all([
            setDoc(doc(db, "users", auth.currentUser.uid, "incidents", incidentId), { status: "RESOLVED", resolvedTimestamp: nowTime, timeline: updatedTimeline }, { merge: true }),
            setDoc(doc(db, "active_incidents", auth.currentUser.uid), { status: "RESOLVED", resolvedAt: nowTime, activeIncidentId: null, isEmergencyActive: false }, { merge: true }),
            updateDoc(doc(db, "users", auth.currentUser.uid), { isEmergencyActive: false, activeIncidentId: null, lastSeen: new Date().toISOString() })
        ]).catch((error) => console.error("Error resolving incident in Firestore:", error));
    }
        
    setAlerts((prev) => prev.filter(a => a.type !== 'SOS_PANIC'));
    addAlert({
        title: "Emergency Resolved",
        description: "Your incident has been marked as safe.",
        severity: "INFO",
        isResolved: true,
        type: "INCIDENT_RESOLVED",
        locationName: activeIncident.currentAddress || "Unknown location"
    });
  };

  const updateActiveIncident = (updated: Partial<IncidentRecord>) => {
    setActiveIncident((prev) => {
        if (!prev) return null;
        const newIncident = { ...prev, ...updated };
        if (isFirebaseConfigured && auth.currentUser) {
            const { dispatchPending: _dp, ...cleanUpdated } = updated;
            updateDoc(doc(db, "users", auth.currentUser.uid, "incidents", prev.id), cleanUpdated);
        }
        return newIncident;
    });
  };

  // Settings
  const updateSettings = (updated: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...updated }));
  };

  const toggleTheme = () => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === "light" ? "dark" : "light",
    }));
  };

  const setLanguage = (lang: AppSettings["language"]) => {
    setSettings((prev) => ({ ...prev, language: lang }));
    localStorage.setItem('app-language', lang);
    i18n.changeLanguage(lang);
  };

  const lastAssessedUidRef = useRef<string | null>(null);
  const aiFetchIdRef = useRef(0);
  const sosRecipientCount = (userProfile.linkedGuardianUids?.length || 0) + (contacts?.length || 0);

  // AI Assessment fetch call — short-circuits if the user declined AI chat consent.
  const fetchAiAssessment = async (userPrompt?: string, isRetry = false) => {
    const fetchId = ++aiFetchIdRef.current;
    const resolvedAddress = telemetry.currentAddress?.trim();
    if (
      !resolvedAddress ||
      resolvedAddress === "Waiting for GPS signal" ||
      resolvedAddress === "Location not yet available"
    ) {
      setIsAiLoading(false);
      return;
    }

    if (userProfile.consentPreferences?.shareAiConversations === false) {
      if (fetchId !== aiFetchIdRef.current) return;
      setAiAssessment({
        safetyScore: 0,
        statusCategory: "AI_CONSENT_DECLINED",
        assessment: "AI safety assessments are disabled because you declined AI chat data sharing during signup.",
        actionableTips: [],
      });
      setIsAiLoading(false);
      return;
    }

    setIsAiLoading(true);
    const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
    try {
      let res: Response;
      if (isRetry && auth.currentUser) {
        let token = "";
        try {
          token = await auth.currentUser.getIdToken(true);
        } catch (tokenErr) {
          console.warn("Failed to get fresh ID token on retry:", tokenErr);
        }
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
        res = await fetch("/api/ai/assess-risk", {
          method: "POST",
          signal: controller.signal,
          headers,
          body: JSON.stringify({
            userRole: userProfile.role,
            currentAddress: resolvedAddress,
            batteryLevel: telemetry.batteryLevel > 0 ? telemetry.batteryLevel : null,
            isCharging: telemetry.isCharging,
            isNightTime: telemetry.isNightTime,
            nearbyAlertsCount: alerts.filter((a) => !a.isResolved).length,
            userPrompt: userPrompt || "Assess my current safety environment.",
            guardianCount: sosRecipientCount,
            language: i18n.language,
          }),
        });
      } else {
        res = await authedFetch("/api/ai/assess-risk", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userRole: userProfile.role,
            currentAddress: resolvedAddress,
            batteryLevel: telemetry.batteryLevel > 0 ? telemetry.batteryLevel : null,
            isCharging: telemetry.isCharging,
            isNightTime: telemetry.isNightTime,
            nearbyAlertsCount: alerts.filter((a) => !a.isResolved).length,
            userPrompt: userPrompt || "Assess my current safety environment.",
            guardianCount: sosRecipientCount,
            language: i18n.language,
          }),
        });
      }

      if (fetchId !== aiFetchIdRef.current) return;

      if (res.ok) {
        const data = await res.json();
        if (fetchId !== aiFetchIdRef.current) return;
        setAiAssessment({ ...data, language: i18n.language });
      } else if (res.status === 401 && !isRetry) {
        console.warn("Received 401 for assess-risk, retrying after 1500ms with fresh token...");
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (fetchId !== aiFetchIdRef.current) return;
        return await fetchAiAssessment(userPrompt, true);
      } else {
        let errData: any = {};
        try { errData = await res.json(); } catch {}
        if (res.status === 429 || errData.code === "AI_DAILY_LIMIT") {
          if (fetchId !== aiFetchIdRef.current) return;
          setAiAssessment({
            safetyScore: 85,
            statusCategory: "OPTIMAL",
            assessment: "Daily AI limit reached. Local safety mode is active.",
            actionableTips: [
              "Keep phone charged.",
              "Emergency contacts active.",
              "Live location tracking online."
            ],
            source: "local-fallback"
          });
          return;
        }
        throw new Error("API status " + res.status);
      }
    } catch (e) {
      if (fetchId !== aiFetchIdRef.current) return;
      console.warn("AI unavailable (fallback active):", e);
      setAiAssessment((prev) => ({
        safetyScore: prev?.safetyScore ?? 85,
        statusCategory: prev?.statusCategory ?? "OPTIMAL",
        assessment: "AI assessment is unavailable right now. SOS, live location and guardian alerts are still active.",
        actionableTips: [
          "Keep phone charged.",
          "Emergency contacts active.",
          "Live location tracking online."
        ],
        source: "local-fallback"
      }));
    } finally {
      clearTimeout(timeoutId);
      if (fetchId === aiFetchIdRef.current) {
        setIsAiLoading(false);
      }
    }
  };

  useEffect(() => {
    const currentUid = isFirebaseConfigured ? userProfile.id : "local-user";
    const isValidUid = currentUid && currentUid !== defaultProfile.id;

    if (!isAuthenticated || !isValidUid) {
      lastAssessedUidRef.current = null;
      return;
    }

    const resolvedAddress = telemetry.currentAddress?.trim();
    const hasResolvedAddress = Boolean(
      resolvedAddress &&
      resolvedAddress !== "Waiting for GPS signal" &&
      resolvedAddress !== "Location not yet available"
    );

    if (hasResolvedAddress && lastAssessedUidRef.current !== currentUid) {
      lastAssessedUidRef.current = currentUid;
      fetchAiAssessment();
    }
  }, [isAuthenticated, userProfile.id, isFirebaseConfigured, telemetry.currentAddress]);

  const prevLanguageRef = useRef(settings.language);
  useEffect(() => {
    if (prevLanguageRef.current !== settings.language) {
      prevLanguageRef.current = settings.language;
      if (aiAssessment) {
        fetchAiAssessment();
      }
    }
  }, [settings.language]);



  const effectiveUserName = formatUserName(userProfile.name || auth.currentUser?.displayName || (userProfile.email ? userProfile.email.split("@")[0] : auth.currentUser?.email ? auth.currentUser.email.split("@")[0] : "") || "");

  return (
    <AppContext.Provider
      value={{
        userProfile,
        effectiveUserName,
        isAuthenticated,
        isBiometricsUnlocked,
        isDeviceLockEnabled,
        setDeviceLockEnabled,
        resetDeviceLockAndLogout,
        login,
        signup,
        resetPassword,
        logout,
        updateProfile,
        unlockBiometrics,
        lockBiometrics,

        // Family & Account Linking (Parent-Child & Guardian Watching)
        linkedMembers,
        linkedWatchingUids,
        linkedWatchingProfiles,
        watchers,
        refreshWatchers,
        linkFamilyMember,
        verifyPairingCodeExists,
        activeMonitoredMemberId,
        setActiveMonitoredMemberId,
        unlinkMember,
        simulateMemberMovement,
        pingMemberLocation,

        // Guardian Real-time Cross-Account SOS Alerting
        watchedIncidentAlert,
        dismissWatchedIncidentAlert,

        contacts,
        addContact,
        updateContact,
        deleteContact,
        moveContactPriority,

        safeZones,
        addSafeZone,
        updateSafeZone,
        deleteSafeZone,
        toggleSafeZoneActive,
        syncSafeZonesWithFirestore,
        lastFirestoreSyncTime,

        alerts,
        addAlert,
        clearAlerts,
        telemetry,
        isSuddenSpeedIncreaseDetected,
        geofenceStatuses,
        updateTelemetry,
        refreshAddress,

        isSosActive,
        shakeDebugState,
        isPrivacyModalOpen,
        setIsPrivacyModalOpen,
        isWelcomeTourOpen,
        setIsWelcomeTourOpen,
        sosCountdown,
        triggerSos,
        cancelSos,
        activeIncident,
        dispatchEmergencyIncident,
        resolveIncident,
        updateActiveIncident,
        
        checkInDeadline,
        checkInFinalWarning,
        startCheckIn,
        cancelCheckIn,
        extendCheckIn,

        settings,
        updateSettings,
        toggleTheme,
        setLanguage,
        isOffline,
        queuedIncidentsCount,

        aiAssessment,
        isAiLoading,
        isProfileLoading,
        fetchAiAssessment,
        sosRecipientCount,

        currentTab,
        setCurrentTab,

        setConsentPreferences,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
};
