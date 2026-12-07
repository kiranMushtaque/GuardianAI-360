import React, { useState, useEffect, useRef } from "react";
import ReactDOM from "react-dom";
import { MapContainer, TileLayer, Marker, Popup, ZoomControl } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  AlertTriangle,
  Volume2,
  VolumeX,
  Zap,
  PhoneCall,
  ShieldCheck,
  CheckCircle2,
  Send,
  MapPin,
  Clock,
  Mic,
  MicOff,
  Navigation,
  FileText,
  Key,
  Flame,
  ArrowLeft,
  BellRing,
  Lock,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { IncidentTimelineView } from "./IncidentTimelineView";
import { EmergencySosButton } from "./EmergencySosButton";
import { SmsFallbackPanel } from "./SmsFallbackPanel";
import { IncidentReportGenerator } from "../reports/IncidentReportGenerator";
import { useTranslation } from "react-i18next";
import { getNotifiedCount, getTotalTargets } from "../../utils/notifiedCount";

const leafletTileLayer = {
  url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  subdomains: ["a", "b", "c"],
};

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

export const EmergencyModeScreen: React.FC = () => {
  const { t } = useTranslation();
  const {
    userProfile,
    activeIncident,
    telemetry,
    contacts,
    resolveIncident,
    updateActiveIncident,
    setCurrentTab,
    settings,
    isOffline,
  } = useApp();

  const [isStrobeActive, setIsStrobeActive] = useState<boolean>(
    Boolean(activeIncident?.isStrobeActive)
  );
  const [isSirenPlaying, setIsSirenPlaying] = useState<boolean>(
    Boolean(activeIncident?.isSirenActive)
  );
  const [isRecordingAudio, setIsRecordingAudio] = useState<boolean>(
    Boolean(activeIncident?.isRecordingAudio)
  );
  const [showResolveModal, setShowResolveModal] = useState<boolean>(false);
  const isCodeGenerating = !userProfile.pairingCode || userProfile.pairingCode.toUpperCase() === "GA360-DEFAULT";
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>("");
  const [pinError, setPinError] = useState<string>("");

  // Web Audio Siren Synthesizer
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const audioClosedRef = useRef<boolean>(false);

  const safelyCloseAudioContext = async (audioContext: AudioContext | null) => {
    if (!audioContext || audioClosedRef.current) {
      return;
    }

    try {
      if (audioContext.state !== "closed") {
        await audioContext.close();
      }
    } catch (e) {
      console.warn("AudioContext close skipped:", e);
    } finally {
      audioClosedRef.current = true;
    }
  };

  useEffect(() => {
    if (isSirenPlaying) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioClosedRef.current = false;
        audioCtxRef.current = new AudioContextClass();
        const osc = audioCtxRef.current.createOscillator();
        const gain = audioCtxRef.current.createGain();

        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(800, audioCtxRef.current.currentTime);
        // Frequency sweep siren effect
        osc.frequency.exponentialRampToValueAtTime(1400, audioCtxRef.current.currentTime + 0.5);

        gain.gain.setValueAtTime(0.15, audioCtxRef.current.currentTime);
        osc.connect(gain);
        gain.connect(audioCtxRef.current.destination);

        osc.start();
        oscillatorRef.current = osc;
      } catch (e) {
        console.warn("Audio siren synthesis restricted by browser audio policy:", e);
      }
    } else {
      if (oscillatorRef.current) {
        oscillatorRef.current.stop();
        oscillatorRef.current.disconnect();
        oscillatorRef.current = null;
      }
      if (audioCtxRef.current) {
        safelyCloseAudioContext(audioCtxRef.current);
        audioCtxRef.current = null;
      }
    }

    return () => {
      if (oscillatorRef.current) {
        oscillatorRef.current.stop();
      }
      if (audioCtxRef.current) {
        safelyCloseAudioContext(audioCtxRef.current);
        audioCtxRef.current = null;
      }
    };
  }, [isSirenPlaying]);

  const handleToggleSiren = () => {
    const next = !isSirenPlaying;
    setIsSirenPlaying(next);
    if (activeIncident) {
      updateActiveIncident({ isSirenActive: next });
    }
  };

  const handleToggleStrobe = () => {
    const next = !isStrobeActive;
    setIsStrobeActive(next);
    if (activeIncident) {
      updateActiveIncident({ isStrobeActive: next });
    }
  };

  const handleToggleAudioRecord = () => {
    const next = !isRecordingAudio;
    setIsRecordingAudio(next);
    if (activeIncident) {
      updateActiveIncident({ isRecordingAudio: next });
    }
  };

  const handleConfirmResolve = () => {
    resolveIncident(userProfile.name);
    setShowResolveModal(false);
    setIsSirenPlaying(false);
    setIsStrobeActive(false);
  };

  const handleAppendCustomTimelineNote = (noteText: string) => {
    if (!activeIncident) return;
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const newEvent = {
      id: "tl_custom_" + Date.now().toString(36),
      timeOffsetSec: Math.floor((Date.now() - (activeIncident.timestamp ? Date.parse(activeIncident.timestamp) : Date.now())) / 1000),
      timestamp: nowTime,
      title: "User Situation Update Note",
      description: noteText,
      category: "GUARDIAN_ACK" as const,
      status: "completed" as const,
    };
    updateActiveIncident({
      timeline: [...activeIncident.timeline, newEvent],
    });
  };

  if (!activeIncident || activeIncident.status === "RESOLVED") {
    return (
      <div className="space-y-6 pb-32">
        {/* Upper Info Banner when no active incident */}
        <div className="bg-surface rounded-2xl p-6 sm:p-8 text-primary border border-default flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm relative overflow-hidden">
          <div>
            <span className="px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-green-400 text-white">
              {t("sos.preparednessStandby")}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-2 tracking-tight text-primary">{t("sos.reportEngine")}</h1>
            <p className="text-xs sm:text-sm text-text-muted mt-1 max-w-xl font-medium">
              {t("sos.noActiveIncident")}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 w-full md:w-auto md:shrink-0">
            <button
              onClick={() => setShowReportModal(true)}
              className="px-4 py-2.5 bg-accent hover:bg-accent-hover text-on-accent font-bold text-xs rounded-2xl shadow transition flex items-center space-x-1.5 whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-on-accent" />
              <span>{t("sos.generateSampleReport")}</span>
            </button>

            <button
              onClick={() => setCurrentTab("dashboard")}
              className="px-4 py-3 bg-slate-50 dark:bg-slate-800 hover:border-accent/50 text-text-muted dark:text-slate-200 hover:text-primary dark:hover:text-white rounded-xl text-xs font-bold flex items-center gap-2 border border-slate-200 dark:border-slate-700 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t("common.dashboard")}</span>
            </button>
          </div>
        </div>

        {/* SOS Button Component */}
        <EmergencySosButton />

        {/* Incident Report Modal Standby */}
        {showReportModal && ReactDOM.createPortal(
          <div className="fixed inset-0 z-[100] bg-primary/40 backdrop-blur-xl flex items-center justify-center p-4">
            <div className="max-w-4xl w-full max-h-[calc(100dvh-2rem)] flex flex-col">
              <IncidentReportGenerator
                isSample={true}
                incident={{
                  id: "INC-2026-STANDBY-AUDIT",
                  userId: userProfile.id,
                  userName: userProfile.name,
                  userPhone: userProfile.phone,
                  userRole: userProfile.role,
                  timestamp: new Date().toISOString(),
                  locationName: telemetry.currentAddress || "DHA Phase 6, Karachi",
                  currentAddress: telemetry.currentAddress || "DHA Phase 6, Karachi",
                  lat: telemetry.currentLat,
                  lng: telemetry.currentLng,
                  batteryLevel: telemetry.batteryLevel,
                  status: "RESOLVED",
                  silentMode: false,
                  contactsNotifiedCount: contacts.length || 3,
                  fcmLogs: [
                    {
                      id: "fcm_1",
                      contactName: t("report.sampleGuardian"),
                      contactPhone: t("report.samplePhone"),
                      relationship: t("report.sampleContact"),
                      fcmMessageId: "SAMPLE-ONLY-NOT-SENT",
                      channel: "FCM_PUSH",
                      status: "DELIVERED",
                      timestamp: "Just now",
                    },
                  ],
                  timeline: [
                    {
                      id: "tl_1",
                      timeOffsetSec: 0,
                      timestamp: "10:00:00 AM",
                      title: "Emergency SOS Panic Triggered",
                      description: "User activated 1-tap emergency panic override.",
                      category: "ACTIVATION",
                      status: "completed",
                    },
                    {
                      id: "tl_2",
                      timeOffsetSec: 2,
                      timestamp: "10:00:02 AM",
                      title: "GPS Location Lock Acquired",
                      description: `Precise coordinates pinpointed at ${telemetry.currentAddress}.`,
                      category: "GPS_CAP",
                      status: "completed",
                    },
                    {
                      id: "tl_3",
                      timeOffsetSec: 4,
                      timestamp: "10:00:04 AM",
                      title: "FCM Push Broadcast Dispatched (sample)",
                      description: "Guardians notified with live tracking map link.",
                      category: "FCM_DISPATCH",
                      status: "completed",
                    },
                  ],
                }}
                userProfile={userProfile}
                telemetry={telemetry}
                onClose={() => setShowReportModal(false)}
              />
            </div>
          </div>,
          document.body
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-6 pb-32 ${isStrobeActive ? "animate-pulse bg-red-950/20 p-2 rounded-3xl transition" : ""}`}>
      
      {/* Top Critical Active Emergency Header */}
      <div className="bg-linear-to-r from-red-950 via-rose-900 to-red-950 border-2 border-red-600 rounded-3xl p-6 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-red-500/10 rounded-full blur-3xl animate-ping pointer-events-none"></div>

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest whitespace-nowrap bg-red-500 text-white animate-bounce flex items-center gap-1.5 shadow-lg">
                <Flame className="w-3 h-3 fill-white" />
                {t("sos.activeMode")}
              </span>
              <span dir="ltr" title={`Incident #${activeIncident.id}`} className="text-xs text-rose-200 font-mono font-bold whitespace-nowrap">
                #{activeIncident.id.slice(0, 8)}
              </span>
            </div>

            {(() => {
              const guardiansFound = activeIncident?.guardiansFound ?? (contacts.length + (userProfile.linkedGuardianUids?.length || 0));
              const linkedGuardianCount = userProfile?.linkedGuardianUids?.length || 0;
              const delivered = getNotifiedCount(activeIncident, contacts, linkedGuardianCount);
              const isPending = activeIncident?.status === "DISPATCHED" && activeIncident?.delivered === undefined && !isOffline;
              const isQueued = isOffline || activeIncident?.status === "QUEUED";

              const noGuardiansAndContacts =
                Math.max(linkedGuardianCount, contacts.length) === 0;

              if (isQueued) {
                return (
                  <>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-2 text-white">
                      {t("sos.status.alertQueued", { defaultValue: "Alert queued, it will be sent when you are back online. Use SMS or call now." })}
                    </h1>
                  </>
                );
              }
              if (isPending) {
                return (
                  <>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-2 text-white">
                      {t("sos.status.sendingAlert", { defaultValue: "Sending alert..." })}
                    </h1>
                  </>
                );
              }
              if (noGuardiansAndContacts) {
                return (
                  <>
                    <h1 dir="auto" style={{ textTransform: "none" }} className="text-2xl sm:text-3xl font-black tracking-tight mt-2 text-white">
                      {t("sos.status.nobodyAlertedTitle", { defaultValue: "SOS Activated - no one has been alerted yet" })}
                    </h1>
                    <p className="text-xs sm:text-sm text-rose-100 mt-1 max-w-xl">
                      {t("sos.status.nobodyAlertedBody", { defaultValue: "Ask a family member to enter this code (Profile > Add Guardian Link) so they get your alerts. Pairing is one-way." })}
                    </p>
                    <div className="mt-3 flex items-center gap-2 bg-rose-900/60 p-2.5 rounded-xl border border-rose-700/50 max-w-sm">
                      <span className="font-mono font-bold text-white text-xs">{isCodeGenerating ? "Generating code..." : userProfile.pairingCode}</span>
                      <button
                        onClick={() => {
                          if (isCodeGenerating) return;
                          navigator.clipboard.writeText(userProfile.pairingCode);
                          alert(t("sos.status.codeCopied", { defaultValue: "Code copied!" }));
                        }}
                        disabled={isCodeGenerating}
                        className={`px-2.5 py-1 bg-white text-rose-900 rounded-lg text-[10px] font-bold hover:bg-rose-50 transition ${isCodeGenerating ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        {t("sos.status.copyCode", { defaultValue: "Copy code" })}
                      </button>
                    </div>
                  </>
                );
              }
              if (delivered === 0 && (guardiansFound > 0 || contacts.length > 0)) {
                const noDeviceGuardians = activeIncident?.guardians?.filter(g => g.status === "no_device") || [];
                const nameStr = noDeviceGuardians.map(g => g.name).join(", ") || contacts.map(c => c.name).join(", ") || "Guardians";
                return (
                  <>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-2 text-white">
                      {t("sos.status.alertNotDelivered", { defaultValue: "Alert not delivered" })}
                    </h1>
                    <p className="text-xs sm:text-sm text-rose-100 mt-1 max-w-xl">
                      {t("sos.status.noDeviceAlert", { name: nameStr, defaultValue: `${nameStr} has not enabled alerts on any device. Call them or send an SMS.` })}
                    </p>
                  </>
                );
              }
              return (
                <>
                  <div className="mb-1">
                    <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-red-500 text-white animate-bounce inline-flex items-center gap-1.5 shadow-lg">
                      <Flame className="w-3 h-3 fill-white" />
                      {t("sos.status.liveBroadcastDispatchedBadge", { defaultValue: "LIVE BROADCAST DISPATCHED" })}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-2 text-white">
                    {t("sos.status.alertSent", { count: delivered, defaultValue: `Alert sent to ${delivered} guardian(s)` })}
                  </h1>
                </>
              );
            })()}
          </div>

          {/* Action Buttons: Mark Safe + Export Report */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowReportModal(true)}
              className="px-4 py-3 bg-accent hover:bg-accent-hover text-on-accent font-bold rounded-2xl text-xs flex items-center gap-2 shadow-lg transition"
            >
              <FileText className="w-4 h-4" />
              <span>{t("sos.exportIncidentPdf")}</span>
            </button>

            <button
              onClick={() => setShowResolveModal(true)}
              className="w-full max-w-full min-w-0 whitespace-normal text-center break-words px-3 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-2xl text-xs uppercase tracking-wider shadow-xl shadow-emerald-950/50 flex items-center justify-center gap-2 transition transform hover:scale-105"
            >
              <ShieldCheck className="w-5 h-5 text-white" />
              <span>{t("sos.resolveEmergency")}</span>
            </button>
          </div>
        </div>
        {/* Quick Emergency Status Bar */}
        <div className="mt-6 pt-4 border-t border-rose-800/80 grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 text-xs">
          <div className="bg-rose-950/60 p-3 rounded-2xl border border-rose-700/60 flex items-center space-x-3 min-w-0">
            <div className="p-2 rounded-xl bg-red-500/20 text-red-300 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0 break-words">
              <div className="text-[10px] text-rose-300 uppercase font-bold break-words">{t("sos.dispatchedAt")}</div>
              <div className="font-bold text-white whitespace-nowrap break-words" dir="ltr">{activeIncident.timestamp}</div>
            </div>
          </div>

          <div className="bg-rose-950/60 p-3 rounded-2xl border border-rose-700/60 flex items-center space-x-3 min-w-0">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 shrink-0">
              <Send className="w-4 h-4" />
            </div>
            <div className="min-w-0 break-words">
              <div className="text-[10px] text-rose-300 uppercase font-bold break-words">{t("sos.fcmContacts")}</div>
              <div className="font-bold text-white break-words">
                {(() => {
                  const linkedGuardianCount = userProfile?.linkedGuardianUids?.length || 0;
                  const contactsCount = contacts?.length || 0;
                  const incidentGuardiansCount = Array.isArray(activeIncident?.guardians) ? activeIncident.guardians.length : 0;
                  const realTargets = Math.max(linkedGuardianCount, contactsCount, incidentGuardiansCount);

                  if (realTargets === 0) {
                    return t("sos.noOneLinked");
                  }

                  const notifiedCount = getNotifiedCount(activeIncident, contacts, linkedGuardianCount);
                  const totalTargets = getTotalTargets(activeIncident, contacts, linkedGuardianCount);
                  const serverDelivered = activeIncident?.delivered;
                  const hasServerResult = typeof serverDelivered === "number";
                  const oldCount = hasServerResult
                    ? (serverDelivered as number)
                    : (activeIncident?.fcmLogs || []).filter((l) => l.status === "DELIVERED").length;
                  const isQueued = activeIncident?.status === "QUEUED" || isOffline;
                  const isPending = activeIncident?.status === "DISPATCHED" && activeIncident?.delivered === undefined && !isOffline;

                  if (isQueued) {
                    return t("sos.fcmContactsDelivered", { delivered: oldCount, total: totalTargets });
                  }
                  if (isPending) {
                    return t("sos.sending");
                  }
                  if (notifiedCount === 0) {
                    return `${notifiedCount} of ${totalTargets}`;
                  }
                  return t("sos.fcmContactsDelivered", { delivered: notifiedCount, total: totalTargets });
                })()}
              </div>
            </div>
          </div>

          <div className="bg-rose-950/60 p-3 rounded-2xl border border-rose-700/60 flex items-center space-x-3 min-w-0">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0 break-words">
              <div className="text-[10px] text-rose-300 uppercase font-bold break-words">{t("sos.locationFix")}</div>
              <div className="font-bold text-white break-words max-w-full">{activeIncident.locationName === 'Location not yet available' ? t('dashboard.locationNotAvailable') : activeIncident.locationName}</div>
            </div>
          </div>

          <div className="bg-rose-950/60 p-3 rounded-2xl border border-rose-700/60 flex items-center space-x-3 min-w-0">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300 shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0 break-words">
              <div className="text-[10px] text-rose-300 uppercase font-bold break-words">{t("sos.micRecording")}</div>
              <div className="font-bold text-white break-words">{isRecordingAudio ? t("sos.activeBuffer") : t("sos.paused")}</div>
            </div>
          </div>
        </div>
      </div>

      <SmsFallbackPanel />

      {/* Emergency Controls Strip: Siren, Strobe, Mic, Emergency Speed-Dial */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Audible Siren Toggle */}
        <button
          onClick={handleToggleSiren}
          className={`p-5 rounded-3xl border text-left transition shadow-md flex items-center justify-between ${
            isSirenPlaying
              ? "bg-emergency text-white border-emergency shadow-red-900/30"
              : "bg-surface text-primary border-default hover:bg-surface-hover"
          }`}
        >
          <div className="flex items-center space-x-3">
            <div className={`p-3 rounded-2xl ${isSirenPlaying ? "bg-white/20" : "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"}`}>
              {isSirenPlaying ? <Volume2 className="w-6 h-6 animate-pulse" /> : <VolumeX className="w-6 h-6" />}
            </div>
            <div>
              <div className="font-extrabold text-sm">{t("sos.emergencySiren")}</div>
              <div className={`text-xs ${isSirenPlaying ? "text-rose-100" : "text-slate-500 dark:text-slate-400"}`}>
                {isSirenPlaying ? t("sos.alarmPlaying") : t("sos.tapSoundAlarm")}
              </div>
            </div>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${isSirenPlaying ? "bg-emergency text-white" : "bg-slate-100 text-text-muted"}`}>
            {isSirenPlaying ? t("sos.on") : t("sos.off")}
          </span>
        </button>

        {/* Visual Screen Strobe Light Toggle */}
        <button
          onClick={handleToggleStrobe}
          className={`p-5 rounded-3xl border text-left transition shadow-md flex items-center justify-between ${
            isStrobeActive
              ? "bg-warning text-primary border-warning shadow-amber-900/30"
              : "bg-surface text-primary border-default hover:bg-surface-hover"
          }`}
        >
          <div className="flex items-center space-x-3">
            <div className={`p-3 rounded-2xl ${isStrobeActive ? "bg-slate-950/20" : "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"}`}>
              <Zap className={`w-6 h-6 ${isStrobeActive ? "animate-bounce" : ""}`} />
            </div>
            <div>
              <div className="font-extrabold text-sm">{t("sos.strobeFlasher")}</div>
              <div className={`text-xs ${isStrobeActive ? "text-slate-900 font-bold" : "text-slate-500 dark:text-slate-400"}`}>
                {isStrobeActive ? t("sos.highIntensity") : t("sos.tapFlashScreen")}
              </div>
            </div>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${isStrobeActive ? "bg-emergency text-white" : "bg-slate-100 text-text-muted"}`}>
            {isStrobeActive ? t("sos.on") : t("sos.off")}
          </span>
        </button>

        {/* Mic Audio Recording Buffer */}
        <button
          onClick={handleToggleAudioRecord}
          className={`p-5 rounded-3xl border text-left transition shadow-md flex items-center justify-between ${
            isRecordingAudio
              ? "bg-accent text-white border-accent shadow-teal-900/30"
              : "bg-surface text-primary border-default hover:bg-surface-hover"
          }`}
        >
          <div className="flex items-center space-x-3">
            <div className={`p-3 rounded-2xl ${isRecordingAudio ? "bg-white/20" : "bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400"}`}>
              {isRecordingAudio ? <Mic className="w-6 h-6 animate-pulse" /> : <MicOff className="w-6 h-6" />}
            </div>
            <div>
              <div className="font-extrabold text-sm">{t("sos.micAudioBuffer")}</div>
              <div className={`text-xs ${isRecordingAudio ? "text-cyan-100" : "text-slate-500 dark:text-slate-400"}`}>
                {isRecordingAudio ? t("sos.recordingEvidence") : t("sos.tapToRecord")}
              </div>
            </div>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${isRecordingAudio ? "bg-emergency text-white" : "bg-slate-100 text-text-muted"}`}>
            {isRecordingAudio ? t("sos.rec") : t("sos.paused")}
          </span>
        </button>

      </div>

      {/* Emergency Services Speed Dial Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 mb-3">
          <div className="flex items-center space-x-2 min-w-0 flex-1 basis-40">
            <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white min-w-0">
              {t("sos.directHotlines")}
            </h3>
          </div>
          <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">{t("sos.oneTapSpeedDial")}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <a
            href="tel:15"
            className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 rounded-2xl text-center hover:bg-rose-100 dark:hover:bg-rose-900/60 transition group"
          >
            <div className="font-black text-rose-700 dark:text-rose-300 text-sm">{t("sos.police15Label")}</div>
            <div className="text-[10px] text-rose-600/80 dark:text-rose-400">{t("sos.madadgar")}</div>
          </a>

          <a
            href="tel:1122"
            className="p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 rounded-2xl text-center hover:bg-amber-100 dark:hover:bg-amber-900/60 transition group"
          >
            <div className="font-black text-amber-700 dark:text-amber-300 text-sm">{t("sos.rescue1122")}</div>
            <div className="text-[10px] text-amber-600/80 dark:text-amber-400">{t("sos.medicalAmbulance")}</div>
          </a>

          <a
            href="tel:1099"
            className="p-3 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/80 rounded-2xl text-center hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition group"
          >
            <div className="font-black text-indigo-700 dark:text-indigo-300 text-sm">{t("sos.womenSafety1099")}</div>
            <div className="text-[10px] text-indigo-600/80 dark:text-indigo-400">{t("sos.humanRights")}</div>
          </a>

          <a
            href="tel:911"
            className="p-3 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-center hover:bg-slate-200 dark:hover:bg-slate-700 transition group"
          >
            <div className="font-black text-slate-900 dark:text-white text-sm">{t("sos.globalSos911")}</div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">{t("sos.universalEmergency")}</div>
          </a>
        </div>
      </div>

      {/* Grid: FCM Dispatch Notification Logs + Live Google Map Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Automated Parent & Trusted Contacts Notification Trigger (FCM Push Logs) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 mb-4">
            <div className="flex items-center space-x-2 min-w-0 flex-1 basis-40">
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {t("sos.contactDispatch")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("sos.fcmLog")}
                </p>
              </div>
            </div>

            {(() => {
              const linkedGuardianCount = userProfile?.linkedGuardianUids?.length || 0;
              const notifiedCount = getNotifiedCount(activeIncident, contacts, linkedGuardianCount);
              const totalTargets = getTotalTargets(activeIncident, contacts, linkedGuardianCount);

              const logs = activeIncident?.fcmLogs || [];
              const totalLogs = logs.length;
              const hasPending = activeIncident?.status === "DISPATCHED" && activeIncident?.delivered === undefined && !isOffline;
              const hasFailed = logs.some(l => l.status === "FAILED");
              const hasNoDevice = logs.some(l => l.status === "NO_DEVICE_LINKED");
              const hasAnyTargets = Math.max(linkedGuardianCount, contacts.length) > 0;
              const noDeliveryResult = totalLogs === 0 && notifiedCount === 0;
              const alertNotDelivered = noDeliveryResult && hasAnyTargets && !hasPending && !isOffline;

              const badgeText = 
                activeIncident?.status === "QUEUED" || isOffline ? t("sos.waitingForInternet") :
                hasPending ? t("sos.sending") :
                noDeliveryResult ? (hasAnyTargets ? t("sos.status.alertNotDeliveredTitle") : t("sos.noContactsLinked")) :
                hasFailed ? "Delivery failed" :
                notifiedCount > 0 && totalLogs === 0 ? `${notifiedCount} of ${totalTargets} Delivered` :
                hasNoDevice && notifiedCount === 0 ? "No device linked" :
                hasNoDevice ? "Partial delivery" :
                `${notifiedCount}/${totalTargets} Delivered`;

              const badgeClass =
                activeIncident?.status === "QUEUED" || isOffline ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300" :
                hasPending ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 animate-pulse" :
                hasFailed || alertNotDelivered ? "bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300" :
                hasNoDevice && notifiedCount === 0 ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300" :
                hasNoDevice ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300" :
                "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300";

              return (
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 whitespace-nowrap ${badgeClass}`}>
                  {badgeText}
                </span>
              );
            })()}
          </div>

          <div className="space-y-3">
            {activeIncident?.fcmLogs && activeIncident.fcmLogs.length > 0 ? (
              activeIncident.fcmLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    {log.contactName}
                    <span className="text-[10px] text-slate-400 font-normal">({t(`dashboard.relationships.${String(log.relationship).toLowerCase()}`, { defaultValue: log.relationship })})</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                    ID: {log.fcmMessageId && typeof log.fcmMessageId === "string" && log.fcmMessageId.trim() !== "" ? log.fcmMessageId.split("/").pop() : "—"} • {log.contactPhone}
                  </div>
                </div>

                <div className="text-right">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    log.status === 'PENDING' ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 animate-pulse' :
                    log.status === 'DELIVERED' ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300' :
                    log.status === 'FAILED' ? 'bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300' :
                    'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}>
                    {log.status === 'PENDING' ? t("sos.sending") : 
                     log.status === 'DELIVERED' ? 'Delivered' : 
                     log.status === 'FAILED' ? 'Delivery failed' : 
                     'No device linked'}
                  </span>
                  <div className="text-[10px] text-slate-400 mt-1"><span dir="ltr">{log.timestamp}</span></div>
                </div>
              </div>
            ))
            ) : (
              (() => {
                const linkedGuardianCount = userProfile?.linkedGuardianUids?.length || 0;
                const notifiedCount = getNotifiedCount(activeIncident, contacts, linkedGuardianCount);

                if (notifiedCount > 0) {
                  return (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">
                          Linked guardians notified: {notifiedCount}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                          Push notification delivered successfully to linked guardian device(s)
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                          Delivered
                        </span>
                      </div>
                    </div>
                  );
                }
                return (
                  <div className="text-xs text-slate-500 dark:text-slate-400 text-center py-4">
                    {t("sos.noContactsLinked")}
                  </div>
                );
              })()
            )}
          </div>
        </div>

        {/* Live Emergency Map Location Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 mb-4">
              <div className="flex items-center space-x-2 min-w-0 flex-1 basis-40">
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
                  <Navigation className="w-5 h-5 animate-pulse" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    {t("sos.liveLocationFix")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("sos.coordinatesAttached")}
                  </p>
                </div>
              </div>

              <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0 whitespace-nowrap">
                ±{telemetry.gpsAccuracyMeters}m GPS Accuracy
              </span>
            </div>

            <div className="h-56 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950 relative">
                <MapContainer
                  center={[activeIncident.lat, activeIncident.lng]}
                  zoom={15}
                  zoomControl={false} scrollWheelZoom={false}
                  className="w-full h-full"
                >
                  <TileLayer
                    url={leafletTileLayer.url}
                    attribution={leafletTileLayer.attribution}
                    subdomains={leafletTileLayer.subdomains}
                  />
<ZoomControl position="bottomright" />
                  <Marker position={[activeIncident.lat, activeIncident.lng]}>
                    <Popup maxWidth={220} minWidth={140}>
                      <div className="font-bold">{t("sos.emergencyLocation")}</div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        {activeIncident.currentAddress}
                      </div>
                    </Popup>
                  </Marker>
                </MapContainer>
              </div>
            </div>

          </div>
      </div>

      {/* Incident Timeline Section */}
      <IncidentTimelineView
        incident={activeIncident}
        onAddCustomNote={handleAppendCustomTimelineNote}
      />

      {/* Active Incident Report Generator Modal */}
      {showReportModal && activeIncident && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[100] bg-primary/40 dark:bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-4xl w-full max-h-[calc(100dvh-2rem)] flex flex-col">
            <IncidentReportGenerator
              incident={activeIncident}
              userProfile={userProfile}
              telemetry={telemetry}
              onClose={() => setShowReportModal(false)}
            />
          </div>
        </div>,
        document.body
      )}

      {/* Resolve Safety Confirmation Modal */}
      {showResolveModal && (
        <div className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-5 animate-in zoom-in-95">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                {t("sos.confirmCancel")}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t("sos.resolveDescription", { id: activeIncident.id })}
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowResolveModal(false)}
                className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs transition"
              >
                {t("sos.keepActive")}
              </button>
              <button
                onClick={handleConfirmResolve}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-2xl text-xs shadow-lg shadow-emerald-900/30 transition"
              >
                {t("sos.yesSafe")}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
