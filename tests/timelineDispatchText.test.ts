import { describe, it, expect } from "vitest";
import { getTimelineDispatchInfo } from "../src/utils/timelineDispatchText";

describe("getTimelineDispatchInfo", () => {
  it("returns waitingInternet when status is QUEUED", () => {
    const result = getTimelineDispatchInfo({ status: "QUEUED", deliveredLogCount: 0, notifiedCount: 1 });
    expect(result.translationKey).toBe("sos.timelineEvents.waitingInternet");
  });

  it("returns fcmDispatched with 1 when 1 delivered log exists", () => {
    const result = getTimelineDispatchInfo({ status: "DISPATCHED", deliveredLogCount: 1, notifiedCount: 0 });
    expect(result.translationKey).toBe("sos.timelineEvents.fcmDispatched");
    expect(result.count).toBe(1);
  });

  it("returns fcmDispatched when 0 logs and notifiedCount is 1", () => {
    const result = getTimelineDispatchInfo({ status: "DISPATCHED", deliveredLogCount: 0, notifiedCount: 1 });
    expect(result.translationKey).toBe("sos.timelineEvents.fcmDispatched");
    expect(result.count).toBe(1);
  });

  it("returns noDevice when 0 logs and notifiedCount is 0", () => {
    const result = getTimelineDispatchInfo({ status: "DISPATCHED", deliveredLogCount: 0, notifiedCount: 0 });
    expect(result.translationKey).toBe("sos.timelineEvents.noDevice");
  });

  it("returns fcmDispatched with count 2 when 2 logs and notifiedCount is 1", () => {
    const result = getTimelineDispatchInfo({ status: "DISPATCHED", deliveredLogCount: 2, notifiedCount: 1 });
    expect(result.translationKey).toBe("sos.timelineEvents.fcmDispatched");
    expect(result.count).toBe(2);
  });

  it("returns sendingPush when 0 logs, 0 notified, and isPending is true", () => {
    const result = getTimelineDispatchInfo({
      status: "DISPATCHED",
      deliveredLogCount: 0,
      notifiedCount: 0,
      isPending: true,
    });
    expect(result.translationKey).toBe("sos.timelineEvents.sendingPush");
    expect(result.count).toBe(0);
  });
});
