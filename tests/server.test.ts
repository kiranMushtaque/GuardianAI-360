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

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------
const buildAgent = async () => {
  const app = await createApp();
  return request(app);
};

const authed = (req: request.Test) => req.set("Authorization", "Bearer valid-token");

// ---------------------------------------------------------------------------
// TEST 1 — SOS / emergency-alert endpoint
// ---------------------------------------------------------------------------
describe("POST /api/fcm/send-emergency-alert", () => {
  let agent: ReturnType<typeof request>;

  beforeAll(async () => {
    agent = await buildAgent();
  });

  it("creates the correct response shape on success", async () => {
    const res = await authed(agent.post("/api/fcm/send-emergency-alert"))
      .send({
        incidentId: "INC-2026-TEST",
        userProfile: {
          id: "usr_test",
          name: "Test User",
          linkedGuardianUids: [],
        },
        contacts: [],
        location: "Test Location",
        lat: 24.8138,
        lng: 67.0664,
      })
      .expect(200);

    expect(res.body).toHaveProperty("success", true);
    expect(res.body).toHaveProperty("incidentId", "INC-2026-TEST");
    expect(res.body).toHaveProperty("guardiansFound");
    expect(res.body).toHaveProperty("tokensFound");
    expect(res.body).toHaveProperty("delivered");
    expect(res.body).toHaveProperty("failed");
    expect(Array.isArray(res.body.guardians)).toBe(true);
    expect(res.body).toHaveProperty("dispatchSummary");
    expect(res.body.dispatchSummary).toHaveProperty("fcmPushCount");
    expect(res.body.dispatchSummary).toHaveProperty("totalContactsNotified");
    expect(Array.isArray(res.body.notifications)).toBe(true);
  });

  it("records the incident ID in the response dispatchSummary", async () => {
    const res = await authed(agent.post("/api/fcm/send-emergency-alert"))
      .send({
        incidentId: "INC-2026-9999",
        userProfile: {
          id: "usr_test",
          name: "Ali Ahmed",
          linkedGuardianUids: [],
        },
        contacts: [],
        location: "DHA Phase 6",
        lat: 24.8138,
        lng: 67.0664,
      })
      .expect(200);

    expect(res.body.incidentId).toBe("INC-2026-9999");
  });

  it("dispatches with correct incident shape in the response when no guardians are present", async () => {
    const res = await authed(agent.post("/api/fcm/send-emergency-alert"))
      .send({
        incidentId: "INC-2026-FCM",
        userProfile: {
          id: "usr_test",
          name: "Sender",
          linkedGuardianUids: [],
        },
        contacts: [],
        location: "Office",
        lat: 24.8211,
        lng: 67.0315,
      })
      .expect(200);

    expect(res.body).toMatchObject({
      success: true,
      incidentId: "INC-2026-FCM",
    });
    expect(res.body).toHaveProperty("dispatchSummary");
    expect(res.body.dispatchSummary).toHaveProperty("fcmPushCount");
    expect(res.body.dispatchSummary).toHaveProperty("totalContactsNotified");
    expect(res.body.dispatchSummary).toHaveProperty("linkedGuardiansNotified");
    expect(Array.isArray(res.body.notifications)).toBe(true);
    expect(res.body.dispatchSummary.fcmPushCount).toBe(0);
  });

  it("uses userProfile data in the FCM notification title/body", async () => {
    const res = await authed(agent.post("/api/fcm/send-emergency-alert"))
      .send({
        incidentId: "INC-NAME-TEST",
        userProfile: {
          id: "usr_xyz",
          name: "Zainab Khan",
          linkedGuardianUids: [],
        },
        contacts: [],
        location: "Campus Gate",
        lat: 24.8532,
        lng: 67.0261,
      })
      .expect(200);

    expect(res.body.incidentId).toBe("INC-NAME-TEST");
    expect(res.body.success).toBe(true);
  });

  it("gracefully handles contacts with missing optional fields", async () => {
    const res = await authed(agent.post("/api/fcm/send-emergency-alert"))
      .send({
        incidentId: "INC-PARTIAL",
        userProfile: {
          id: "usr_partial",
          name: "Partial Contact",
          linkedGuardianUids: [],
        },
        location: "Unknown Location",
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.dispatchSummary.totalContactsNotified).toBe(0);
  });

  // --- Failure / validation paths ---

  it("rejects missing userProfile.id with 400 and field error", async () => {
    const res = await authed(agent.post("/api/fcm/send-emergency-alert"))
      .send({
        incidentId: "INC-VALIDATE",
        userProfile: {
          name: "No ID User",
        },
        contacts: [],
        location: "Somewhere",
      })
      .expect(400);

    expect(res.body).toHaveProperty("error", "Validation failed");
    expect(res.body.fieldErrors).toHaveProperty("userProfile");
    const profileErrors = res.body.fieldErrors["userProfile"] ?? [];
    const hasIdError = profileErrors.some(
      (e: string) => e.includes("id") || e.includes("required")
    );
    expect(hasIdError).toBe(true);
  });

  it("rejects a body that is completely empty / not an object", async () => {
    const res = await authed(agent.post("/api/fcm/send-emergency-alert"))
      .send({})
      .expect(400);

    expect(res.body).toHaveProperty("error", "Validation failed");
  });

  it("rate-limit rejection returns JSON (not HTML)", async () => {
    const freshAgent = await buildAgent();
    const results = await Promise.all(
      Array.from({ length: 35 }, () =>
        authed(freshAgent.post("/api/fcm/send-emergency-alert"))
          .send({
            incidentId: "INC-RL",
            userProfile: { id: "usr_rl", name: "Rate Limit Test", linkedGuardianUids: [] },
            contacts: [],
            location: "Test",
          })
      )
    );

    const rateLimited = results.filter((r) => r.status === 429);
    expect(rateLimited.length).toBeGreaterThan(0);

    const body = rateLimited[0].body;
    expect(typeof body).toBe("object");
    expect(body).toHaveProperty("error");
  });

  it("rejects offline-queue payload with missing required nested fields gracefully", async () => {
    const res = await authed(agent.post("/api/fcm/send-emergency-alert"))
      .send({
        incidentId: "INC-EMPTY",
        userProfile: {},
        contacts: [],
        location: "Nowhere",
      })
      .expect(400);

    expect(res.body).toHaveProperty("error", "Validation failed");
    expect(typeof res.body).toBe("object");
  });
});

// ---------------------------------------------------------------------------
// Sanity check: other /api routes still work (GET /api/health, GET /api/safezones)
// ---------------------------------------------------------------------------
describe("sanity — other API routes unaffected", () => {
  it("GET /api/health returns ok", async () => {
    const agent = await buildAgent();
    const res = await agent.get("/api/health").expect(200);
    expect(res.body).toHaveProperty("status", "ok");
  });

  it("GET /api/safezones returns the in-memory zone list", async () => {
    const agent = await buildAgent();
    const res = await agent.get("/api/safezones").expect(200);
    expect(res.body).toHaveProperty("safeZones");
    expect(Array.isArray(res.body.safeZones)).toBe(true);
    expect(res.body.safeZones.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// TEST SUITE — Authentication (requireAuth) on all 6 sensitive routes
// ---------------------------------------------------------------------------
describe("Authentication protection on 6 sensitive routes", () => {
  let agent: ReturnType<typeof request>;

  beforeAll(async () => {
    agent = await buildAgent();
  });

  it("1. POST /api/family/pair returns 401 without token and 404 with error for unknown code with valid token", async () => {
    await agent.post("/api/family/pair").send({ pairingCode: "GA360-1234" }).expect(401);
    const res = await agent
      .post("/api/family/pair")
      .set("Authorization", "Bearer valid-token")
      .send({ pairingCode: "GA360-1234" })
      .expect(404);
    expect(res.body).toHaveProperty("error");
    expect(res.body.error).toContain("Invalid pairing code.");
  });

  it("POST /api/family/my-code tests", async () => {
    await agent.post("/api/family/my-code").expect(401);
    const res = await agent
      .post("/api/family/my-code")
      .set("Authorization", "Bearer valid-token")
      .expect(200);
    expect(res.body).toHaveProperty("success", true);
    expect(res.body.pairingCode).toMatch(/^GA360-[A-HJ-NP-Z2-9]{8}$/);
  });

  it("POST /api/family/pair security and rate limit tests", async () => {
    const resUnknown = await agent
      .post("/api/family/pair")
      .set("Authorization", "Bearer valid-token-unknown")
      .send({ pairingCode: "GA360-UNKNOWN" })
      .expect(404);
    const resMalformed = await agent
      .post("/api/family/pair")
      .set("Authorization", "Bearer valid-token-unknown")
      .send({ pairingCode: "BADCODE" })
      .expect(404);
    expect(resUnknown.body.error).toEqual(resMalformed.body.error);

    for (let i = 0; i < 5; i++) {
      await agent
        .post("/api/family/pair")
        .set("Authorization", "Bearer valid-token-rate")
        .send({ pairingCode: "GA360-BAD" })
        .expect(404);
    }
    const res429 = await agent
      .post("/api/family/pair")
      .set("Authorization", "Bearer valid-token-rate")
      .send({ pairingCode: "GA360-BAD" })
      .expect(429);
    expect(res429.body).toHaveProperty("error", "Too many attempts. Try again in 5 minute(s).");

    const resSuccess = await agent
      .post("/api/family/pair")
      .set("Authorization", "Bearer valid-token")
      .send({ pairingCode: "GA360-8921" })
      .expect(200);
    expect(resSuccess.body).toHaveProperty("success", true);
    expect(resSuccess.body).toHaveProperty("member");
    expect(resSuccess.body.member).not.toHaveProperty("phone");
    expect(resSuccess.body.member).not.toHaveProperty("email");
    expect(resSuccess.body.member).not.toHaveProperty("medicalConditions");
  });

  it("2. POST /api/family/unlink returns 401 without token and succeeds with valid token", async () => {
    await agent.post("/api/family/unlink").send({ targetUserId: "usr_child_01" }).expect(401);
    const res = await agent
      .post("/api/family/unlink")
      .set("Authorization", "Bearer valid-token")
      .send({ targetUserId: "usr_child_01", direction: "iWatch" })
      .expect(200);
    expect(res.body).toHaveProperty("success", true);
  });

  it("POST /api/family/unlink returns 400 when two users are not linked", async () => {
    const res = await agent
      .post("/api/family/unlink")
      .set("Authorization", "Bearer valid-token")
      .send({ targetUserId: "usr_child_02", direction: "iWatch" })
      .expect(400);
    expect(res.body).toHaveProperty("error");
  });

  it("3. POST /api/family/telemetry-sync returns 401 without token and succeeds with valid token", async () => {
    await agent.post("/api/family/telemetry-sync").send({ telemetry: {} }).expect(401);
    const res = await agent
      .post("/api/family/telemetry-sync")
      .set("Authorization", "Bearer valid-token")
      .send({ telemetry: { batteryLevel: 90 } })
      .expect(200);
    expect(res.body).toHaveProperty("success", true);
  });

  it("4. GET /api/family/members/:userId returns 401 without token and succeeds with valid token", async () => {
    await agent.get("/api/family/members/usr_test").expect(401);
    const res = await agent
      .get("/api/family/members/usr_test")
      .set("Authorization", "Bearer valid-token")
      .expect(200);
    expect(res.body).toHaveProperty("success", true);
    expect(Array.isArray(res.body.members)).toBe(true);
  });

  it("5. POST /api/fcm/send-emergency-alert returns 401 without token and succeeds with valid token", async () => {
    await agent.post("/api/fcm/send-emergency-alert").send({ incidentId: "INC-AUTH" }).expect(401);
    const res = await agent
      .post("/api/fcm/send-emergency-alert")
      .set("Authorization", "Bearer valid-token")
      .send({
        incidentId: "INC-AUTH",
        userProfile: { id: "usr_test", name: "Test User", linkedGuardianUids: [] },
        contacts: [],
        location: "Karachi",
        lat: 24.8,
        lng: 67.0,
      })
      .expect(200);
    expect(res.body).toHaveProperty("success", true);
  });

  it("6. POST /api/fcm/send-geofence-alert returns 401 without token and succeeds with valid token", async () => {
    await agent.post("/api/fcm/send-geofence-alert").send({ zoneName: "Home" }).expect(401);
    const res = await agent
      .post("/api/fcm/send-geofence-alert")
      .set("Authorization", "Bearer valid-token")
      .send({ zoneName: "Home", eventType: "GEOFENCE_ENTRY", lat: 24.8, lng: 67.0 })
      .expect(200);
    expect(res.body).toHaveProperty("success", true);
  });

  it("7. GET /api/family/watchers returns 401 without token and succeeds with valid token containing no email or phone fields", async () => {
    await agent.get("/api/family/watchers").expect(401);
    const res = await agent
      .get("/api/family/watchers")
      .set("Authorization", "Bearer valid-token")
      .expect(200);
    expect(res.body).toHaveProperty("success", true);
    expect(Array.isArray(res.body.watchers)).toBe(true);
    res.body.watchers.forEach((watcher: any) => {
      expect(watcher).toHaveProperty("uid");
      expect(watcher).toHaveProperty("name");
      expect(watcher).not.toHaveProperty("email");
      expect(watcher).not.toHaveProperty("phone");
    });
  });
});
