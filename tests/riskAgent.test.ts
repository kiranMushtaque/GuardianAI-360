import { beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";

// ---------------------------------------------------------------------------
// Mock firebase-admin before the server module is imported.
// ---------------------------------------------------------------------------
if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
  const dummy = Buffer.from(
    JSON.stringify({
      type: "service_account",
      project_id: "test-project",
      private_key_id: "x",
      private_key:
        "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDTest\n-----END PRIVATE KEY-----\n",
      client_email: "test@test.iam.gserviceaccount.com",
      client_id: "1",
      auth_uri: "https://accounts.google.com/o/oauth2/auth",
      token_uri: "https://oauth2.googleapis.com/token",
    })
  ).toString("base64");
  process.env.FIREBASE_SERVICE_ACCOUNT_KEY = dummy;
}

vi.mock("firebase-admin/app", () => ({
  initializeApp: vi.fn(() => ({ name: "test-app" })),
  cert: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => {
  const docs: Record<string, any> = {
    "usr_sender": { linkedGuardianUids: ["guardian-001"], name: "Sender User" },
    "guardian-001": { fcmToken: "mock-fcm-token-abc", name: "Guardian One" },
    "usr_test": { linkedGuardianUids: [], linkedMemberUids: ["usr_child_01"], name: "Test User" },
    "usr_child_01": { linkedGuardianUids: ["usr_test"], name: "Child One", role: "Child" },
    "GA360-8921": { uid: "usr_child_01", createdAt: new Date().toISOString() },
  };

  const docHandle = (uid: string) => ({
    get: vi.fn().mockImplementation(() => {
      const exists = uid in docs;
      return Promise.resolve({
        exists,
        data: () => docs[uid],
        id: uid,
      });
    }),
    set: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    collection: vi.fn(() => collectionHandle()),
  });

  const collectionHandle = () => {
    const handle: any = {
      where: vi.fn(() => handle),
      limit: vi.fn(() => handle),
      get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
      doc: vi.fn((uid?: string) => docHandle(uid || "")),
    };
    return handle;
  };

  return {
    getFirestore: vi.fn(() => ({
      collection: vi.fn(() => collectionHandle()),
      batch: vi.fn(() => {
        const batchObj: any = {
          set: vi.fn().mockImplementation(() => batchObj),
          update: vi.fn().mockImplementation(() => batchObj),
          delete: vi.fn().mockImplementation(() => batchObj),
          commit: vi.fn().mockResolvedValue(undefined),
        };
        return batchObj;
      }),
      runTransaction: vi.fn(async (updateFunction) => {
        const transaction = {
          get: vi.fn(),
          set: vi.fn(),
          update: vi.fn(),
          delete: vi.fn(),
        };
        return updateFunction(transaction);
      }),
    })),
  };
});

vi.mock("firebase-admin/messaging", () => ({
  getMessaging: vi.fn(() => ({
    sendEachForMulticast: vi.fn().mockResolvedValue({
      successCount: 0,
      failureCount: 0,
      responses: [],
    }),
  })),
}));

const { mockVerifyIdToken } = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn().mockImplementation((token: string) => {
    if (token === "valid-token") {
      return Promise.resolve({ uid: "usr_test" });
    }
    if (token && token.startsWith("valid-token-")) {
      const suffix = token.replace("valid-token-", "");
      return Promise.resolve({ uid: `usr_${suffix}` });
    }
    return Promise.reject(new Error("Invalid token"));
  }),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: vi.fn(() => ({
    verifyIdToken: mockVerifyIdToken,
  })),
}));

// ---------------------------------------------------------------------------
// Import the server after mocks are set up.
// ---------------------------------------------------------------------------
const { createApp } = await import("../server");

const buildAgent = async () => {
  const app = await createApp();
  const rawAgent = request(app);
  return {
    post: (url: string) => authed(rawAgent.post(url)),
    get: (url: string) => authed(rawAgent.get(url)),
    put: (url: string) => authed(rawAgent.put(url)),
    delete: (url: string) => authed(rawAgent.delete(url)),
    patch: (url: string) => authed(rawAgent.patch(url)),
  };
};

const authed = (req: request.Test) => req.set("Authorization", "Bearer valid-token");

// ---------------------------------------------------------------------------
// TEST 3 — Risk Agent: anomalyProb scoring
// ---------------------------------------------------------------------------
// Formula (server.ts location-anomaly endpoint):
//   anomalyProb = (speed > 80 ? 45 : 10) + (safeZoneDistance > 2000 ? 25 : 5)
//   isAnomaly   = anomalyProb > 40
//   score       = Math.min(99, anomalyProb)
// A score is returned only when positive speed and a measured safe-zone distance exist.
//
// Scenarios:
//   LOW      0 < speed ≤ 80, distance ≤ 2000 → 10+5 = 15, anomaly = false
//   MEDIUM   speed > 80, distance ≤ 2000  → 45+5 = 50, anomaly = true
//   HIGH     0 < speed ≤ 80, distance > 2000 → 10+25 = 35, anomaly = false
//   EXTREME  speed > 80, distance > 2000   → 45+25 = 70, anomaly = true
// ---------------------------------------------------------------------------

