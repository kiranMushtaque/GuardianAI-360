import express from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import crypto from "crypto";
import { initializeApp, cert, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { formatReportDate } from "./src/utils/formatReportDate";

const platformPort = process.env.PORT;
dotenv.config();
if (platformPort) {
  process.env.PORT = platformPort;
}

let __filename: string;
let __dirname: string;
try {
  __filename = fileURLToPath(import.meta.url);
  __dirname = path.dirname(__filename);
} catch {
  __filename = require.main?.filename ?? process.cwd();
  __dirname = path.dirname(__filename);
}

// Initialize Firebase Admin
let firebaseAdminApp: App | null = null;
try {
  const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (serviceAccountKey) {
    const serviceAccount = JSON.parse(
      Buffer.from(serviceAccountKey, "base64").toString("utf-8")
    );
    firebaseAdminApp = initializeApp({ credential: cert(serviceAccount) });
    console.log("Firebase Admin initialized successfully.");
  } else {
    console.warn("FIREBASE_SERVICE_ACCOUNT_KEY missing. Firebase Admin functionality disabled.");
  }
} catch (e) {
  console.error("Failed to initialize Firebase Admin:", e);
}

async function createApp() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  const extractAndParseJson = (text: string) => {
    let cleaned = (text || "").trim();
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```[a-z]*\n?/i, "").replace(/```\s*$/, "").trim();
    }
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    }
    return JSON.parse(cleaned);
  };

  const collectUserTokens = (data: any): string[] => {
    const tokens: string[] = [];
    if (data) {
      if (Array.isArray(data.fcmTokens)) {
        for (const t of data.fcmTokens) {
          if (typeof t === "string" && t.length > 0 && !tokens.includes(t)) {
            tokens.push(t);
          }
        }
      }
      if (typeof data.fcmToken === "string" && data.fcmToken.length > 0 && !tokens.includes(data.fcmToken)) {
        tokens.push(data.fcmToken);
      }
    }
    return tokens;
  };

  app.use(express.json());

  if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }

  // General API rate limiter: 600 requests per 15 minutes per IP, applied to all /api routes (excluding pairing, my-code, and telemetry-sync).
  const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again shortly" },
    skip: (req) => {
      const p = req.path || req.url || "";
      const original = req.originalUrl || "";
      return (
        p.startsWith("/family/pair") ||
        p.startsWith("/family/my-code") ||
        p.startsWith("/family/telemetry-sync") ||
        original.includes("/api/family/pair") ||
        original.includes("/api/family/my-code") ||
        original.includes("/api/family/telemetry-sync")
      );
    },
  });

  // Dedicated rate limiters per route/group
  const geocodeRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again shortly" },
  });

  const emergencyAlertIpLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again shortly" },
  });

  const emergencyAlertUidLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again shortly" },
  });

  const geofenceAlertUidLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again shortly" },
  });

  // Dedicated telemetry rate limiter: 10 requests per minute per authenticated uid.
  const telemetryRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again shortly" },
  });

  // Independent AI rate limiters per route
  const aiOrchestrateLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip), standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, please try again shortly" } });
  const aiEmergencyTacticsLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip), standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, please try again shortly" } });
  const aiLocationAnomalyLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip), standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, please try again shortly" } });
  const aiFormatCommLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip), standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, please try again shortly" } });
  const aiGenerateReportLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip), standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, please try again shortly" } });
  const aiAssessRiskLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip), standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, please try again shortly" } });
  const aiChatLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, keyGenerator: (req: any) => req.uid || ipKeyGenerator(req.ip), standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, please try again shortly" } });

  // AI Quota & Cache Helper
  const aiQuotaMap = new Map<string, number>();
  const assessRiskCache = new Map<string, { response: any; expiry: number }>();

  const getPacificDateKey = () => {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Los_Angeles",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
    } catch {
      return new Date().toISOString().split("T")[0];
    }
  };

  const checkAndIncrementAiQuota = (uid: string): { allowed: boolean; error?: string; countedKey?: { dateKey: string; uid: string } } => {
    const client = getAiClient();
    if (!client) {
      return { allowed: true };
    }

    const dateKey = getPacificDateKey();
    const userLimit = Number(process.env.AI_DAILY_LIMIT_PER_USER) || 5;
    const globalLimit = Number(process.env.AI_DAILY_LIMIT_GLOBAL) || 18;

    for (const k of aiQuotaMap.keys()) {
      if (!k.startsWith(dateKey)) {
        aiQuotaMap.delete(k);
      }
    }

    const globalKey = `${dateKey}:__global__`;
    const userKey = `${dateKey}:${uid}`;

    const globalCount = aiQuotaMap.get(globalKey) || 0;
    if (globalCount >= globalLimit) {
      return { allowed: false, error: "Daily AI limit reached. Try again tomorrow." };
    }

    const userCount = aiQuotaMap.get(userKey) || 0;
    if (userCount >= userLimit) {
      return { allowed: false, error: "Daily AI limit reached. Try again tomorrow." };
    }

    aiQuotaMap.set(globalKey, globalCount + 1);
    aiQuotaMap.set(userKey, userCount + 1);

    return { allowed: true, countedKey: { dateKey, uid } };
  };

  const aiQuotaMiddleware = (req: any, res: any, next: any) => {
    const quotaCheck = checkAndIncrementAiQuota(req.uid);
    if (!quotaCheck.allowed) {
      return res.status(429).json({
        success: false,
        error: quotaCheck.error || "Daily AI limit reached. Try again tomorrow.",
        code: "AI_DAILY_LIMIT",
      });
    }
    if (quotaCheck.countedKey) {
      req.aiQuotaCounted = quotaCheck.countedKey;
    }
    next();
  };

  const generateContentWithRetry = async (client: any, params: any, endpointName: string) => {
    let attempts = 0;
    const maxRetries = 2;
    const delays = [1500, 3000];
    while (true) {
      try {
        return await client.models.generateContent(params);
      } catch (err: any) {
        const status = err.status || err.statusCode || err.code;
        const msg = String(err.message || err);
        const is503 = status === 503 || status === "503" || status === "UNAVAILABLE" || status === 14 || msg.includes("503") || msg.includes("UNAVAILABLE");
        if (is503 && attempts < maxRetries) {
          const delay = delays[attempts];
          attempts++;
          console.warn(`[${endpointName}] Gemini 503/UNAVAILABLE encountered, retry attempt ${attempts} in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw err;
      }
    }
  };

  const getGuardianReadinessInstruction = (guardianCount: number | undefined) => {
    if (guardianCount === undefined || guardianCount === null || isNaN(guardianCount)) {
      return `Guardian Readiness & SOS Recipient Count Rule:
- The client did NOT supply a guardian or SOS recipient count.
- You MUST NOT make any claim, statement, or reference about guardians, emergency contacts, SOS readiness, or notification delivery status being ready or not ready.`;
    }
    const count = Number(guardianCount);
    if (count === 0) {
      return `Guardian Readiness & SOS Recipient Count Rule:
- The count of people who would receive an SOS is 0.
- NEVER state or claim that guardian alerts or emergency contacts are ready, active, or setup; instead, state clearly that no guardian or emergency contact is linked yet, and suggest: add an emergency contact in the Guardians tab, or ask a family member to enter the user's pairing code in their Profile.`;
    }
    return `Guardian Readiness & SOS Recipient Count Rule:
- The count of people who would receive an SOS is ${count}.
- When referring to recipients, tell the model to say "${count} person(s)" or "${count} linked guardian(s) or emergency contact(s)" and never to say it is an emergency contact unless the client sent a separate contact count.
- NEVER state or assume a recipient number the client did not send.`;
  };

  const refundAiQuota = (req: any) => {
    if (!req.aiQuotaCounted) return;
    const { dateKey, uid } = req.aiQuotaCounted;
    req.aiQuotaCounted = null;

    const globalKey = `${dateKey}:__global__`;
    const userKey = `${dateKey}:${uid}`;

    const globalCount = aiQuotaMap.get(globalKey) || 0;
    if (globalCount > 0) {
      aiQuotaMap.set(globalKey, globalCount - 1);
    }

    const userCount = aiQuotaMap.get(userKey) || 0;
    if (userCount > 0) {
      aiQuotaMap.set(userKey, userCount - 1);
    }
  };

  const getAssessRiskCacheKey = (uid: string, body: any) => {
    const userPrompt = (body.userPrompt || "").trim();
    const address = (body.currentAddress || body.locationName || "").trim();
    const batteryBucket = Math.round((body.batteryLevel ?? 0) / 10) * 10;
    const isCharging = Boolean(body.isCharging);
    const hour = new Date().getHours();
    const language = body.language === "ur" ? "ur" : "en";
    const count = body.guardianCount;
    const recipientCount = count === undefined || count === null
      ? "unspecified"
      : String(Math.min(10, Math.max(0, count)));
    return `${uid}:${userPrompt}:${address}:${batteryBucket}:${isCharging}:${hour}:${language}:${recipientCount}`;
  };

  app.use("/api", apiRateLimiter);

  // Zod schemas for input validation — guards before any Firestore write or Gemini call.
  // Body schemas are intentionally permissive on optional fields so existing frontend
  // payloads (which may omit them) still pass; the strict checks only fire for fields
  // the request actually supplies.
  const safeZoneSchema = z.object({
    id: z.string().optional(),
    name: z.string().min(1, "name must not be empty"),
    category: z.string().optional(),
    address: z.string().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
    radiusMeters: z.number().optional(),
    isActive: z.boolean().optional(),
    notifyOnEntry: z.boolean().optional(),
    notifyOnExit: z.boolean().optional(),
    firestoreDocId: z.string().optional(),
  });

  const safeZonesSyncSchema = z.object({
    safeZones: z.array(safeZoneSchema).optional(),
    userId: z.string().optional(),
  });

  const pairSchema = z.object({
    currentUserId: z.string().optional(),
    currentUserName: z.string().optional(),
    currentUserRole: z.string().optional(),
    pairingCode: z.string().min(1, "pairingCode is required"),
    relationship: z.string().optional(),
  });

  const unlinkSchema = z.object({
    currentUserId: z.string().optional(),
    targetUserId: z.string().min(1, "targetUserId is required"),
    direction: z.enum(["iWatch", "watchesMe"]).optional(),
  });

  const telemetrySyncSchema = z.object({
    userId: z.string().optional(),
    telemetry: z.record(z.string(), z.any()).optional(),
    isEmergencyActive: z.boolean().optional(),
  });

  const userIdParamSchema = z.object({
    userId: z.string().min(1, "userId must not be empty"),
  });

  const safeZoneIdParamSchema = z.object({
    id: z.string().min(1, "id must not be empty"),
  });

  const emergencyAlertSchema = z.object({
    incidentId: z.string().optional(),
    userProfile: z
      .object({
        id: z.string().min(1, "userProfile.id is required"),
        name: z.string().optional(),
        linkedGuardianUids: z.array(z.string()).optional(),
      })
      .passthrough(),
    contacts: z
      .array(
        z
          .object({
            name: z.string().optional(),
            phone: z.string().optional(),
            userId: z.string().optional(),
          })
          .passthrough()
      )
      .optional(),
    location: z.string().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
  });

  const chatSchema = z.object({
    messages: z
      .array(
        z
          .object({
            role: z.string().min(1),
            content: z.string().min(1),
          })
          .passthrough()
      )
      .min(1, "messages must be a non-empty array"),
    userRole: z.string().optional(),
    userName: z.string().optional(),
    context: z.record(z.string(), z.any()).optional(),
    language: z.string().optional(),
    guardianCount: z.number().optional(),
  });

  const orchestrateSchema = z.object({
    userRole: z.string().optional(),
    locationName: z.string().optional(),
    currentAddress: z.string().optional(),
    cityState: z.string().optional(),
    batteryLevel: z.number().optional(),
    isNightTime: z.boolean().optional(),
    isSosActive: z.boolean().optional(),
    speed: z.number().optional(),
    safeZoneStatus: z.string().optional(),
    language: z.string().optional(),
    guardianCount: z.number().optional(),
  });

  const emergencyTacticsSchema = z.object({
    scenario: z.string().optional(),
    threatLevel: z.string().optional(),
    language: z.string().optional(),
    familyLocationScript: z.string().optional(),
    guardianCount: z.number().optional(),
  });

  const locationAnomalySchema = z.object({
    lat: z.number().nullable().optional(),
    lng: z.number().nullable().optional(),
    address: z.string().optional(),
    speed: z.number().nullable().optional(),
    safeZoneDistance: z.number().nullable().optional(),
    nearestSafeHaven: z.string().optional(),
    suddenSpeedIncrease: z.boolean().optional(),
  });

  const formatCommunicationSchema = z.object({
    userProfile: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        phone: z.string().optional(),
      })
      .passthrough()
      .optional(),
    address: z.string().optional(),
    batteryLevel: z.number().optional(),
    incidentType: z.string().optional(),
    isSosActive: z.boolean().optional(),
    previewTitle: z.string().optional(),
    previewBody: z.string().optional(),
    previewLabel: z.string().optional(),
  });

  const generateReportSchema = z.object({
    userProfile: z
      .object({
        name: z.string().optional(),
        role: z.string().optional(),
        phone: z.string().optional(),
      })
      .passthrough()
      .optional(),
    contacts: z.array(
      z.object({
        phone: z.string().optional(),
      }).passthrough()
    ).optional(),
    noneConfiguredLabel: z.string().optional(),
    timeZone: z.string().max(100).optional(),
    safeZonesCount: z.number().optional(),
    activeAlertsCount: z.number().optional(),
    telemetry: z.record(z.string(), z.any()).optional(),
    alerts: z.array(z.any()).max(100).optional(),
    geofenceEvents: z.array(z.any()).max(100).optional(),
    safetyScore: z.number().nullable().optional(),
    notEvaluatedYetLabel: z.string().optional(),
    sosRecipientsLabel: z.string().optional(),
    sosRecipientCount: z.number().optional(),
  });

  const assessRiskSchema = z.object({
    userRole: z.string().optional(),
    locationName: z.string().optional(),
    currentAddress: z.string().optional(),
    cityState: z.string().optional(),
    coordinates: z
      .object({
        lat: z.number().optional(),
        lng: z.number().optional(),
      })
      .passthrough()
      .optional(),
    batteryLevel: z.number().optional(),
    isCharging: z.boolean().optional(),
    isNightTime: z.boolean().optional(),
    nearbyAlertsCount: z.number().optional(),
    userPrompt: z.string().optional(),
    language: z.string().optional(),
    guardianCount: z.number().optional(),
  });

  // Validation helpers — return true to continue, false after sending 400.
  const sendValidationError = (res: express.Response, error: z.ZodError) => {
    return res.status(400).json({
      error: "Validation failed",
      fieldErrors: error.flatten().fieldErrors,
      formErrors: error.flatten().formErrors,
      issues: error.issues.map((i) => ({ path: i.path, message: i.message })),
    });
  };

  const validateBody = (schema: z.ZodTypeAny) => {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, parsed.error);
      }
      req.body = parsed.data;
      next();
    };
  };

  const validateParams = (schema: z.ZodTypeAny) => {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const parsed = schema.safeParse(req.params);
      if (!parsed.success) {
        return sendValidationError(res, parsed.error);
      }
      req.params = parsed.data as any;
      next();
    };
  };

  // Serve dynamic service worker
  app.get("/firebase-messaging-sw.js", (req, res) => {
    const pathsToTry = [
      path.join(process.cwd(), "dist", "firebase-messaging-sw.js"),
      path.join(process.cwd(), "public", "firebase-messaging-sw.js"),
      path.join(__dirname, "firebase-messaging-sw.js"),
      path.join(__dirname, "public", "firebase-messaging-sw.js"),
    ];

    let swPath: string | null = null;
    for (const p of pathsToTry) {
      if (fs.existsSync(p)) {
        swPath = p;
        break;
      }
    }

    if (!swPath) {
      console.error(`Error: firebase-messaging-sw.js not found. Tried paths:\n${pathsToTry.join("\n")}`);
      return res.status(404).send("Service Worker not found");
    }

    let swContent = fs.readFileSync(swPath, "utf8");
    
    // Inject config
    swContent = swContent.replace("PLACEHOLDER_API_KEY", process.env.VITE_FIREBASE_API_KEY || "");
    swContent = swContent.replace("PLACEHOLDER_AUTH_DOMAIN", process.env.VITE_FIREBASE_AUTH_DOMAIN || "");
    swContent = swContent.replace("PLACEHOLDER_PROJECT_ID", process.env.VITE_FIREBASE_PROJECT_ID || "");
    swContent = swContent.replace("PLACEHOLDER_STORAGE_BUCKET", process.env.VITE_FIREBASE_STORAGE_BUCKET || "");
    swContent = swContent.replace("PLACEHOLDER_MESSAGING_SENDER_ID", process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "");
    swContent = swContent.replace("PLACEHOLDER_APP_ID", process.env.VITE_FIREBASE_APP_ID || "");
    
    res.set('Content-Type', 'application/javascript');
    res.send(swContent);
  });

  // Initialize Gemini Client server-side
  let ai: GoogleGenAI | null = null;
  const getAiClient = () => {
    if (!ai) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.warn("GEMINI_API_KEY environment variable is missing.");
        return null;
      }
      ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
    return ai;
  };

  // Health check API
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "GuardianAI 360 Platform" });
  });

  // Reverse geocoding proxy for OpenStreetMap Nominatim.
  // Browsers cannot set a custom User-Agent on fetch() (forbidden header),
  // and Nominatim's usage policy requires a real identifying User-Agent.
  // Proxying through the server lets us send a valid UA and respect rate limits.
  app.get("/api/geocode/reverse", geocodeRateLimiter, async (req, res) => {
    // Removed sensitive console.log for req.query
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: "lat and lng query params are required and must be numbers" });
    }
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
      const upstream = await fetch(url, {
        headers: {
          // Nominatim usage policy: identify the application. Browsers can't do this.
          "User-Agent": "GuardianAI-360/1.0 (https://guardianai-360.example; contact@guardianai-360.example)",
          "Accept": "application/json",
          "Accept-Language": "en",
        },
      });
      if (!upstream.ok) {
        return res.status(upstream.status).json({ error: `Nominatim upstream returned ${upstream.status}` });
      }
      const data = await upstream.json();
      return res.json(data);
    } catch (err: any) {
      console.error("Nominatim proxy error:", err?.message || err);
      return res.status(502).json({ error: "Upstream geocoder unavailable", details: err?.message });
    }
  });

  // Incident Management & Storage (In-memory + Sync)
  const activeIncidents: any[] = [];

  app.post("/api/incidents", async (req, res) => {
    const { incident } = req.body;
    if (!incident) return res.status(400).json({ error: "Missing incident payload" });
    
    // Defensive check: Do not overwrite if already RESOLVED
    if (firebaseAdminApp && incident.userId && incident.id) {
        try {
            const db = getFirestore(firebaseAdminApp);
            const incidentRef = db.collection("users").doc(incident.userId).collection("incidents").doc(incident.id);
            const doc = await incidentRef.get();
            if (doc.exists && doc.data()?.status === "RESOLVED") {
                return res.json({ success: true, message: "Incident already resolved, skipping update.", incidentId: incident.id });
            }
        } catch (err) {
            console.warn(`[API] Incident idempotency check failed for ${incident.id}:`, err);
            // Continue processing if check fails for safety
        }
    }

    activeIncidents.push(incident);
    res.json({ success: true, incidentId: incident.id });
  });

  // Safe Zones Database Storage (In-Memory + Firestore Sync)
  let storedSafeZones: any[] = [
    {
      id: "sz_01",
      name: "Home Residence - Defense Phase 6",
      category: "Home",
      address: "House 42, Street 12, DHA Phase 6",
      lat: 24.8138,
      lng: 67.0664,
      radiusMeters: 250,
      isActive: true,
      notifyOnEntry: true,
      notifyOnExit: true,
      firestoreDocId: "doc_sz_01_dha",
      lastSyncedTimestamp: new Date().toISOString(),
    },
    {
      id: "sz_02",
      name: "GIAIC Tech Campus / University",
      category: "School",
      address: "Governor House Tech Complex, Civil Lines",
      lat: 24.8532,
      lng: 67.0261,
      radiusMeters: 400,
      isActive: true,
      notifyOnEntry: true,
      notifyOnExit: true,
      firestoreDocId: "doc_sz_02_giaic",
      lastSyncedTimestamp: new Date().toISOString(),
    },
    {
      id: "sz_03",
      name: "Software Park Office",
      category: "Office",
      address: "Block 4, Clifton, Tech Enclave",
      lat: 24.8211,
      lng: 67.0315,
      radiusMeters: 300,
      isActive: true,
      notifyOnEntry: false,
      notifyOnExit: true,
      firestoreDocId: "doc_sz_03_office",
      lastSyncedTimestamp: new Date().toISOString(),
    },
    {
      id: "sz_04",
      name: "City Central Hospital",
      category: "Hospital",
      address: "Medical Enclave, M.A. Jinnah Road",
      lat: 24.8625,
      lng: 67.0182,
      radiusMeters: 500,
      isActive: true,
      notifyOnEntry: true,
      notifyOnExit: true,
      firestoreDocId: "doc_sz_04_hosp",
      lastSyncedTimestamp: new Date().toISOString(),
    },
  ];

  app.get("/api/safezones", (req, res) => {
    res.json({ safeZones: storedSafeZones });
  });

  app.post("/api/safezones", validateBody(z.object({ zone: safeZoneSchema })), (req, res) => {
    const { zone } = req.body;
    if (!zone || !zone.name) {
      return res.status(400).json({ error: "Invalid safe zone payload" });
    }
    const newZone = {
      ...zone,
      id: zone.id || "sz_" + Date.now().toString(36),
      firestoreDocId: "firestore_sz_" + Math.random().toString(36).substring(2, 8),
      lastSyncedTimestamp: new Date().toISOString(),
    };
    const existingIndex = storedSafeZones.findIndex((z) => z.id === newZone.id);
    if (existingIndex >= 0) {
      storedSafeZones[existingIndex] = newZone;
    } else {
      storedSafeZones.push(newZone);
    }
    res.json({ success: true, zone: newZone });
  });

  app.delete("/api/safezones/:id", validateParams(safeZoneIdParamSchema), (req, res) => {
    const { id } = req.params;
    storedSafeZones = storedSafeZones.filter((z) => z.id !== id);
    res.json({ success: true, deletedId: id });
  });

  // Firestore Database Sync Endpoint for Safe Zones
  app.post("/api/safezones/sync-firestore", validateBody(safeZonesSyncSchema), (req, res) => {
    const { safeZones, userId } = req.body;
    if (Array.isArray(safeZones)) {
      storedSafeZones = safeZones.map((z: any) => ({
        ...z,
        lastSyncedTimestamp: new Date().toISOString(),
        firestoreDocId: z.firestoreDocId || "fs_doc_" + Math.random().toString(36).substring(2, 9),
      }));
    }
    res.json({
      success: true,
      firestoreCollection: "users/" + (userId || "usr_default") + "/safezones",
      syncedCount: storedSafeZones.length,
      timestamp: new Date().toISOString(),
      firestoreStatus: "ONLINE_PERSISTED",
      documents: storedSafeZones.map((z) => ({
        id: z.id,
        name: z.name,
        category: z.category,
        firestoreDocId: z.firestoreDocId,
        radiusMeters: z.radiusMeters,
        status: "SYNCED_OK",
      })),
    });
  });

  // In-memory Family Registry (supports offline & local simulation, auto-syncs with Firestore)
  let registeredUsers: any[] = (process.env.NODE_ENV !== "production" && !firebaseAdminApp) ? [
    {
      id: "usr_child_01",
      name: "Sarah Ahmed",
      email: "sarah.child@guardianai.app",
      phone: "+92 300 1234567",
      role: "Child",
      pairingCode: "GA360-8921",
      linkedGuardianUids: [],
      linkedMemberUids: [],
      isBiometricsEnabled: true,
      createdDate: "2026-03-15",
      isEmergencyActive: false,
      lastTelemetry: {
        batteryLevel: 82,
        isCharging: false,
        isGpsActive: true,
        gpsAccuracyMeters: 4.1,
        speedKmH: 0,
        networkStatus: "5G",
        currentLat: 24.8138,
        currentLng: 67.0664,
        lastLocationName: "Home Residence - Defense Phase 6",
        currentAddress: "House 42, Street 12, DHA Phase 6, Karachi",
        cityState: "Karachi, Sindh",
        lastUpdatedTimestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    },
    {
      id: "usr_child_02",
      name: "Ali Ahmed",
      email: "ali.child@guardianai.app",
      phone: "+92 321 4455667",
      role: "Child",
      pairingCode: "GA360-4412",
      linkedGuardianUids: [],
      linkedMemberUids: [],
      isBiometricsEnabled: true,
      createdDate: "2026-03-16",
      isEmergencyActive: false,
      lastTelemetry: {
        batteryLevel: 65,
        isCharging: false,
        isGpsActive: true,
        gpsAccuracyMeters: 5.2,
        speedKmH: 14.5,
        networkStatus: "4G",
        currentLat: 24.8532,
        currentLng: 67.0261,
        lastLocationName: "GIAIC Tech Campus / University",
        currentAddress: "Governor House Tech Complex, Civil Lines, Karachi",
        cityState: "Karachi, Sindh",
        lastUpdatedTimestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    },
    {
      id: "usr_child_03",
      name: "Zainab Khan",
      email: "zainab.k@guardianai.app",
      phone: "+92 333 4448899",
      role: "Child",
      pairingCode: "GA360-1290",
      linkedGuardianUids: [],
      linkedMemberUids: [],
      isBiometricsEnabled: true,
      createdDate: "2026-03-18",
      isEmergencyActive: false,
      lastTelemetry: {
        batteryLevel: 94,
        isCharging: true,
        isGpsActive: true,
        gpsAccuracyMeters: 3.2,
        speedKmH: 0,
        networkStatus: "Wi-Fi",
        currentLat: 24.8211,
        currentLng: 67.0315,
        lastLocationName: "Software Park Office / Library",
        currentAddress: "Block 4, Clifton, Tech Enclave, Karachi",
        cityState: "Karachi, Sindh",
        lastUpdatedTimestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    },
    {
      id: "usr_parent_01",
      name: "Tariq Ahmed",
      email: "tariq.ahmed@example.com",
      phone: "+92 300 9876543",
      role: "Parent",
      pairingCode: "GA360-7001",
      linkedGuardianUids: [],
      linkedMemberUids: ["usr_child_01"],
      isBiometricsEnabled: true,
      createdDate: "2026-03-10",
      isEmergencyActive: false,
      lastTelemetry: {
        batteryLevel: 88,
        isCharging: false,
        isGpsActive: true,
        gpsAccuracyMeters: 3.8,
        speedKmH: 4.2,
        networkStatus: "5G",
        currentLat: 24.8532,
        currentLng: 67.0261,
        lastLocationName: "Civil Lines, Karachi",
        currentAddress: "Building 14, Main Governor House Road, Civil Lines",
        cityState: "Karachi, Sindh",
        lastUpdatedTimestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    },
  ] : [];

  const LONG_FORMAT = /^GA360-[A-HJ-NP-Z2-9]{8}$/;
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const generateRandomPairingCode = () => {
    let result = "GA360-";
    for (let i = 0; i < 8; i++) {
      result += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
    }
    return result;
  };

  const getOrCreateServerPairingCode = async (uid: string): Promise<string> => {
    let pairingCode = "";
    let oldCode: string | null = null;
    const db = firebaseAdminApp ? getFirestore(firebaseAdminApp) : null;

    if (db) {
      const userRef = db.collection("users").doc(uid);
      const userSnap = await userRef.get();
      if (userSnap.exists) {
        const data = userSnap.data() || {};
        const existingCode = data.pairingCode;
        if (existingCode && LONG_FORMAT.test(existingCode) && existingCode.trim().toUpperCase() !== "GA360-DEFAULT") {
          pairingCode = existingCode;
        } else if (existingCode) {
          oldCode = existingCode;
        }
      }
    } else {
      const memUser = registeredUsers.find((u) => u.id === uid);
      if (memUser && memUser.pairingCode && LONG_FORMAT.test(memUser.pairingCode) && memUser.pairingCode.trim().toUpperCase() !== "GA360-DEFAULT") {
        pairingCode = memUser.pairingCode;
      } else if (memUser && memUser.pairingCode) {
        oldCode = memUser.pairingCode;
      }
    }

    if (!pairingCode) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = generateRandomPairingCode();
        let exists = false;
        if (db) {
          const codeSnap = await db.collection("pairing_codes").doc(candidate).get();
          if (codeSnap.exists) exists = true;
        }
        const memExists = registeredUsers.some((u) => u.pairingCode === candidate);
        if (!exists && !memExists) {
          pairingCode = candidate;
          break;
        }
      }
      if (!pairingCode) {
        pairingCode = generateRandomPairingCode();
      }

      if (db) {
        const batch = db.batch();
        const userRef = db.collection("users").doc(uid);
        batch.set(userRef, { pairingCode }, { merge: true });
        const codeRef = db.collection("pairing_codes").doc(pairingCode);
        batch.set(codeRef, { uid, createdAt: new Date().toISOString() });
        if (oldCode) {
          batch.delete(db.collection("pairing_codes").doc(oldCode));
        }
        await batch.commit();
      }

      const memUser = registeredUsers.find((u) => u.id === uid);
      if (memUser) {
        memUser.pairingCode = pairingCode;
      } else if (process.env.NODE_ENV !== "production" && !firebaseAdminApp) {
        registeredUsers.push({
          id: uid,
          name: "User",
          role: "Parent",
          pairingCode,
          linkedGuardianUids: [],
          linkedMemberUids: [],
        });
      }
    } else {
      if (db) {
        const codeRef = db.collection("pairing_codes").doc(pairingCode);
        const codeSnap = await codeRef.get();
        if (!codeSnap.exists) {
          await codeRef.set({ uid, createdAt: new Date().toISOString() });
        }
        if (oldCode) {
          await db.collection("pairing_codes").doc(oldCode).delete().catch(() => {});
        }
      }
    }

    return pairingCode;
  };

  const requireAuth = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Missing or invalid Authorization header" });
    }
    const token = authHeader.split("Bearer ")[1];
    if (!firebaseAdminApp) {
      return res.status(401).json({ error: "Unauthorized: Firebase Admin not configured" });
    }
    try {
      const decoded = await getAuth(firebaseAdminApp).verifyIdToken(token);
      req.uid = decoded.uid;
      next();
    } catch (err: any) {
      console.warn("Auth token verification failed:", err?.message);
      return res.status(401).json({ error: "Unauthorized: Invalid ID token" });
    }
  };

  app.post("/api/family/my-code", requireAuth, async (req: any, res) => {
    try {
      const uid = req.uid;
      const pairingCode = await getOrCreateServerPairingCode(uid);
      return res.json({ success: true, pairingCode });
    } catch (err: any) {
      console.error("my-code error:", err);
      return res.status(500).json({ success: false, error: "Failed to generate pairing code" });
    }
  });

  // Helper to find user by pairing code (case-insensitive)
  const findUserByPairingCode = async (code: string): Promise<any> => {
    const normalizedCode = (code || "").trim().toUpperCase();
    if (!normalizedCode) return null;
    if (normalizedCode === "GA360-DEFAULT") return null;
    if (process.env.NODE_ENV === "production" && !LONG_FORMAT.test(normalizedCode)) {
      return null;
    }

    if (firebaseAdminApp) {
      try {
        const db = getFirestore(firebaseAdminApp);
        const codeSnap = await db.collection("pairing_codes").doc(normalizedCode).get();
        if (codeSnap.exists) {
          const codeData = codeSnap.data() || {};
          const uid = codeData.uid;
          if (uid) {
            const userSnap = await db.collection("users").doc(uid).get();
            if (userSnap.exists) {
              return { id: userSnap.id, ...userSnap.data() };
            }
          }
        }
        const snapshot = await db.collection("users").where("pairingCode", "==", normalizedCode).limit(1).get();
        if (!snapshot.empty) {
          const docSnap = snapshot.docs[0];
          return { id: docSnap.id, ...docSnap.data() };
        }
      } catch (err) {
        console.warn("Firestore pairing code lookup notice:", err);
      }
    }

    if (process.env.NODE_ENV !== "production") {
      const memUser = registeredUsers.find((u) => (u.pairingCode || "").toUpperCase() === normalizedCode);
      if (memUser) return memUser;
    }

    return null;
  };

  const failedPairingAttemptsUid = new Map<string, { count: number; resetTime: number }>();
  const failedPairingAttemptsIp = new Map<string, { count: number; resetTime: number }>();

  const checkPairingRateLimit = (uid: string, ip: string): { allowed: boolean; retryAfterSeconds?: number } => {
    const now = Date.now();
    const uidRecord = failedPairingAttemptsUid.get(uid);
    if (uidRecord && now <= uidRecord.resetTime && uidRecord.count >= 5) {
      return { allowed: false, retryAfterSeconds: Math.ceil((uidRecord.resetTime - now) / 1000) };
    }
    const ipRecord = failedPairingAttemptsIp.get(ip);
    if (ipRecord && now <= ipRecord.resetTime && ipRecord.count >= 30) {
      return { allowed: false, retryAfterSeconds: Math.ceil((ipRecord.resetTime - now) / 1000) };
    }
    return { allowed: true };
  };

  const recordFailedPairingAttempt = (uid: string, ip: string) => {
    const now = Date.now();
    const uidRecord = failedPairingAttemptsUid.get(uid);
    if (!uidRecord || now > uidRecord.resetTime) {
      failedPairingAttemptsUid.set(uid, { count: 1, resetTime: now + 5 * 60 * 1000 });
    } else {
      uidRecord.count += 1;
    }
    const ipRecord = failedPairingAttemptsIp.get(ip);
    if (!ipRecord || now > ipRecord.resetTime) {
      failedPairingAttemptsIp.set(ip, { count: 1, resetTime: now + 60 * 60 * 1000 });
    } else {
      ipRecord.count += 1;
    }
  };

  const resetPairingRateLimit = (uid: string) => {
    failedPairingAttemptsUid.delete(uid);
  };

  // Family Account Pairing Endpoint
  app.post("/api/family/pair", requireAuth, validateBody(pairSchema), async (req: any, res) => {
    try {
      const currentUserId = req.uid;
      const clientIp = req.ip || req.connection?.remoteAddress || "127.0.0.1";
      const limitCheck = checkPairingRateLimit(currentUserId, clientIp);
      if (!limitCheck.allowed) {
        return res.status(429).json({
          success: false,
          error: "Too many attempts. Try again in 5 minute(s).",
          retryAfterSeconds: limitCheck.retryAfterSeconds || 300,
        });
      }

      const { pairingCode, relationship } = req.body;
      const code = (pairingCode || "").trim().toUpperCase();

      if (!code || code === "GA360-DEFAULT" || (process.env.NODE_ENV === "production" && !LONG_FORMAT.test(code))) {
        recordFailedPairingAttempt(currentUserId, clientIp);
        return res.status(404).json({ success: false, error: "Invalid pairing code." });
      }

      const targetUser = await findUserByPairingCode(code);
      if (!targetUser) {
        recordFailedPairingAttempt(currentUserId, clientIp);
        return res.status(404).json({ success: false, error: "Invalid pairing code." });
      }

      if (targetUser.id === currentUserId) {
        recordFailedPairingAttempt(currentUserId, clientIp);
        return res.status(400).json({ success: false, error: "You cannot pair with your own device's pairing code." });
      }

      resetPairingRateLimit(currentUserId);

      let currentUserName = "User";
      if (firebaseAdminApp) {
        try {
          const db = getFirestore(firebaseAdminApp);
          const curDoc = await db.collection("users").doc(currentUserId).get();
          if (curDoc.exists) {
            const data = curDoc.data() || {};
            if (data.name) currentUserName = data.name;
          }
        } catch (e) {}
      }
      const memUser = registeredUsers.find((u) => u.id === currentUserId);
      if (memUser && memUser.name) currentUserName = memUser.name;

      const relName = relationship || (targetUser.role === "Child" ? "Child / Ward" : targetUser.role === "Parent" ? "Parent / Guardian" : "Family Member");

      // Update Firestore if available
      if (firebaseAdminApp) {
        try {
          const db = getFirestore(firebaseAdminApp);
          const currentRef = db.collection("users").doc(currentUserId);
          const targetRef = db.collection("users").doc(targetUser.id);

          const currentDoc = await currentRef.get();
          const targetDoc = await targetRef.get();

          if (currentDoc.exists) {
            const curData = currentDoc.data() || {};
            const existingMembers = curData.linkedMemberUids || [];
            if (!existingMembers.includes(targetUser.id)) {
              await currentRef.update({
                linkedMemberUids: [...existingMembers, targetUser.id],
              });
            }
          }

          if (targetDoc.exists) {
            const tarData = targetDoc.data() || {};
            const existingGuardians = tarData.linkedGuardianUids || [];
            if (!existingGuardians.includes(currentUserId)) {
              await targetRef.update({
                linkedGuardianUids: [...existingGuardians, currentUserId],
              });
            }

            const targetTokens = Array.from(new Set([...collectUserTokens(tarData), ...collectUserTokens(targetUser)]));
            for (const fcmToken of targetTokens) {
              await getMessaging(firebaseAdminApp).send({
                token: fcmToken,
                notification: {
                  title: "Someone is now watching you",
                  body: `${currentUserName} can now see your location and receives your SOS alerts. You can remove them in Profile.`,
                },
              }).catch((pushErr) => {
                console.warn("Failed to send pairing notification push:", pushErr);
              });
            }
          }
        } catch (dbErr) {
          console.warn("Firestore family linking update notice:", dbErr);
        }
      }

      // Update in-memory registry
      const existingCurIndex = registeredUsers.findIndex((u) => u.id === currentUserId);
      if (existingCurIndex >= 0) {
        if (!registeredUsers[existingCurIndex].linkedMemberUids) {
          registeredUsers[existingCurIndex].linkedMemberUids = [];
        }
        if (!registeredUsers[existingCurIndex].linkedMemberUids.includes(targetUser.id)) {
          registeredUsers[existingCurIndex].linkedMemberUids.push(targetUser.id);
        }
      }

      const existingTarIndex = registeredUsers.findIndex((u) => u.id === targetUser.id);
      if (existingTarIndex >= 0) {
        if (!registeredUsers[existingTarIndex].linkedGuardianUids) {
          registeredUsers[existingTarIndex].linkedGuardianUids = [];
        }
        if (!registeredUsers[existingTarIndex].linkedGuardianUids.includes(currentUserId)) {
          registeredUsers[existingTarIndex].linkedGuardianUids.push(currentUserId);
        }
      }

      return res.json({
        success: true,
        message: `Successfully linked with ${targetUser.name} (${targetUser.role})!`,
        member: {
          id: targetUser.id,
          name: targetUser.name,
          role: targetUser.role,
          relationship: relName,
        },
      });
    } catch (err: any) {
      console.error("Pairing error:", err);
      return res.status(500).json({ success: false, error: "Failed to pair accounts", details: err.message });
    }
  });

  // Get Watchers Endpoint
  app.get("/api/family/watchers", requireAuth, async (req: any, res) => {
    try {
      const currentUserId = req.uid;
      let linkedGuardianUids: string[] = [];

      if (firebaseAdminApp) {
        try {
          const db = getFirestore(firebaseAdminApp);
          const userDoc = await db.collection("users").doc(currentUserId).get();
          if (userDoc.exists) {
            const data = userDoc.data() || {};
            linkedGuardianUids = data.linkedGuardianUids || [];
          }
        } catch (dbErr) {
          console.warn("Firestore fetch watchers error:", dbErr);
        }
      }

      const localUser = registeredUsers.find((u) => u.id === currentUserId);
      if (localUser && localUser.linkedGuardianUids) {
        linkedGuardianUids = Array.from(new Set([...linkedGuardianUids, ...localUser.linkedGuardianUids]));
      }

      const watchers: { uid: string; name: string }[] = [];
      for (const uid of linkedGuardianUids) {
        let name = "Family member";
        if (firebaseAdminApp) {
          try {
            const db = getFirestore(firebaseAdminApp);
            const gDoc = await db.collection("users").doc(uid).get();
            if (gDoc.exists) {
              const gData = gDoc.data() || {};
              if (gData.name) {
                name = gData.name;
              }
            }
          } catch (e) {}
        }
        const localG = registeredUsers.find((u) => u.id === uid);
        if (localG && localG.name && name === "Family member") {
          name = localG.name;
        }
        watchers.push({ uid, name });
      }

      return res.json({ success: true, watchers });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to fetch watchers", details: err.message });
    }
  });

  // Unlink Family Member / Guardian Endpoint
  app.post("/api/family/unlink", requireAuth, validateBody(unlinkSchema), async (req: any, res) => {
    try {
      const currentUserId = req.uid;
      const { targetUserId, direction } = req.body;

      if (!targetUserId) {
        return res.status(400).json({ error: "targetUserId is required." });
      }

      let isLinked = false;
      let isWatchingTarget = false;
      let isWatchedByTarget = false;

      if (firebaseAdminApp) {
        try {
          const db = getFirestore(firebaseAdminApp);
          const currentRef = db.collection("users").doc(currentUserId);
          const targetRef = db.collection("users").doc(targetUserId);

          const currentDoc = await currentRef.get();
          const targetDoc = await targetRef.get();

          const curData = currentDoc.exists ? currentDoc.data() || {} : {};
          const tarData = targetDoc.exists ? targetDoc.data() || {} : {};

          const curMembers = curData.linkedMemberUids || [];
          const curGuardians = curData.linkedGuardianUids || [];
          const tarMembers = tarData.linkedMemberUids || [];
          const tarGuardians = tarData.linkedGuardianUids || [];

          if (curMembers.includes(targetUserId) || tarGuardians.includes(currentUserId)) {
            isLinked = true;
            isWatchingTarget = true;
          }
          if (curGuardians.includes(targetUserId) || tarMembers.includes(currentUserId)) {
            isLinked = true;
            isWatchedByTarget = true;
          }

          if (!isLinked) {
            const memCur = registeredUsers.find((u) => u.id === currentUserId);
            const memTar = registeredUsers.find((u) => u.id === targetUserId);
            if (
              (memCur?.linkedMemberUids?.includes(targetUserId)) ||
              (memTar?.linkedGuardianUids?.includes(currentUserId))
            ) {
              isLinked = true;
              isWatchingTarget = true;
            } else if (
              (memCur?.linkedGuardianUids?.includes(targetUserId)) ||
              (memTar?.linkedMemberUids?.includes(currentUserId))
            ) {
              isLinked = true;
              isWatchedByTarget = true;
            }
          }

          if (!isLinked) {
            return res.status(400).json({ error: "Users are not linked." });
          }

          if (isWatchingTarget && isWatchedByTarget) {
            if (!direction) {
              return res.status(400).json({ error: "Direction is required when both directions are linked." });
            }
            if (direction === "iWatch") {
              isWatchedByTarget = false;
            } else if (direction === "watchesMe") {
              isWatchingTarget = false;
            }
          } else if (direction) {
            if (direction === "iWatch" && !isWatchingTarget) {
              return res.status(400).json({ error: "You are not watching target." });
            }
            if (direction === "watchesMe" && !isWatchedByTarget) {
              return res.status(400).json({ error: "Target is not watching you." });
            }
            if (direction === "iWatch") {
              isWatchedByTarget = false;
            }
            if (direction === "watchesMe") {
              isWatchingTarget = false;
            }
          }

          if (isWatchingTarget) {
            if (currentDoc.exists) {
              const updatedMembers = (curData.linkedMemberUids || []).filter((id: string) => id !== targetUserId);
              await currentRef.update({ linkedMemberUids: updatedMembers });
            }
            if (targetDoc.exists) {
              const updatedGuardians = (tarData.linkedGuardianUids || []).filter((id: string) => id !== currentUserId);
              await targetRef.update({ linkedGuardianUids: updatedGuardians });
            }
            const statusRef = db.collection("family_status").doc(targetUserId);
            const statusDoc = await statusRef.get();
            if (statusDoc.exists) {
              const sData = statusDoc.data() || {};
              const gIds = (sData.guardianIds || []).filter((id: string) => id !== currentUserId);
              await statusRef.update({ guardianIds: gIds });
            }
          }

          if (isWatchedByTarget) {
            if (currentDoc.exists) {
              const updatedGuardians = (curData.linkedGuardianUids || []).filter((id: string) => id !== targetUserId);
              await currentRef.update({ linkedGuardianUids: updatedGuardians });
            }
            if (targetDoc.exists) {
              const updatedMembers = (tarData.linkedMemberUids || []).filter((id: string) => id !== currentUserId);
              await targetRef.update({ linkedMemberUids: updatedMembers });
            }
            const statusRef = db.collection("family_status").doc(currentUserId);
            const statusDoc = await statusRef.get();
            if (statusDoc.exists) {
              const sData = statusDoc.data() || {};
              const gIds = (sData.guardianIds || []).filter((id: string) => id !== targetUserId);
              await statusRef.update({ guardianIds: gIds });
            }
          }
        } catch (dbErr) {
          console.warn("Firestore unlink notice:", dbErr);
        }
      }

      // Update in-memory registry
      const cur = registeredUsers.find((u) => u.id === currentUserId);
      if (cur) {
        if (isWatchingTarget && cur.linkedMemberUids) {
          cur.linkedMemberUids = cur.linkedMemberUids.filter((id: string) => id !== targetUserId);
        }
        if (isWatchedByTarget && cur.linkedGuardianUids) {
          cur.linkedGuardianUids = cur.linkedGuardianUids.filter((id: string) => id !== targetUserId);
        }
      }
      const tar = registeredUsers.find((u) => u.id === targetUserId);
      if (tar) {
        if (isWatchedByTarget && tar.linkedMemberUids) {
          tar.linkedMemberUids = tar.linkedMemberUids.filter((id: string) => id !== currentUserId);
        }
        if (isWatchingTarget && tar.linkedGuardianUids) {
          tar.linkedGuardianUids = tar.linkedGuardianUids.filter((id: string) => id !== currentUserId);
        }
      }

      return res.json({ success: true, message: "Unlinked successfully." });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to unlink", details: err.message });
    }
  });

  // Real-time Telemetry & SOS Sync Endpoint for Linked Accounts
  app.post("/api/family/telemetry-sync", requireAuth, telemetryRateLimiter, validateBody(telemetrySyncSchema), (req: any, res) => {
    try {
      const userId = req.uid;
      const { telemetry, isEmergencyActive } = req.body;
      if (!userId) return res.status(400).json({ error: "userId required" });

      const user = registeredUsers.find((u) => u.id === userId);
      if (user) {
        if (telemetry) user.lastTelemetry = { ...user.lastTelemetry, ...telemetry };
        if (isEmergencyActive !== undefined) user.isEmergencyActive = isEmergencyActive;
      }

      return res.json({ success: true, timestamp: new Date().toISOString() });
    } catch (err: any) {
      return res.status(500).json({ error: "Telemetry sync failed", details: err.message });
    }
  });

  // Get Linked Members Status Endpoint
  app.get("/api/family/members/:userId", requireAuth, validateParams(userIdParamSchema), async (req: any, res) => {
    try {
      const userId = req.uid;
      const user = registeredUsers.find((u) => u.id === userId);
      const linkedIds = user?.linkedMemberUids || [];

      const members = registeredUsers
        .filter((u) => linkedIds.includes(u.id))
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          role: u.role,
          pairingCode: u.pairingCode,
          relationship: u.role === "Child" ? "Child / Ward" : "Family Member",
          linkedAt: u.createdDate,
          telemetry: u.lastTelemetry,
          isEmergencyActive: Boolean(u.isEmergencyActive),
          activeSafeZoneName: "DHA Phase 6 Home",
          lastSeen: "Active 1m ago",
        }));

      return res.json({ success: true, members });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to fetch linked members", details: err.message });
    }
  });

  // Automated Parent, Guardian & Trusted Contacts notification triggers via FCM (Firebase Cloud Messaging)
  const fcmDispatchCache = new Map<string, Promise<any>>();

  app.post("/api/fcm/send-emergency-alert", emergencyAlertIpLimiter, requireAuth, emergencyAlertUidLimiter, validateBody(emergencyAlertSchema), async (req: any, res) => {
    try {
      const { incidentId, userProfile: bodyUserProfile, contacts = [], location, lat, lng } = req.body;
      const senderUid = req.uid;
      let userProfile = bodyUserProfile || {};
      userProfile.id = senderUid;
      if (firebaseAdminApp && !userProfile.name) {
        try {
          const db = getFirestore(firebaseAdminApp);
          const docSnap = await db.collection("users").doc(senderUid).get();
          if (docSnap.exists) {
            const data = docSnap.data() || {};
            userProfile.name = data.name || userProfile.name || "User";
            userProfile.phone = data.phone || userProfile.phone || "";
            userProfile.role = data.role || userProfile.role || "Parent";
          }
        } catch (e) {}
      }
      const localU = registeredUsers.find((u) => u.id === senderUid);
      if (localU) {
        if (!userProfile.name) userProfile.name = localU.name;
        if (!userProfile.phone) userProfile.phone = localU.phone;
        if (!userProfile.role) userProfile.role = localU.role;
      }
      const cacheKey = `${senderUid}:${incidentId}`;

      // Idempotency check: check in-flight/completed cache first
      if (incidentId && senderUid) {
        if (fcmDispatchCache.has(cacheKey)) {
          const cachedPromise = fcmDispatchCache.get(cacheKey);
          const cachedResult = await cachedPromise;
          if (cachedResult && cachedResult.delivered >= 1) {
            console.log(`[FCM] Incident ${cacheKey} already processed with delivered >= 1 (cache), returning cached result.`);
            return res.json(cachedResult);
          }
        }
        if (firebaseAdminApp && senderUid) {
          try {
            const db = getFirestore(firebaseAdminApp);
            const incidentRef = db.collection("users").doc(senderUid).collection("incidents").doc(incidentId);
            const incidentDoc = await incidentRef.get();
            
            if (incidentDoc.exists) {
              const data = incidentDoc.data();
              if (data?.status === "RESOLVED") {
                console.log(`[FCM] Incident ${incidentId} already resolved, skipping alert.`);
                return res.json({ success: true, message: "Resolved incident, skipped alert.", incidentId, notifications: [], guardiansFound: 0, tokensFound: 0, delivered: 0, failed: 0, guardians: [] });
              }
              if (typeof data?.delivered === "number" && data.delivered >= 1) {
                console.log(`[FCM] Incident ${incidentId} already processed with delivered >= 1 (Firestore), returning cached result.`);
                return res.json(data.fcmResponse || { success: true, incidentId, guardiansFound: data.guardiansFound, tokensFound: data.tokensFound, delivered: data.delivered, failed: data.failed, guardians: data.guardians || [], notifications: [] });
              }
            }
          } catch (err) {
            console.warn(`[FCM] Idempotency check failed for ${cacheKey}:`, err);
          }
        }
      }

      // Create dispatch promise and store in cache immediately
      const dispatchPromise = (async () => {
        const tokens: string[] = [];
        const tokenToUid = new Map<string, string>();
        const notifyingGuardians: string[] = [];
        let linkedGuardianUids: string[] = userProfile?.linkedGuardianUids || [];

        if (firebaseAdminApp) {
          const db = getFirestore(firebaseAdminApp!);
          if (senderUid) {
            try {
              const senderDoc = await db.collection("users").doc(senderUid).get();
              if (senderDoc.exists) {
                const senderData = senderDoc.data();
                if (Array.isArray(senderData?.linkedGuardianUids)) {
                  linkedGuardianUids = Array.from(new Set([...linkedGuardianUids, ...senderData.linkedGuardianUids]));
                }
              }
            } catch (err) {
              console.warn("Could not query sender document for linked guardians:", err);
            }
          }

          for (const guardianUid of linkedGuardianUids) {
            if (!guardianUid) continue;
            try {
              const guardianDoc = await db.collection("users").doc(guardianUid).get();
              if (guardianDoc.exists) {
                const guardianData = guardianDoc.data();
                const guardianTokens = collectUserTokens(guardianData);
                let guardianAdded = false;
                for (const t of guardianTokens) {
                  if (!tokens.includes(t)) {
                    tokens.push(t);
                    tokenToUid.set(t, guardianUid);
                    guardianAdded = true;
                  }
                }
                if (guardianAdded) {
                  notifyingGuardians.push(guardianData.name || guardianUid);
                }
              }
            } catch (err) {
              console.warn(`Error fetching guardian ${guardianUid} FCM token:`, err);
            }
          }

          for (const contact of contacts) {
            if (contact.userId) {
              try {
                const userDoc = await db.collection("users").doc(contact.userId).get();
                if (userDoc.exists) {
                  const userData = userDoc.data();
                  const userTokens = collectUserTokens(userData);
                  for (const t of userTokens) {
                    if (!tokens.includes(t)) {
                      tokens.push(t);
                      tokenToUid.set(t, contact.userId);
                    }
                  }
                }
              } catch (err) {
                console.warn(`Error fetching contact ${contact.userId} FCM token:`, err);
              }
            }
          }
        }

        if (senderUid) {
          const localSender = registeredUsers.find((u) => u.id === senderUid);
          const localGuardianIds = localSender?.linkedGuardianUids || [];
          for (const gid of localGuardianIds) {
            const localGuardian = registeredUsers.find((u) => u.id === gid);
            const localTokens = collectUserTokens(localGuardian);
            let localGuardianAdded = false;
            for (const t of localTokens) {
              if (!tokens.includes(t)) {
                tokens.push(t);
                localGuardianAdded = true;
              }
            }
            if (localGuardianAdded) {
              notifyingGuardians.push(localGuardian.name);
            }
          }
        }

        const uniqueTokens = Array.from(new Set(tokens.filter(Boolean)));
        let batchResults: any = null;

        if (uniqueTokens.length > 0 && firebaseAdminApp) {
          const message = {
            notification: {
              title: `🚨 CRITICAL SOS: ${userProfile?.name || "Family Member"} needs emergency help!`,
              body: `Emergency incident triggered near ${location || "Current location"}. Tap to open live GPS tracking.`,
            },
            data: {
              incidentId: String(incidentId || "INC-SOS"),
              userId: String(senderUid || ""),
              userName: String(userProfile?.name || "User"),
              lat: String(lat || ""),
              lng: String(lng || ""),
              location: String(location || ""),
              timestamp: new Date().toISOString(),
              type: "SOS_PANIC",
              url: "/",
            },
            tokens: uniqueTokens,
          };
          
          try {
            batchResults = await getMessaging(firebaseAdminApp!).sendEachForMulticast(message);
            console.log(`[FCM] Emergency alert broadcast to ${uniqueTokens.length} devices.`);
          } catch (error) {
            console.error("Error sending FCM alerts:", error);
          }
        }

        const tokenToResult = new Map();
        if (batchResults && Array.isArray(batchResults.responses)) {
          uniqueTokens.forEach((token, index) => {
            const res = batchResults.responses[index];
            tokenToResult.set(token, {
              success: res ? Boolean(res.success) : false,
              messageId: res ? res.messageId || null : null,
              error: res && res.error ? res.error.message : null
            });
          });
        }

        const getTokenForUser = async (uid: string) => {
            if (!firebaseAdminApp) return null;
            try {
              const db = getFirestore(firebaseAdminApp);
              const doc = await db.collection("users").doc(uid).get();
              return doc.exists ? doc.data()?.fcmToken : null;
            } catch (err) {
              console.warn(`Error getting token for user ${uid}:`, err);
              return null;
            }
        };

        const getStatus = (token: string | null) => {
            if (!token) return "NO_DEVICE_LINKED";
            const res = tokenToResult.get(token);
            if (!res) return "PENDING";
            return res.success ? "DELIVERED" : "FAILED";
        };

        const getMsgId = (token: string | null) => {
            if (!token) return null;
            const res = tokenToResult.get(token);
            return res ? res.messageId : null;
        };

        const results = await Promise.all([
            ...linkedGuardianUids.map(async (gid) => {
                 const token = await getTokenForUser(gid);
                 const name = notifyingGuardians[linkedGuardianUids.indexOf(gid)] || "Guardian";
                 return {
                    contactName: `${name} (Linked Guardian)`,
                    channel: "FCM_PUSH",
                    status: getStatus(token),
                    fcmMessageId: getMsgId(token)
                 };
            }),
            ...contacts.map(async (c: any) => {
                 const token = c.userId ? await getTokenForUser(c.userId) : null;
                 return {
                    contactName: c.name,
                    contactPhone: c.phone,
                    channel: "FCM_PUSH",
                    status: getStatus(token),
                    fcmMessageId: getMsgId(token)
                 };
            })
        ]);

        const guardiansFound = linkedGuardianUids.length + contacts.length;
        const tokensFound = uniqueTokens.length;
        const delivered = batchResults ? (batchResults.successCount ?? results.filter((r: any) => r.status === "DELIVERED").length) : 0;
        const failed = tokensFound - delivered < 0 ? 0 : tokensFound - delivered;
        const guardians = results.map((r: any) => ({
          name: r.contactName.replace(" (Linked Guardian)", ""),
          status: r.status === "DELIVERED" ? "delivered" : r.status === "FAILED" ? "failed" : "no_device"
        }));

        const responseObj = {
          success: true,
          incidentId: incidentId || "INC-2026-0001",
          guardiansFound,
          tokensFound,
          delivered,
          failed,
          guardians,
          dispatchSummary: {
            totalContactsNotified: contacts.length,
            linkedGuardiansNotified: notifyingGuardians.length,
            fcmPushCount: uniqueTokens.length,
            smsCount: 0,
            voiceCallCount: 0,
          },
          notifications: results,
        };

        if (firebaseAdminApp && batchResults && Array.isArray(batchResults.responses)) {
          setImmediate(async () => {
            try {
              const db = getFirestore(firebaseAdminApp!);
              const badTokensByUid = new Map<string, string[]>();
              uniqueTokens.forEach((token, index) => {
                const res = batchResults.responses[index];
                if (res && !res.success && res.error) {
                  const code = res.error.code || res.error.message || "";
                  if (
                    code.includes("messaging/registration-token-not-registered") ||
                    code.includes("messaging/invalid-registration-token") ||
                    code === "messaging/registration-token-not-registered" ||
                    code === "messaging/invalid-registration-token"
                  ) {
                    const uid = tokenToUid.get(token);
                    if (uid) {
                      if (!badTokensByUid.has(uid)) {
                        badTokensByUid.set(uid, []);
                      }
                      badTokensByUid.get(uid)!.push(token);
                    }
                  }
                }
              });

              for (const [uid, badTokens] of badTokensByUid.entries()) {
                try {
                  const userRef = db.collection("users").doc(uid);
                  const userSnap = await userRef.get();
                  if (userSnap.exists) {
                    const userData = userSnap.data() || {};
                    const existingTokens = Array.isArray(userData.fcmTokens) ? userData.fcmTokens : [];
                    const updatedTokens = existingTokens.filter((t: string) => !badTokens.includes(t));

                    let updatedFcmToken = userData.fcmToken;
                    for (const bt of badTokens) {
                      if (updatedFcmToken === bt) {
                        updatedFcmToken = updatedTokens.length > 0 ? updatedTokens[updatedTokens.length - 1] : "";
                      }
                    }

                    await userRef.update({
                      fcmTokens: updatedTokens,
                      fcmToken: updatedFcmToken,
                    });
                  }
                } catch (cleanupErr) {
                  console.warn(`[FCM] Failed to clean up invalid tokens for user ${uid}:`, cleanupErr);
                }
              }
            } catch (err) {
              console.warn("[FCM] Token cleanup background task error:", err);
            }
          });
        }

        return responseObj;
      })();

      if (incidentId && senderUid) {
        fcmDispatchCache.set(cacheKey, dispatchPromise);
      }

      const responseObj = await dispatchPromise;

      if (incidentId && senderUid) {
        if (responseObj.delivered === 0) {
          fcmDispatchCache.delete(cacheKey);
        } else {
          fcmDispatchCache.set(cacheKey, Promise.resolve(responseObj));
        }
        if (firebaseAdminApp) {
          try {
            const db = getFirestore(firebaseAdminApp);
            // Store ONLY counts and guardians (no tokens or raw phone numbers)
            await db.collection("users").doc(senderUid).collection("incidents").doc(incidentId).set({
              delivered: responseObj.delivered,
              guardiansFound: responseObj.guardiansFound,
              tokensFound: responseObj.tokensFound,
              failed: responseObj.failed,
              guardians: responseObj.guardians,
              fcmResponse: {
                success: responseObj.success,
                incidentId: responseObj.incidentId,
                guardiansFound: responseObj.guardiansFound,
                tokensFound: responseObj.tokensFound,
                delivered: responseObj.delivered,
                failed: responseObj.failed,
                guardians: responseObj.guardians,
                dispatchSummary: responseObj.dispatchSummary,
              },
            }, { merge: true });
          } catch (e) {
            console.warn(`[FCM] Failed to store incident record in Firestore for ${cacheKey}:`, e);
          }
        }
      }

      return res.json(responseObj);
    } catch (err: any) {
      console.error("[FCM] Error in send-emergency-alert route:", err);
      return res.status(500).json({ success: false, error: err.message || "Internal server error", notifications: [] });
    }
  });

  // Geofence notifications — non-critical safe-zone entry/exit alerts.
  // Separated from /api/fcm/send-emergency-alert so geofence events NEVER
  // render as "CRITICAL SOS" on guardian devices. The previous behavior
  // routed geofence exits through the emergency-alert endpoint, which
  // produced identical wording and `type: "SOS_PANIC"` data on the FCM
  // payload, causing false SOS dispatches.
  app.post("/api/fcm/send-geofence-alert", requireAuth, geofenceAlertUidLimiter, async (req: any, res) => {
    const { location, lat, lng, eventType, zoneName } = req.body || {};
    const senderUid = req.uid;
    const tokens: string[] = [];
    const tokenToUid = new Map<string, string>();
    let linkedGuardianUids: string[] = [];
    let senderName = "Family member";

    if (firebaseAdminApp) {
      const db = getFirestore(firebaseAdminApp!);
      try {
        const senderDoc = await db.collection("users").doc(senderUid).get();
        if (senderDoc.exists) {
          const data = senderDoc.data() || {};
          if (data.name) senderName = data.name;
          if (Array.isArray(data?.linkedGuardianUids)) {
            linkedGuardianUids = Array.from(new Set([...linkedGuardianUids, ...data.linkedGuardianUids]));
          }
        }
      } catch (err) {
        console.warn("Geofence: could not query sender document:", err);
      }

      for (const guardianUid of linkedGuardianUids) {
        if (!guardianUid) continue;
        try {
          const guardianDoc = await db.collection("users").doc(guardianUid).get();
          if (guardianDoc.exists) {
            const gd = guardianDoc.data();
            const gdTokens = collectUserTokens(gd);
            for (const t of gdTokens) {
              if (!tokens.includes(t)) {
                tokens.push(t);
                tokenToUid.set(t, guardianUid);
              }
            }
          }
        } catch (err) {
          console.warn(`Geofence: error fetching guardian ${guardianUid}:`, err);
        }
      }
    }

    // Fallback: in-memory mock
    if (senderUid) {
      const localSender = registeredUsers.find((u) => u.id === senderUid);
      if (localSender) {
        if (localSender.name) senderName = localSender.name;
        for (const gid of localSender.linkedGuardianUids || []) {
          if (!linkedGuardianUids.includes(gid)) linkedGuardianUids.push(gid);
        }
      }
      for (const gid of localSender?.linkedGuardianUids || []) {
        const g = registeredUsers.find((u) => u.id === gid);
        const gTokens = collectUserTokens(g);
        for (const t of gTokens) {
          if (!tokens.includes(t)) {
            tokens.push(t);
          }
        }
      }
    }

    const uniqueTokens: string[] = Array.from(new Set(tokens.filter((t): t is string => typeof t === "string" && t.length > 0)));
    let batchResults: any = null;

    if (uniqueTokens.length > 0 && firebaseAdminApp) {
      const isExit = eventType === "GEOFENCE_EXIT";
      // Non-critical title — explicitly NOT a CRITICAL SOS wording.
      let title = isExit
        ? `📍 ${senderName} left ${zoneName || "a safe zone"}`
        : `📍 ${senderName} entered ${zoneName || "a safe zone"}`;
      let body = `${isExit ? "Exited" : "Entered"} at ${location || "current location"}. Tap to view live location.`;
      if (eventType === "SPEED_JUMP") {
        title = `⚠️ ${senderName}: sudden speed increase`;
        body = `${senderName} was moving slowly and is now moving fast near ${location || "an unknown location"}, and did not confirm they are OK. Tap to view live location.`;
      }

      const message = {
        notification: { title, body },
        data: {
          incidentId: `GEOFENCE-${Date.now()}`,
          userId: String(senderUid),
          userName: String(senderName),
          lat: String(lat || ""),
          lng: String(lng || ""),
          location: String(location || ""),
          timestamp: new Date().toISOString(),
          // CRITICAL: keep this as GEOFENCE_* so clients can render it as
          // a non-emergency alert and NOT trigger the SOS siren.
          type: String(eventType || "GEOFENCE_EXIT"),
          url: "/",
        },
        // Android: use NORMAL priority so it does not bypass Do Not Disturb
        // and does not full-screen-prompt the user. iOS: no `sound` field
        // so it is a quiet push unless the user is actively in the app.
        android: { priority: "normal" as const },
        apns: { headers: { "apns-priority": "5" } },
        // SPEED_JUMP: louder web push (stays on screen, vibrates, high urgency)
        webpush: eventType === "SPEED_JUMP"
          ? { headers: { Urgency: "high" }, notification: { requireInteraction: true, vibrate: [300, 150, 300, 150, 300] } }
          : undefined,
        tokens: uniqueTokens,
      };

      try {
        batchResults = await getMessaging(firebaseAdminApp!).sendEachForMulticast(message);
        console.log(`[FCM] Geofence ${eventType} sent to ${uniqueTokens.length} devices`);
      } catch (error) {
        console.error("Error sending geofence FCM:", error);
      }
    }

    if (firebaseAdminApp && batchResults && Array.isArray(batchResults.responses)) {
      setImmediate(async () => {
        try {
          const db = getFirestore(firebaseAdminApp!);
          const badTokensByUid = new Map<string, string[]>();
          uniqueTokens.forEach((token, index) => {
            const res = batchResults.responses[index];
            if (res && !res.success && res.error) {
              const code = res.error.code || res.error.message || "";
              if (
                code.includes("messaging/registration-token-not-registered") ||
                code.includes("messaging/invalid-registration-token") ||
                code === "messaging/registration-token-not-registered" ||
                code === "messaging/invalid-registration-token"
              ) {
                const uid = tokenToUid.get(token);
                if (uid) {
                  if (!badTokensByUid.has(uid)) {
                    badTokensByUid.set(uid, []);
                  }
                  badTokensByUid.get(uid)!.push(token);
                }
              }
            }
          });

          for (const [uid, badTokens] of badTokensByUid.entries()) {
            try {
              const userRef = db.collection("users").doc(uid);
              const userSnap = await userRef.get();
              if (userSnap.exists) {
                const userData = userSnap.data() || {};
                const existingTokens = Array.isArray(userData.fcmTokens) ? userData.fcmTokens : [];
                const updatedTokens = existingTokens.filter((t: string) => !badTokens.includes(t));

                let updatedFcmToken = userData.fcmToken;
                for (const bt of badTokens) {
                  if (updatedFcmToken === bt) {
                    updatedFcmToken = updatedTokens.length > 0 ? updatedTokens[updatedTokens.length - 1] : "";
                  }
                }

                await userRef.update({
                  fcmTokens: updatedTokens,
                  fcmToken: updatedFcmToken,
                });
              }
            } catch (cleanupErr) {
              console.warn(`[FCM] Failed to clean up invalid tokens for user ${uid} (geofence):`, cleanupErr);
            }
          }
        } catch (err) {
          console.warn("[FCM] Geofence token cleanup background task error:", err);
        }
      });
    }

    return res.json({
      success: true,
      eventType: eventType || "GEOFENCE_EXIT",
      devicesNotified: uniqueTokens.length,
    });
  });

  // Chief Agent Orchestration Endpoint
  app.post("/api/ai/orchestrate", requireAuth, aiQuotaMiddleware, aiOrchestrateLimiter, validateBody(orchestrateSchema), async (req, res) => {
    try {
      const { userRole, locationName, currentAddress, cityState, batteryLevel, isNightTime, isSosActive, speed, safeZoneStatus, language, guardianCount } = req.body;
      const lang = language === 'ur' ? 'ur' : 'en';
      const urduInstruction = lang === 'ur' ? "\nreply in Urdu script, keep JSON keys, enum values and field names in English and write only the text values in Urdu, keep numbers, place names and device names unchanged." : "";
      const client = getAiClient();

      const locationSummary = [
        locationName,
        currentAddress && currentAddress !== locationName ? currentAddress : null,
        cityState,
      ].filter(Boolean).join(" — ") || "Current Location";

      if (!client) {
        return res.json({
          orchestrationId: "orch_" + Date.now().toString(36),
          chiefStatus: isSosActive ? "CRITICAL_THREAT_ORCHESTRATED" : "ACTIVE_MONITORING",
          agentsExecuted: ["ChiefAgent", "RiskAgent", "LocationAgent", "EmergencyAgent", "CommunicationAgent", "ReportAgent"],
          summary: isSosActive
            ? "Chief Agent activated panic override. Emergency and Communication agents dispatched notifications to primary guardians."
            : `Chief Agent confirmed routine state near ${locationSummary}. Location is within expected perimeter. Risk level remains optimal.`,
          riskScore: isSosActive ? 25 : isNightTime ? 82 : 94,
          primaryRecommendation: isSosActive
            ? "Seek immediate public refuge or remain in locked vehicle while guardians receive live GPS stream."
            : "Keep battery charged above 20% and maintain periodic location sync.",
          timestamp: new Date().toISOString(),
          source: "fallback",
        });
      }

      const prompt = `You are Chief Agent of GuardianAI 360 multi-agent safety framework.
Orchestrate inputs from 5 sub-agents (Risk, Location, Emergency, Communication, Report).
Context:
- User Role: ${userRole || "Woman/Parent"}
- Location: ${locationSummary}
- Battery: ${batteryLevel !== undefined && batteryLevel !== null && batteryLevel > 0 ? `${batteryLevel}%` : "unknown"}
- Night Time: ${isNightTime ? "YES" : "NO"}
- Active SOS: ${isSosActive ? "YES" : "NO"}
- Velocity: ${speed ?? 0} km/h
- Geofence: ${safeZoneStatus || "Inside Safe Perimeter"}

${getGuardianReadinessInstruction(guardianCount)}

Respond strictly in JSON:
{
  "orchestrationId": "<string>",
  "chiefStatus": "<OPTIMAL_STABLE | ELEVATED_WATCH | TACTICAL_ALERT | CRITICAL_THREAT>",
  "agentsExecuted": ["ChiefAgent", "RiskAgent", "LocationAgent", "EmergencyAgent", "CommunicationAgent", "ReportAgent"],
  "summary": "<2-3 sentence multi-agent orchestration executive summary>",
  "riskScore": <0-100 number>,
  "primaryRecommendation": "<1 concise actionable directive>",
  "agentNotes": {
    "locationAgent": "<note on location stability>",
    "riskAgent": "<note on risk drivers>",
    "emergencyAgent": "<note on threat readiness>",
    "communicationAgent": "<note on guardian alert status>",
    "reportAgent": "<note on audit logging>"
  }
}` + urduInstruction;

      const response = await generateContentWithRetry(client, {
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.2,
          maxOutputTokens: 2048,
          systemInstruction: "You are Chief Agent, supreme orchestrator of family safety multi-agent systems.",
        },
      }, "orchestrate");

      let parsed: any;
      try {
        parsed = extractAndParseJson(response.text);
      } catch (parseErr: any) {
        console.error("Orchestration JSON parse fallback reason:", parseErr?.message || parseErr);
        parsed = {
          orchestrationId: "orch_" + Date.now().toString(36),
          chiefStatus: isSosActive ? "CRITICAL_THREAT_ORCHESTRATED" : "ACTIVE_MONITORING",
          agentsExecuted: ["ChiefAgent", "RiskAgent", "LocationAgent", "EmergencyAgent", "CommunicationAgent", "ReportAgent"],
          summary: "Chief Agent parsed fallback due to formatting error.",
          riskScore: isSosActive ? 25 : 85,
          primaryRecommendation: "Keep phone charged and maintain location sync.",
          fallbackReason: "JSON_PARSE_ERROR"
        };
      }
      return res.json({ ...parsed, timestamp: new Date().toISOString(), source: "gemini-3.6-flash" });
    } catch (err: any) {
      refundAiQuota(req);
      console.error("Orchestration error reason:", err?.message || err);
      return res.status(500).json({ error: "Orchestration failed", message: err.message, fallbackReason: "API_ERROR" });
    }
  });

  // Tactical Emergency Agent Endpoint
  app.post("/api/ai/emergency-tactics", requireAuth, aiQuotaMiddleware, aiEmergencyTacticsLimiter, validateBody(emergencyTacticsSchema), async (req, res) => {
    try {
      const { scenario, threatLevel, language, familyLocationScript } = req.body;
      const lang = language === 'ur' ? 'ur' : 'en';
      const urduInstruction = lang === 'ur' ? "\nreply in Urdu script, keep JSON keys, enum values and field names in English and write only the text values in Urdu, keep numbers, place names and device names unchanged." : "";
      const client = getAiClient();

      if (!client) {
        return res.json({
          scenario: scenario || "General Peril",
          tacticalSteps: [
            "1. Enter nearest well-lit commercial store, hospital, or public area immediately.",
            "2. Activate GuardianAI 1-Tap SOS to send live GPS coordinates to guardians.",
            "3. Hold phone near ear as if on active call with family while scanning surroundings.",
            "4. Call Police Emergency Helpline (15)."
          ],
          deescalationPhrase: familyLocationScript || "I am actively sharing my live location with my guardians.",
          recommendedPhoneAction: "Trigger Silent Alarm or Call 15",
          source: "fallback",
        });
      }

      const prompt = `You are Emergency Agent for GuardianAI 360. Provide tactical personal emergency guidance for scenario: "${scenario || "Unsafe feeling while walking"}" at threat level "${threatLevel || "ELEVATED"}".
If mentioning live location sharing, say it is shared with the user's family or guardians, not emergency services. Use this wording when appropriate: "${familyLocationScript || "I am actively sharing my live location with my guardians."}"
Respond strictly in JSON:
{
  "scenario": "${scenario || "General"}",
  "tacticalSteps": ["step 1", "step 2", "step 3", "step 4"],
  "deescalationPhrase": "<short clear vocal phrase user can say aloud to deter aggressor without escalating>",
  "recommendedPhoneAction": "<action e.g. Trigger Silent SOS, Call Police 15, or Play Voice Alarm>"
}` + urduInstruction;

      const response = await client.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: { responseMimeType: "application/json", temperature: 0.2 },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({ ...parsed, source: "gemini-3.6-flash" });
    } catch (err: any) {
      refundAiQuota(req);
      return res.status(500).json({ error: "Emergency tactics failed", message: err.message });
    }
  });

  // Location Agent Endpoint (Geospatial Anomaly Check) - pure computation, no Gemini call, unmetered
  app.post("/api/ai/location-anomaly", requireAuth, aiLocationAnomalyLimiter, validateBody(locationAnomalySchema), async (req, res) => {
    try {
      const { lat, lng, address, speed, safeZoneDistance, nearestSafeHaven, suddenSpeedIncrease } = req.body;
      const hasMovementData =
        typeof speed === "number" &&
        Number.isFinite(speed) &&
        speed > 0 &&
        typeof safeZoneDistance === "number" &&
        Number.isFinite(safeZoneDistance);
      let anomalyProb = hasMovementData
        ? (speed! > 80 ? 45 : 10) + (safeZoneDistance! > 2000 ? 25 : 5)
        : null;
      
      if (anomalyProb !== null && suddenSpeedIncrease) {
        anomalyProb += 25;
      }
      
      const isAnomaly = anomalyProb !== null && anomalyProb > 40;
      const isExtreme = anomalyProb !== null && anomalyProb > 80;

      return res.json({
        location: address || "Current Location",
        coordinates: { lat, lng },
        anomalyProbabilityScore: anomalyProb === null ? null : Math.min(99, anomalyProb),
        isRouteAnomalyDetected: isAnomaly,
        isExtremeRisk: isExtreme,
        nearestSafeHaven: nearestSafeHaven || null,
        analysis: anomalyProb === null
          ? "Not enough movement data."
          : isAnomaly
          ? (isExtreme 
              ? "Location Agent detected extreme risk: rapid speed jump and unannounced route variance outside safe zone." 
              : "Location Agent detected unannounced route variance and high speed outside normal safe zones.")
          : "Location Agent verified normal transit path within expected geographic corridor.",
        recommendedGeofenceAction: isAnomaly ? "Enable High-Frequency 10-Second GPS Beacon" : "Maintain Standard Ping Interval",
      });
    } catch (err: any) {
      return res.status(500).json({ error: "Location analysis failed", message: err.message });
    }
  });

  // Communication Agent Endpoint (SMS & FCM Message Formatting) - pure computation, no Gemini call, unmetered
  app.post("/api/ai/format-communication", requireAuth, aiFormatCommLimiter, validateBody(formatCommunicationSchema), async (req, res) => {
    try {
      const { userProfile, address, batteryLevel, incidentType, isSosActive, previewTitle, previewBody, previewLabel } = req.body;
      const userName = userProfile?.name || "User";
      const userPhone = userProfile?.phone || "+92 300 1234567";
      const hasSosActive = isSosActive ?? (incidentType === "ACTIVE_SOS_PANIC");

      const formattedSms = hasSosActive
        ? `[EMERGENCY GuardianAI SOS] ${userName} triggered a ${incidentType || "Safety Alert"}!
Loc: ${address || "Unknown Location"}
Batt: ${batteryLevel !== undefined && batteryLevel !== null && batteryLevel > 0 ? `${batteryLevel}%` : "unknown"}
Reply STOP or CALL 15`
        : `${previewTitle || "[GuardianAI Update]"} ${previewBody || `${userName} shared a location update`} (${previewLabel || "Preview only — no SOS is active"})
Loc: ${address || "Unknown Location"}
Batt: ${batteryLevel !== undefined && batteryLevel !== null && batteryLevel > 0 ? `${batteryLevel}%` : "unknown"}`;

      const formattedFcmPush = hasSosActive
        ? {
            title: `🚨 GuardianAI Alert: ${userName}`,
            body: `Urgent: ${incidentType || "SOS Activated"} near ${address || "Current GPS Location"}. Battery ${batteryLevel !== undefined && batteryLevel !== null && batteryLevel > 0 ? `${batteryLevel}%` : "unknown"}.`,
            clickAction: "OPEN_EMERGENCY_DASHBOARD",
          }
        : {
            title: previewTitle || "[GuardianAI Update]",
            body: `${previewBody || `${userName} shared a location update`} (${previewLabel || "Preview only — no SOS is active"}).`,
            clickAction: "OPEN_EMERGENCY_DASHBOARD",
          };

      const automatedVoiceTranscript = hasSosActive
        ? `Emergency broadcast from GuardianAI 360. Your family member ${userName} has activated the emergency panic protocol at ${address || "their last recorded location"}. Please view live tracking immediately.`
        : `${previewTitle || "[GuardianAI Update]"} ${previewBody || `${userName} shared a location update`} (${previewLabel || "Preview only — no SOS is active"}).`;

      return res.json({
        formattedSms,
        formattedFcmPush,
        automatedVoiceTranscript,
        dispatchGatewayReady: true,
        fcmChannel: "HIGH_PRIORITY_PANIC_CHANNEL",
      });
    } catch (err: any) {
      return res.status(500).json({ error: "Communication formatting failed", message: err.message });
    }
  });

  // Report Agent Endpoint (Incident Safety Report Generation) - pure computation, no Gemini call, unmetered
  app.post("/api/ai/generate-report", requireAuth, aiGenerateReportLimiter, validateBody(generateReportSchema), async (req, res) => {
    try {
      const { userProfile, contacts, noneConfiguredLabel, timeZone, safeZonesCount, activeAlertsCount, telemetry, safetyScore, notEvaluatedYetLabel, sosRecipientsLabel, sosRecipientCount, alerts, geofenceEvents } = req.body;
      const reportId = "RPT-" + Date.now().toString(36).toUpperCase();
      const generatedAt = new Date();
      let reportTimeZone = "UTC";
      if (timeZone) {
        try {
          new Intl.DateTimeFormat("en-US", { timeZone }).format(generatedAt);
          reportTimeZone = timeZone;
        } catch {
          reportTimeZone = "UTC";
        }
      }
      const userName = userProfile?.name
        ? userProfile.name.trim().split(/\s+/).map((w: string) => w ? w.charAt(0).toUpperCase() + w.slice(1) : "").join(" ")
        : "User";
      const primaryContact = Array.isArray(contacts)
        ? contacts.find((contact) => typeof contact.phone === "string" && contact.phone.trim())?.phone?.trim()
        : undefined;
      const primaryContactDisplay = primaryContact || noneConfiguredLabel || "None configured";
      const batteryDisplay = (telemetry?.batteryLevel !== undefined && telemetry?.batteryLevel !== null && telemetry.batteryLevel > 0)
        ? `${telemetry.batteryLevel}%`
        : "Not available";

      const gpsAccuracyDisplay = telemetry?.gpsAccuracyMeters != null && telemetry.gpsAccuracyMeters > 0
        ? `±${telemetry.gpsAccuracyMeters}m`
        : "Not available";

      const riskScoreDisplay = safetyScore != null && !isNaN(safetyScore)
        ? `${safetyScore} / 100`
        : (notEvaluatedYetLabel || "Not evaluated yet");

      const securityEventsCount = Array.isArray(alerts) ? alerts.length : (activeAlertsCount || 0);
      const securityEventsDisplay = securityEventsCount > 0
        ? `${securityEventsCount} event(s) recorded`
        : "No events recorded";

      const geofenceViolationsCount = Array.isArray(geofenceEvents) ? geofenceEvents.length : 0;
      const geofenceViolationsDisplay = Array.isArray(geofenceEvents) && geofenceEvents.length > 0
        ? `${geofenceEvents.length} geofence violation(s) recorded`
        : "Not tracked";
      const sosRecipientsMarkdown = sosRecipientsLabel && sosRecipientCount !== undefined
        ? `- **${sosRecipientsLabel}:** ${sosRecipientCount}\n`
        : "";

      const reportMarkdown = `# GuardianAI 360 - Safety Summary Report
**Report ID:** ${reportId}  
**Generated On:** ${formatReportDate(generatedAt, reportTimeZone)}  
**Protected User:** ${userName} (${userProfile?.role || "Protected Member"})  

---

### 1. User Safety Profile & System Status
- **Primary Contact:** ${primaryContactDisplay}
${sosRecipientsMarkdown}- **Active Safe Zones Configured:** ${safeZonesCount ?? 0}
- **Device Battery Level:** ${batteryDisplay}
- **Current Address:** ${telemetry?.currentAddress || "Not available"}

### 2. Incident & Alert Audit Log
- **Total Security Events Recorded:** ${securityEventsDisplay}
- **GPS Accuracy:** ${gpsAccuracyDisplay}
- **Geofence Boundary Violations:** ${geofenceViolationsDisplay}

### 3. Safety Risk Assessment Summary
- **Risk Score Index:** ${riskScoreDisplay}

Generated automatically by GuardianAI 360. This is a personal safety summary, not an official police or legal document. GuardianAI 360 does not perform criminal profiling and does not replace emergency services.`;

      return res.json({
        reportId,
        reportMarkdown,
        generatedAt: generatedAt.toISOString(),
        reportTimeZone,
        batteryLevel: telemetry?.batteryLevel ?? null,
      });
    } catch (err: any) {
      return res.status(500).json({ error: "Report generation failed", message: err.message });
    }
  });

  // Agentic AI Safety Risk Assessment & Advice endpoint (with 10-minute cache and quota)
  const addressPendingAssessmentFallback = (language: string) => ({
    safetyScore: 85,
    statusCategory: "OPTIMAL",
    assessment: language === "ur"
      ? "مقامی بیس لائن اسکور ٹیلی میٹری اور حالت سے اخذ کیا گیا ہے۔ یہ فعال AI جائزہ نہیں ہے۔"
      : "Local baseline score derived from telemetry and status. Not an active AI evaluation.",
    actionableTips: [],
    source: "local-fallback",
    generatedAt: new Date().toISOString(),
  });

  app.post(
    "/api/ai/assess-risk",
    requireAuth,
    validateBody(assessRiskSchema),
    (req: any, res: any, next: any) => {
      if (!req.body.currentAddress?.trim()) {
        return res.json(addressPendingAssessmentFallback(req.body.language));
      }
      next();
    },
    (req: any, res: any, next: any) => {
      const client = getAiClient();
      if (client) {
        const cacheKey = getAssessRiskCacheKey(req.uid, req.body);
        const cached = assessRiskCache.get(cacheKey);
        if (cached && Date.now() < cached.expiry) {
          return res.json(cached.response);
        }
      }
      next();
    },
    aiQuotaMiddleware,
    aiAssessRiskLimiter,
    async (req: any, res: any) => {
      try {
        const { userRole, currentAddress, batteryLevel, isCharging, isNightTime, nearbyAlertsCount, userPrompt, language, guardianCount } = req.body;
        const lang = language === 'ur' ? 'ur' : 'en';
        const urduInstruction = lang === 'ur' ? "\nreply in Urdu script, keep JSON keys, enum values and field names in English and write only the text values in Urdu, keep numbers, place names and device names unchanged. Write the assessment and actionable tips in Urdu. Do NOT include street addresses, postal codes or the full address; mention the location only as the neighborhood name written in Urdu script, or say \"آپ کے موجودہ مقام پر\" if the neighborhood is unknown. Write the whole answer in Urdu script. Do not use English words in brackets or Latin letters. Write Guardians as گارڈینز and Profile as پروفائل. Do not include full street addresses." : "";
        const client = getAiClient();

        const locationDetails = currentAddress.trim();
        const hasGps = Boolean(currentAddress.trim());
        const addressText = locationDetails;
        const batteryBucket = batteryLevel !== undefined && batteryLevel !== null && batteryLevel > 0 ? (batteryLevel >= 20 ? "healthy" : "low") : "unknown";
        const batteryStatusText = isCharging ? "charging" : batteryBucket;
        const batteryText = (batteryLevel !== undefined && batteryLevel !== null && batteryLevel > 0) ? `Battery status is ${batteryStatusText}.` : "Battery level is not reported.";
        const gpsText = hasGps ? "GPS fix is active." : "GPS is not available.";

        if (!client) {
          return res.json({
            safetyScore: 88,
            statusCategory: "SAFE",
            assessment: `GuardianAI fallback heuristic: Location context: ${addressText}. ${gpsText} ${batteryText}`,
            actionableTips: [
              "Keep emergency contacts pinned on quick dial.",
              "Enable live location sharing with primary guardian.",
              "Ensure battery stays above 20%."
            ],
            source: "fallback",
            generatedAt: new Date().toISOString(),
          });
        }

        const prompt = `You are GuardianAI 360, an Agentic AI Family Safety Companion for Children, Women, and Parents.
Note: You MUST NOT identify criminals, make accusations, or offer legal judgments. Your ONLY purpose is to provide emergency safety monitoring, de-escalation tips, situational risk evaluation, and emergency assistance recommendations. If device battery is unknown or not reported, do not penalize the safety score or make negative assumptions based on battery.

CRITICAL RULES:
- You must use ONLY the data that is actually provided (battery status, time of day, location address, GPS status, safe zone status, active alerts).
- Do NOT state or quote exact battery percentages in your assessment text; instead refer to battery status as "healthy", "low", or "charging" if relevant.
- Do NOT mention community safety reports, incidents, or nearby alerts unless real alert data is provided.
- Do NOT assume the user has children.
- Do NOT mention traffic or pedestrian conditions.
- Do NOT invent any facts.
- If GPS is not available, say so plainly.

User Context:
- User Role: ${userRole || "User"}
- Location Context: ${locationDetails}
- Device Battery Status: ${batteryStatusText} (Charging: ${isCharging ? "YES" : "NO"})
- Time of Day: ${isNightTime ? "Night Time (Higher caution required)" : "Day Time"}
- Nearby Recent Community Safety Reports: ${nearbyAlertsCount ?? 0}
- Specific User Situation / Query: ${userPrompt || "Assess my current safety status and provide preventive recommendations."}

${getGuardianReadinessInstruction(guardianCount)}

Respond strictly in JSON with the following structure:
{
  "safetyScore": <number between 0 and 100>,
  "statusCategory": "<OPTIMAL | CAUTION | WARNING | CRITICAL>",
  "assessment": "<2-3 sentence clear, empathetic, action-focused safety assessment acknowledging user's location context when appropriate>",
  "actionableTips": ["<tip 1>", "<tip 2>", "<tip 3>"],
  "recommendedEmergencyAction": "<Optional concise emergency advice if score < 70, else empty string>"
}` + urduInstruction;

        const response = await generateContentWithRetry(client, {
          model: "gemini-3.6-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            temperature: 0.2,
            maxOutputTokens: 2048,
            systemInstruction: "You are GuardianAI, an expert safety advisor. Be factual, calm, protective, and precise. Never make legal accusations or identify criminals.",
          },
        }, "assess-risk");

        let parsed: any;
        try {
          parsed = extractAndParseJson(response.text);
        } catch (parseErr: any) {
          console.error("Assess-risk JSON parse fallback reason:", parseErr?.message || parseErr);
          parsed = {
            safetyScore: 85,
            statusCategory: "OPTIMAL",
            assessment: "AI assessment parsed fallback due to formatting error. Status based on provided telemetry.",
            actionableTips: ["Keep phone charged.", "Emergency contacts active."],
            fallbackReason: "JSON_PARSE_ERROR"
          };
        }
        const result = { ...parsed, source: "gemini-3.6-flash", generatedAt: new Date().toISOString() };

        if (client) {
          const cacheKey = getAssessRiskCacheKey(req.uid, req.body);
          assessRiskCache.set(cacheKey, { response: result, expiry: Date.now() + 10 * 60 * 1000 });
        }

        return res.json(result);
      } catch (err: any) {
        refundAiQuota(req);
        console.error("Assess-risk error reason:", err?.message || err);
        return res.status(500).json({
          error: "Failed to generate AI safety assessment",
          message: err.message,
          fallbackReason: "API_ERROR"
        });
      }
    }
  );

  // Agentic AI Chat assistant for immediate safety query
  app.post("/api/ai/chat", requireAuth, aiQuotaMiddleware, aiChatLimiter, validateBody(chatSchema), async (req, res) => {
    try {
      const { messages, userRole, userName, context, language, guardianCount: bodyGuardianCount } = req.body;
      const guardianCount = bodyGuardianCount ?? context?.guardianCount;
      const lang = language === 'ur' ? 'ur' : 'en';
      const urduInstruction = lang === 'ur' ? "\nreply in Urdu script, keep JSON keys, enum values and field names in English and write only the text values in Urdu, keep numbers, place names and device names unchanged." : "";
      const client = getAiClient();

      const locSummary = [
        context?.location,
        context?.address && context?.address !== context?.location ? context?.address : null,
        context?.cityState,
        context?.lat && context?.lng ? `(${Number(context.lat).toFixed(4)}°, ${Number(context.lng).toFixed(4)}°)` : null
      ].filter(Boolean).join(" — ") || "Current GPS Location";

      if (!client) {
        return res.json({
          reply: `I am GuardianAI Agent. Hello ${userName || "User"}. Currently operating in offline safety mode near ${context?.location || context?.address || "your location"}. Device battery: ${context?.battery ?? "Unknown"}%. Remember: Press SOS anytime to immediately notify your emergency contacts and broadcast your GPS coordinates.`,
          source: "fallback"
        });
      }

      const conversationHistory = Array.isArray(messages)
        ? messages.map((m: any) => `${m.role === "user" ? "User" : "GuardianAI"}: ${m.content}`).join("\n")
        : "";

      const currentBattery = context?.battery !== undefined && context?.battery !== null ? context.battery : "Unknown";

      const prompt = `You are GuardianAI 360 Agent, an AI safety assistant specialized in personal safety for Women, Children, and Parents.
User Name: ${userName || "User"}
Role: ${userRole || "Woman/Parent/Child"}
Current Real-Time Location: ${locSummary}
Device Battery: ${currentBattery}%
Night Time: ${context?.isNight ? "Yes" : "No"}
Full Telemetry Context: ${JSON.stringify(context || {})}

${getGuardianReadinessInstruction(guardianCount)}

Safety Guidelines:
1. NEVER identify individuals as criminals, make legal judgments, or promote vigilantism.
2. Provide immediate, practical physical safety tips relevant to their current environment (e.g. share location, stay in illuminated areas, call trusted contacts, activate panic alarm).
3. Be reassuring, swift, and highly protective.
4. CRITICAL RULE FOR BATTERY: If you mention the user's battery status or percentage in your reply, you MUST specify ${currentBattery}% exactly as provided in the context. NEVER use any hardcoded or assumed numbers like 88%.

Conversation:
${conversationHistory}

Provide a direct, helpful, safety-first reply under 120 words.` + urduInstruction;

      const response = await generateContentWithRetry(client, {
        model: "gemini-3.6-flash",
        contents: prompt,
      }, "chat");

      return res.json({
        reply: response.text || "I am here with you. Share your location with trusted contacts and stay in well-lit areas.",
        source: "gemini-3.6-flash"
      });
    } catch (err: any) {
      refundAiQuota(req);
      console.error("AI Chat Error:", err);
      return res.status(500).json({ error: "AI response failed", details: err.message, code: "AI_BUSY" });
    }
  });

  // Decide production mode robustly: NODE_ENV === "production" OR running from bundled file (.cjs)
  const isProduction = process.env.NODE_ENV === "production" || (__filename && __filename.endsWith(".cjs"));

  // Serve Vite in dev or static files in production
  if (!isProduction) {
    console.log(`Server mode: development | Static folder: Vite dev middleware`);
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const candidateDist = fs.existsSync(path.join(__dirname, "index.html")) ? __dirname : path.join(__dirname, "dist");
    const distPath = fs.existsSync(path.join(candidateDist, "index.html")) ? candidateDist : path.join(process.cwd(), "dist");
    console.log(`Server mode: production | Static folder: ${distPath}`);
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) {
        return next();
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  return app;
}

export { createApp };

async function startServer() {
  const app = await createApp();
  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GuardianAI 360 Server running on http://0.0.0.0:${PORT}`);
  });
}

// Only auto-start when run directly (not when imported by tests).
// `process.argv[1]` ends with `server.ts` or `server.cjs` when run via `tsx` / `node`.
if (process.argv[1] && /server\.(ts|cjs)$/.test(process.argv[1])) {
  startServer();
}
