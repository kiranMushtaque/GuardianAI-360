export interface TimelineDispatchParams {
  status?: string;
  deliveredLogCount: number;
  notifiedCount: number;
  isPending?: boolean;
}

export function getTimelineDispatchInfo({
  status,
  deliveredLogCount,
  notifiedCount,
  isPending = false,
}: TimelineDispatchParams): { translationKey: string; count: number } {
  if (status === "QUEUED") {
    return { translationKey: "sos.timelineEvents.waitingInternet", count: 0 };
  }
  const count = Math.max(deliveredLogCount, notifiedCount);
  if (count > 0) {
    return { translationKey: "sos.timelineEvents.fcmDispatched", count };
  }
  if (isPending) {
    return { translationKey: "sos.timelineEvents.sendingPush", count: 0 };
  }
  return { translationKey: "sos.timelineEvents.noDevice", count: 0 };
}