describe("POST /api/ai/location-anomaly — anomaly probability scoring", () => {
  let agent: Awaited<ReturnType<typeof buildAgent>>;

  beforeAll(async () => {
    agent = await buildAgent();
  });

  // --- Scenario: LOW risk ---
  it("LOW risk: speed ≤ 80 and distance ≤ 2000 → score 15, anomaly false", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 40, safeZoneDistance: 500 })
      .expect(200);

    expect(res.body).toMatchObject({
      anomalyProbabilityScore: 15,
      isRouteAnomalyDetected: false,
    });
  });

  it("LOW risk: speed exactly 80 (boundary, not > 80) → still 10 points", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 80, safeZoneDistance: 0 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBe(15); // 10+5
    expect(res.body.isRouteAnomalyDetected).toBe(false);
  });

  it("does not score zero speed even when a safe-zone distance is supplied", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 0, safeZoneDistance: 2000 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBeNull();
    expect(res.body.analysis).toBe("Not enough movement data.");
    expect(res.body.isRouteAnomalyDetected).toBe(false);
  });

  // --- Scenario: MEDIUM risk ---
  it("MEDIUM risk: speed > 80 and distance ≤ 2000 → score 50, anomaly true", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 120, safeZoneDistance: 1000 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBe(50); // 45+5
    expect(res.body.isRouteAnomalyDetected).toBe(true);
  });

  it("MEDIUM risk: speed just over 80 boundary → score 50", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 81, safeZoneDistance: 500 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBe(50);
    expect(res.body.isRouteAnomalyDetected).toBe(true);
  });

  // --- Scenario: HIGH risk ---
  it("HIGH risk: speed ≤ 80 but distance > 2000 → score 35, anomaly false", async () => {
    // Note: the threshold is > 40, so 35 does NOT trigger anomaly detection.
    // This is a design choice — slow but very far from a safe zone still scores 35.
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 30, safeZoneDistance: 5000 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBe(35); // 10+25
    expect(res.body.isRouteAnomalyDetected).toBe(false);
  });

  it("does not score a distance without positive movement data", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 0, safeZoneDistance: 2001 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBeNull();
    expect(res.body.isRouteAnomalyDetected).toBe(false);
  });

  // --- Scenario: EXTREME risk ---
  it("EXTREME risk: speed > 80 and distance > 2000 → score 70, anomaly true", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 150, safeZoneDistance: 8000 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBe(70); // 45+25
    expect(res.body.isRouteAnomalyDetected).toBe(true);
  });

  // --- Edge cases ---

  it("reports insufficient movement data at zero speed", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 0, safeZoneDistance: 0 })
      .expect(200);

    expect(res.body).toHaveProperty("anomalyProbabilityScore");
    expect(res.body).toHaveProperty("isRouteAnomalyDetected");
    expect(res.body.anomalyProbabilityScore).toBeNull();
    expect(res.body.analysis).toBe("Not enough movement data.");
  });

  it("reports insufficient movement data when speed is missing", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ safeZoneDistance: 100 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBeNull();
    expect(res.body.isRouteAnomalyDetected).toBe(false);
  });

  it("reports insufficient movement data when safe-zone distance is missing", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 50 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBeNull();
    expect(res.body.isRouteAnomalyDetected).toBe(false);
  });

  it("handles both speed and safeZoneDistance omitted — no crash", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({})
      .expect(200);

    expect(res.body).toHaveProperty("anomalyProbabilityScore");
    expect(res.body).toHaveProperty("isRouteAnomalyDetected");
    expect(res.body.anomalyProbabilityScore).toBeNull();
  });

  it("reports insufficient movement data for null values", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: null, safeZoneDistance: null })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBeNull();
    expect(res.body.isRouteAnomalyDetected).toBe(false);
  });

  it("does not score negative movement values", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: -10, safeZoneDistance: -500 })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBeNull();
  });

  it("handles very large speed values — capped at 99 by Math.min", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 9999, safeZoneDistance: 99999 })
      .expect(200);

    // 45+25 = 70, Math.min(99, 70) = 70 — not capped here
    expect(res.body.anomalyProbabilityScore).toBe(70);
  });

  it("includes required response fields: location, coordinates, nearestSafeHaven, analysis, recommendedGeofenceAction", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 0, safeZoneDistance: 0, lat: 24.8138, lng: 67.0664, address: "DHA Phase 6" })
      .expect(200);

    expect(res.body).toHaveProperty("location", "DHA Phase 6");
    expect(res.body.coordinates).toEqual({ lat: 24.8138, lng: 67.0664 });
    expect(res.body).toHaveProperty("nearestSafeHaven");
    expect(res.body).toHaveProperty("analysis");
    expect(res.body).toHaveProperty("recommendedGeofenceAction");
    expect(typeof res.body.analysis).toBe("string");
  });

  it("uses fallback 'Current Location' when address is omitted", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 0, safeZoneDistance: 0 })
      .expect(200);

    expect(res.body.location).toBe("Current Location");
  });

  it("returns 'Enable High-Frequency 10-Second GPS Beacon' when anomaly detected", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 120, safeZoneDistance: 5000 })
      .expect(200);

    expect(res.body.isRouteAnomalyDetected).toBe(true);
    expect(res.body.recommendedGeofenceAction).toBe("Enable High-Frequency 10-Second GPS Beacon");
  });

  it("returns isExtremeRisk: true when anomalyProb > 80 due to suddenSpeedIncrease", async () => {
    // Medium (speed 120, safeZone 1000 = 50pts) + suddenSpeedIncrease(25) = 75. 
    // Need > 80 to be Extreme.
    // Medium (speed 120, safeZone 3000 = 45+25 = 70pts) + suddenSpeedIncrease(25) = 95.
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 120, safeZoneDistance: 3000, suddenSpeedIncrease: true })
      .expect(200);

    expect(res.body.anomalyProbabilityScore).toBe(95);
    expect(res.body.isRouteAnomalyDetected).toBe(true);
    expect(res.body.isExtremeRisk).toBe(true);
  });

  it("does not flag extreme risk if suddenSpeedIncrease is false", async () => {
    const res = await agent
      .post("/api/ai/location-anomaly")
      .send({ speed: 120, safeZoneDistance: 3000, suddenSpeedIncrease: false })
      .expect(200);

    expect(res.body.isExtremeRisk).toBe(false);
  });
});
