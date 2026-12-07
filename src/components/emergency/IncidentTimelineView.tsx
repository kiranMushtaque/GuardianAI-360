import React, { useState } from "react";
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Send,
  Database,
  MapPin,
  Volume2,
  Mic,
  ShieldCheck,
  PlusCircle,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { IncidentTimelineEvent, IncidentRecord } from "../../types";
import { useTranslation } from "react-i18next";
import { useApp } from "../../context/AppState";
import { getNotifiedCount } from "../../utils/notifiedCount";
import { getTimelineDispatchInfo } from "../../utils/timelineDispatchText";
import { getSosAlertState } from "../../utils/sosAlertState";

export const IncidentTimelineView: React.FC<{
  incident: IncidentRecord;
  onAddCustomNote?: (noteText: string) => void;
}> = ({ incident, onAddCustomNote }) => {
  const { t, i18n } = useTranslation();
  const { contacts, userProfile, isOffline, activeIncident } = useApp();
  const [newNote, setNewNote] = useState("");
  const [showNoteInput, setShowNoteInput] = useState(false);

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !onAddCustomNote) return;
    onAddCustomNote(newNote.trim());
    setNewNote("");
    setShowNoteInput(false);
  };

  const getCategoryIcon = (category?: string) => {
    const cat = (category || "").toUpperCase();
    switch (cat) {
      case "ACTIVATION":
        return <AlertTriangle size={16} color="#ffffff" strokeWidth={2.5} />;
      case "GPS_CAP":
        return <MapPin size={16} color="#ffffff" strokeWidth={2.5} />;
      case "FIRESTORE_SYNC":
        return <Database size={16} color="#ffffff" strokeWidth={2.5} />;
      case "FCM_DISPATCH":
        return <Send size={16} color="#ffffff" strokeWidth={2.5} />;
      case "SIREN_STROBE":
        return <Volume2 size={16} color="#ffffff" strokeWidth={2.5} />;
      case "MIC_AUDIO":
        return <Mic size={16} color="#ffffff" strokeWidth={2.5} />;
      case "GUARDIAN_ACK":
        return <ShieldCheck size={16} color="#ffffff" strokeWidth={2.5} />;
      case "RESOLVED":
        return <CheckCircle2 size={16} color="#ffffff" strokeWidth={2.5} />;
      case "VOICE_TRIGGER":
        return <Mic size={16} color="#ffffff" strokeWidth={2.5} />;
      case "CHECKIN_TIMER":
        return <Clock size={16} color="#ffffff" strokeWidth={2.5} />;
      case "NOTE":
      case "CUSTOM_NOTE":
        return <MessageSquare size={16} color="#ffffff" strokeWidth={2.5} />;
      default:
        return <Clock size={16} color="#ffffff" strokeWidth={2.5} />;
    }
  };

  const getTranslatedEventTitle = (title: string) => {
    if (title.includes("Panic Activated"))
      return t("sos.timelineEvents.activation");
    if (title.includes("Telemetry Fixed")) return t("sos.timelineEvents.gps");
    if (title.includes("Cloud Firestore"))
      return t("sos.timelineEvents.firestore");
    if (title.includes("Notification Triggered"))
      return t("sos.timelineEvents.fcm");
    if (title.includes("Stealth") || title.includes("Siren"))
      return title.includes("Stealth")
        ? t("sos.timelineEvents.sirenMuted")
        : t("sos.timelineEvents.sirenActive");
    if (title.includes("Microphone")) return t("sos.timelineEvents.micCheck");
    return title;
  };

  const getTranslatedEventDesc = (
    event: IncidentTimelineEvent,
  ): React.ReactNode => {
    // Category is compared case-insensitively so a stored value like "gps_cap" still matches.
    const cat = String(event.category || "").toUpperCase();

    const translateTriggerMethod = (method: string) => {
      switch (method) {
        case "Hardware / Screen Press":
          return t("timelineText.methodHardware");
        case "Countdown Hold Auto-Dispatch":
          return t("timelineText.methodCountdown");
        case "Instant Single-Tap SOS":
          return t("timelineText.methodTap");
        case "Simulated Shake-to-SOS Gesture":
          return t("timelineText.methodShake");
        case "Simulated Triple Volume Button Click":
          return t("timelineText.methodVolume");
        case "Voice Codeword Trigger":
          return t("timelineText.methodVoice");
        default:
          return method;
      }
    };

    // Returns a fragment (no wrapper span) so the text nodes are direct children of the
    // description paragraph and wrap exactly like the plain-string descriptions do.
    const renderActivationDesc = (
      name: string,
      role: string,
      rawMethod: string,
      defaultDesc?: string,
    ) => {
      const roleText = t(`auth.roles.${String(role || "").toLowerCase()}`, {
        defaultValue: role,
      });
      const methodText = translateTriggerMethod(rawMethod);
      const translatedTemplate = t("sos.timelineEvents.activationDesc", {
        name: "__NAME__",
        role: roleText,
        method: methodText,
        defaultValue: defaultDesc,
      });
      const parts = String(translatedTemplate).split("__NAME__");
      return (
        <>
          {parts[0]}
          <bdi dir="auto">{name}</bdi>
          {parts[1]}
        </>
      );
    };

    // NOTE: "lng" is a reserved i18next option (language override). Passing the longitude as
    // t(..., { lng }) makes i18next switch to a non-existent language and fall back to English.
    // So the raw template is read from the loaded resources and the placeholders are filled here.
    const getRawTemplate = (key: string): string | null => {
      const dn = i18n.options?.defaultNS;
      const ns = Array.isArray(dn) ? dn[0] : (dn as string) || "translation";
      const langs = [i18n.resolvedLanguage, i18n.language, "en"];
      for (const l of langs) {
        if (!l) continue;
        const v = i18n.getResource(l, ns, key);
        if (typeof v === "string" && v) return v;
      }
      return null;
    };

    const renderGpsDesc = (
      latVal: string,
      lngVal: string,
      rawAddr: string,
      batteryVal: string | number,
      templateKey: string = "sos.timelineEvents.gpsDesc",
      defaultDesc?: string,
    ) => {
      const isWaiting =
        Boolean(rawAddr) === false ||
        rawAddr.trim().toLowerCase() === "waiting for gps signal";
      const addressText = isWaiting
        ? t("report.waitingForGps", { defaultValue: "Waiting for GPS signal" })
        : rawAddr;

      // No GPS fix yet (0,0 or invalid): say so instead of showing 0.0000° N, 0.0000° E.
      const latN = Number(latVal);
      const lngN = Number(lngVal);
      if (
        !Number.isFinite(latN) ||
        !Number.isFinite(lngN) ||
        (latN === 0 && lngN === 0)
      ) {
        return (
          <>
            {t("sos.locationUnavailable", {
              defaultValue: "Location unavailable",
            })}
            {". "}
            {t("sos.battery", { defaultValue: "Battery" })}:{" "}
            <bdi dir="ltr">{batteryVal}%</bdi>
          </>
        );
      }

      const rawTemplate = getRawTemplate(templateKey);
      if (!rawTemplate) return defaultDesc || event.description;

      // Group mixed-direction pieces into single isolated units so Urdu text does not scramble them:
      // "24.8575° N, 67.2743° E", "(address)" and "38%" each stay intact.
      const template = rawTemplate
        .replace(
          /\{\{lat\}\}\s*°\s*N\s*[،,]\s*\{\{lng\}\}\s*°\s*E/,
          "__COORDS__",
        )
        .replace(/\(\{\{address\}\}\)/, "__ADDR__")
        .replace(/\{\{battery\}\}\s*%/, "__BATT__");

      const parts = template.split(
        /(__COORDS__|__ADDR__|__BATT__|\{\{lat\}\}|\{\{lng\}\}|\{\{battery\}\}|\{\{address\}\})/g,
      );
      return (
        <>
          {parts.map((p, idx) => {
            if (p === "__COORDS__")
              return (
                <bdi key={idx} dir="ltr">
                  {latVal}° N, {lngVal}° E
                </bdi>
              );
            if (p === "__ADDR__")
              return (
                <bdi key={idx} dir={isWaiting ? i18n.dir() : "auto"}>
                  ({addressText})
                </bdi>
              );
            if (p === "__BATT__")
              return (
                <bdi key={idx} dir="ltr">
                  {batteryVal}%
                </bdi>
              );
            if (p === "{{lat}}")
              return (
                <bdi key={idx} dir="ltr">
                  {latVal}
                </bdi>
              );
            if (p === "{{lng}}")
              return (
                <bdi key={idx} dir="ltr">
                  {lngVal}
                </bdi>
              );
            if (p === "{{battery}}")
              return (
                <bdi key={idx} dir="ltr">
                  {batteryVal}
                </bdi>
              );
            if (p === "{{address}}")
              return (
                <bdi key={idx} dir={isWaiting ? i18n.dir() : "auto"}>
                  {addressText}
                </bdi>
              );
            return <React.Fragment key={idx}>{p}</React.Fragment>;
          })}
        </>
      );
    };

    if (cat === "ACTIVATION") {
      const matchMethod = event.description?.match(
        /Trigger method:\s*(.*?)\.?$/,
      );
      const rawMethod = matchMethod
        ? matchMethod[1].trim()
        : "Hardware / Screen Press";
      return renderActivationDesc(
        incident.userName,
        incident.userRole || "",
        rawMethod,
      );
    }
    if (cat === "GPS_CAP") {
      const lat = incident.lat?.toFixed(4) || "0";
      const lng = incident.lng?.toFixed(4) || "0";
      const rawAddr = incident.currentAddress || "";
      const battery = incident.batteryLevel || 80;
      return renderGpsDesc(
        lat,
        lng,
        rawAddr,
        battery,
        "sos.timelineEvents.gpsDesc",
      );
    }
    if (cat === "FIRESTORE_SYNC")
      return t("sos.timelineEvents.firestoreDesc", { id: incident.id });
    if (cat === "FCM_DISPATCH") {
      const logs = incident.fcmLogs || [];
      const deliveredCount = logs.filter(
        (l) => l.status === "DELIVERED",
      ).length;
      const linkedGuardianCount = userProfile?.linkedGuardianUids?.length || 0;
      const notifiedCount = getNotifiedCount(
        incident,
        contacts,
        linkedGuardianCount,
      );
      const alertState = getSosAlertState({
        activeIncident: incident,
        contacts,
        userProfile,
        isOffline,
      });
      const isPending =
        incident.status === "RESOLVED" || incident.id !== activeIncident?.id
          ? false
          : alertState === "sending" || alertState === "slow";
      const { translationKey, count } = getTimelineDispatchInfo({
        status: incident.status,
        deliveredLogCount: deliveredCount,
        notifiedCount,
        isPending,
      });
      return count > 0 ? t(translationKey, { count }) : t(translationKey);
    }
    if (cat === "SIREN_STROBE")
      return incident.silentMode
        ? t("sos.timelineEvents.silentModeDesc")
        : t("sos.timelineEvents.alarmDesc");
    if (cat === "MIC_AUDIO") return t("sos.timelineEvents.micDesc");

    // Fallback for events whose category is missing or different: recognise the stored English text.
    // Uses the same sos.timelineEvents.gpsDesc template as the GPS_CAP branch above.
    const coordMatch = (event.description || "").match(
      /^Coordinates locked:\s*([\d.\-]+)°\s*N,\s*([\d.\-]+)°\s*E\s*\((.*)\)\.\s*Battery:?\s*(\d+)%\.?$/s,
    );
    if (coordMatch) {
      const lat =
        typeof incident.lat === "number"
          ? incident.lat.toFixed(4)
          : coordMatch[1];
      const lng =
        typeof incident.lng === "number"
          ? incident.lng.toFixed(4)
          : coordMatch[2];
      const rawAddr = incident.currentAddress
        ? incident.currentAddress
        : coordMatch[3];
      const battery =
        incident.batteryLevel != null ? incident.batteryLevel : coordMatch[4];
      return renderGpsDesc(
        lat,
        lng,
        rawAddr,
        battery,
        "sos.timelineEvents.gpsDesc",
        event.description,
      );
    }

    const panicMatch = (event.description || "").match(
      /^Panic trigger initiated by (.*?)(?: \((.*?)\))?\.\s*Trigger method:\s*(.*?)\.?$/s,
    );
    if (panicMatch) {
      const name = panicMatch[1];
      const role = panicMatch[2] || incident.userRole || "";
      const rawMethod = panicMatch[3]?.trim() || "Hardware / Screen Press";
      return renderActivationDesc(name, role, rawMethod, event.description);
    }

    return event.description;
  };

  return (
    <div className="bg-surface border border-default rounded-3xl p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 mb-6 pb-4 border-b border-default">
        <div>
          <h3 className="text-base font-black text-primary flex items-center gap-2">
            {t("sos.timeline")}
            <span
              title={incident.id}
              dir="ltr"
              className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 whitespace-nowrap"
              style={{ unicodeBidi: "isolate" }}
            >
              #{incident.id ? incident.id.slice(0, 8) : ""}
            </span>
          </h3>
          <p className="text-xs text-muted mt-0.5">
            {t("sos.timelineDescription")}
          </p>
        </div>

        {onAddCustomNote && incident.status !== "RESOLVED" && (
          <button
            onClick={() => setShowNoteInput(!showNoteInput)}
            className="px-3 py-1.5 bg-surface-hover text-accent hover:bg-surface-hover rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 max-w-full whitespace-normal"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t("sos.addEventNote")}</span>
          </button>
        )}
      </div>

      {/* Add Custom Note Input Form */}
      {showNoteInput && (
        <form
          onSubmit={handleAddNote}
          className="mb-6 p-4 bg-surface-hover rounded-2xl border border-default space-y-3"
        >
          <label className="block text-xs font-bold text-primary">
            {t("sos.appendNote")}:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              dir="auto"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder={t("sos.notePlaceholder")}
              className="flex-1 px-3 py-2 text-start bg-surface border border-default rounded-xl text-xs focus:ring-2 focus:ring-accent focus:outline-none text-primary"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-accent text-on-accent font-bold rounded-xl text-xs hover:bg-accent-hover transition"
            >
              {t("sos.append")}
            </button>
          </div>
        </form>
      )}

      {/* Vertical Timeline List */}
      <div className="space-y-3">
        {incident.timeline.map((event) => (
          <div
            key={event.id}
            className="p-3 rounded-2xl bg-surface-hover border border-default flex flex-col gap-2 min-w-0 break-words whitespace-normal"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <div
                style={{
                  width: 32,
                  height: 32,
                  minWidth: 32,
                  borderRadius: "50%",
                  background: "#0f766e",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {getCategoryIcon(event.category)}
              </div>
              <span
                dir={i18n.dir()}
                className="min-w-0 flex-1 font-bold break-words text-primary"
              >
                {getTranslatedEventTitle(event.title)}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap text-xs text-muted">
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-border text-primary whitespace-nowrap">
                T+{event.timeOffsetSec}s
              </span>
              <div className="flex items-center gap-2 text-[11px] font-medium">
                <Clock className="w-3 h-3" />
                <span
                  dir="ltr"
                  className="whitespace-nowrap"
                  style={{ unicodeBidi: "isolate" }}
                >
                  {event.timestamp}
                </span>
              </div>
            </div>

            <p
              dir={i18n.dir()}
              className="text-xs text-muted leading-relaxed break-words min-w-0 whitespace-normal"
              style={{ overflowWrap: "anywhere", whiteSpace: "normal" }}
            >
              {getTranslatedEventDesc(event)}
            </p>

            {event.status === "in_progress" && (
              <div className="mt-2.5 inline-flex items-center gap-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                {t("sos.activeProcess")}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
