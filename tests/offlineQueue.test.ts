// @vitest-environment node
// IMPORTANT: `fake-indexeddb` must be imported before `offlineQueue.ts` so that
// `globalThis.indexedDB` is available when the module is evaluated.
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  getQueuedIncidents,
  queueOfflineIncident,
  removeQueuedIncident,
} from "../src/utils/offlineQueue";
import type { IncidentRecord } from "../src/types";

const sampleIncident: IncidentRecord = {
  id: "INC-2026-0001",
  userId: "usr_abc",
  userName: "Sarah Ahmed",
  userPhone: "+92 300 1234567",
  userRole: "Child",
  timestamp: "14:32:05",
  locationName: "DHA Phase 6",
  currentAddress: "House 42, Street 12, DHA Phase 6, Karachi",
  lat: 24.8138,
  lng: 67.0664,
  batteryLevel: 78,
  status: "QUEUED",
  silentMode: false,
  contactsNotifiedCount: 2,
  fcmLogs: [],
  timeline: [
    {
      id: "tl_1",
      timeOffsetSec: 0,
      timestamp: "14:32:05",
      title: "Emergency SOS Panic Activated",
      description: "Panic trigger initiated",
      category: "ACTIVATION",
      status: "completed",
    },
  ],
  isSirenActive: true,
  isStrobeActive: true,
  isRecordingAudio: true,
  guardianAcknowledged: false,
};

describe("SOS offline queue (IndexedDB-backed)", () => {
  beforeEach(async () => {
    // Wipe the object store between tests so each one starts clean.
    const existing = await getQueuedIncidents();
    for (const inc of existing) {
      await removeQueuedIncident(inc.id);
    }
  });

  it("persists an incident with its full shape when offline", async () => {
    await queueOfflineIncident(sampleIncident);

    const queued = await getQueuedIncidents();
    expect(queued).toHaveLength(1);
    expect(queued[0].id).toBe(sampleIncident.id);
    expect(queued[0].status).toBe("QUEUED");
    // Spot-check fields that are critical for downstream re-dispatch.
    expect(queued[0].lat).toBe(24.8138);
    expect(queued[0].lng).toBe(67.0664);
    expect(queued[0].fcmLogs).toEqual([]);
    expect(queued[0].timeline).toHaveLength(1);
    expect(queued[0].timeline[0].category).toBe("ACTIVATION");
  });

  it("preserves every field of the incident record (round-trip)", async () => {
    const full: IncidentRecord = {
      ...sampleIncident,
      id: "INC-2026-0002",
      fcmLogs: [
        {
          id: "fcm_1",
          contactName: "Tariq Ahmed",
          contactPhone: "+92 300 9876543",
          relationship: "Parent",
          fcmMessageId: "msg_abc123",
          channel: "FCM_PUSH",
          status: "DELIVERED",
          timestamp: "14:32:05",
        },
      ],
      timeline: [
        {
          id: "tl_x",
          timeOffsetSec: 0,
          timestamp: "14:32:05",
          title: "Voice Codeword Trigger",
          description: "Voice match",
          category: "VOICE_TRIGGER",
          status: "completed",
        },
        {
          id: "tl_y",
          timeOffsetSec: 1,
          timestamp: "14:32:06",
          title: "GPS Position & Hardware Telemetry Fixed",
          description: "Coords locked",
          category: "GPS_CAP",
          status: "completed",
        },
      ],
      isSirenActive: false,
      silentMode: true,
    };

    await queueOfflineIncident(full);
    const [readBack] = await getQueuedIncidents();

    expect(readBack).toEqual(full);
    expect(readBack.fcmLogs[0].channel).toBe("FCM_PUSH");
    expect(readBack.timeline).toHaveLength(2);
    expect(readBack.silentMode).toBe(true);
  });

  it("queues multiple incidents and returns them in insertion order", async () => {
    await queueOfflineIncident({ ...sampleIncident, id: "INC-A" });
    await queueOfflineIncident({ ...sampleIncident, id: "INC-B" });
    await queueOfflineIncident({ ...sampleIncident, id: "INC-C" });

    const queued = await getQueuedIncidents();
    expect(queued.map((q) => q.id)).toEqual(["INC-A", "INC-B", "INC-C"]);
  });

  it("removes a single incident by id without affecting the others", async () => {
    await queueOfflineIncident({ ...sampleIncident, id: "INC-KEEP-1" });
    await queueOfflineIncident({ ...sampleIncident, id: "INC-DROP" });
    await queueOfflineIncident({ ...sampleIncident, id: "INC-KEEP-2" });

    await removeQueuedIncident("INC-DROP");

    const queued = await getQueuedIncidents();
    const ids = queued.map((q) => q.id).sort();
    expect(ids).toEqual(["INC-KEEP-1", "INC-KEEP-2"]);
  });

  it("flushing the queue (simulating reconnect) drains all entries", async () => {
    await queueOfflineIncident({ ...sampleIncident, id: "INC-FLUSH-1" });
    await queueOfflineIncident({ ...sampleIncident, id: "INC-FLUSH-2" });

    expect(await getQueuedIncidents()).toHaveLength(2);

    // Simulate what AppState's syncQueuedIncidents does on reconnect.
    const queued = await getQueuedIncidents();
    for (const incident of queued) {
      // In production this is where performRemoteSync(incident) would fire.
      // For this unit test, the success criterion is that each item is
      // removed from the local queue, mirroring the flush loop.
      await removeQueuedIncident(incident.id);
    }

    expect(await getQueuedIncidents()).toHaveLength(0);
  });

  it("failure path: trying to delete a non-existent id resolves without throwing", async () => {
    await queueOfflineIncident(sampleIncident);
    // IDB `delete` on a missing key is a no-op — verify the call resolves
    // and the queue is unaffected, so a stale flush attempt cannot crash the app.
    await expect(removeQueuedIncident("DOES-NOT-EXIST")).resolves.toBeUndefined();
    expect(await getQueuedIncidents()).toHaveLength(1);
  });
});
