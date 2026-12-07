import React from "react";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Battery,
  MapPin,
  Phone,
  MessageSquare,
  AlertTriangle,
  Bot,
  RefreshCw,
  CheckCircle2,
  Clock,
  Radio,
  Zap,
  ChevronRight,
  Sparkles,
  Users,
  Navigation,
  Key,
  Plus,
  ArrowUpRight,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { SimpleMarkdown } from "../common/SimpleMarkdown";
import { Trans, useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { Tooltip } from "../common/Tooltip";
import { formatLastSeen, formatUserName, formatZoneAddress } from "../../utils/geo";
import { formatReportDate } from "../../utils/formatReportDate";

export const DashboardScreen: React.FC<{ onOpenAiDrawer: () => void }> = ({ onOpenAiDrawer }) => {
  const { t } = useTranslation();
  const {
    userProfile,
    effectiveUserName,
    isProfileLoading,
    telemetry,
    contacts,
    safeZones,
    alerts,
    aiAssessment,
    isAiLoading,
    fetchAiAssessment,
    triggerSos,
    setCurrentTab,
    addAlert,
    geofenceStatuses,
    linkedMembers,
    watchers,
    setActiveMonitoredMemberId,
    updateProfile,
  } = useApp();

  const activeSafeZone = safeZones.find((z) => z.isActive) || safeZones[0];
  // Active zone the user is currently inside, read from the existing geofence
  // status state (no recomputation). Undefined when outside all active zones.
  const insideZone = safeZones.find((z) => z.isActive && geofenceStatuses[z.id]);
  const locationUnknown = !telemetry.currentLat || !telemetry.currentLng || telemetry.lastUpdatedTimestamp === "Never" || telemetry.locationPermissionForeground === "denied" || !telemetry.isGpsActive;
  const priorityContacts = contacts.slice(0, 3);
  const unresolvedAlerts = alerts.filter((a) => !a.isResolved);
  const isCodeGenerating = !userProfile.pairingCode || userProfile.pairingCode.toUpperCase() === "GA360-DEFAULT";

  const isAddressResolved = telemetry.currentAddress && telemetry.currentAddress !== "Waiting for GPS signal" && telemetry.currentAddress !== "Location not yet available";
  const resolvedAddress = isAddressResolved ? telemetry.currentAddress : t("dashboard.locationStillResolving");

  // Urdu UI: the "Generated at ..." line needs the Urdu UI font for the Urdu
  // words while the date/time digits stay left-to-right inside the RTL sentence.
  const isUrduUi = i18n.language === "ur";
  // Direction for the AI assessment quote and tip rows: derived from the
  // language the assessment was generated in, falling back to the app UI
  // language for the local baseline (which has no language field).
  const aiDir = ((aiAssessment as any)?.language ?? i18n.language ?? "en").startsWith("ur") ? "rtl" : "ltr";
  const generatedAtLabel = aiAssessment?.generatedAt
    ? formatReportDate(aiAssessment.generatedAt, Intl.DateTimeFormat().resolvedOptions().timeZone)
    : "";

  // Check if any linked member has active emergency
  const emergencyMember = linkedMembers.find((m) => m.isEmergencyActive);

  // Safety score color styling
  const score = aiAssessment?.safetyScore ?? 0;
  const getScoreColor = (s: number) => {
    if (s >= 80) return "text-primary border-slate-200 bg-surface";
    if (s >= 60) return "text-accent border-slate-200 bg-surface";
    return "text-emergency border-emergency/30 bg-emergency/10";
  };

  return (
    <div className="mobile-safe-width space-y-6 pb-32">
      {/* CRITICAL SOS ALERT BANNER FOR LINKED FAMILY MEMBERS */}
      {emergencyMember && (
        <div className="rounded-2xl bg-emergency text-on-accent p-4 sm:p-5 shadow-2xl animate-pulse relative overflow-hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="p-3 bg-white/20 rounded-xl shadow-lg">
              <AlertTriangle className="w-6 h-6 text-on-accent animate-bounce" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-white text-emergency">
                  {t("dashboard.criticalSos")}
                </span>
                <span className="text-xs text-on-accent/90 font-bold">
                  {emergencyMember.relationship ? t(`dashboard.relationships.${emergencyMember.relationship.toLowerCase()}`, { defaultValue: emergencyMember.relationship }) : t("dashboard.ward")} {t("dashboard.emergencyTriggered")}
                </span>
              </div>
              <h2 className="text-lg font-black tracking-tight text-on-accent mt-0.5">
                {formatUserName(emergencyMember.name)} activated {t("dashboard.panicSos")}!
              </h2>
              <p className="text-xs text-on-accent/80">
                {t("dashboard.locationLabel")}: {emergencyMember.telemetry?.currentAddress || t("dashboard.coordinatesBroadcast")}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 w-full sm:w-auto">
            <button
              onClick={() => {
                setActiveMonitoredMemberId(emergencyMember.id);
                setCurrentTab("tracking");
              }}
              className="flex-1 sm:flex-none px-4 py-2.5 bg-white text-emergency hover:bg-slate-50 font-extrabold text-xs rounded-xl shadow-lg transition flex items-center justify-center gap-1.5"
            >
              <Navigation className="w-4 h-4" />
              <span>{t("dashboard.tracking")}</span>
            </button>
            <a
              href={`tel:${emergencyMember.phone}`}
              className="px-4 py-2.5 bg-accent hover:bg-accent-hover text-on-accent font-extrabold text-xs rounded-xl shadow-lg transition flex items-center justify-center gap-1.5"
            >
              <Phone className="w-4 h-4" />
              <span>{t("dashboard.call")}</span>
            </a>
          </div>
        </div>
      )}

      {/* Top Welcome & Quick Telemetry Banner */}
      <div className="rounded-2xl p-4 sm:rounded-3xl sm:p-8 bg-surface border border-slate-200 text-primary shadow-sm relative overflow-hidden">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative z-10">
          <div>
            <div className="flex flex-col items-start gap-2">
              {isProfileLoading ? (
                <div className="h-5 w-20 bg-slate-100 animate-pulse rounded-lg"></div>
              ) : (
                <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-100 border border-slate-200 dark:border-slate-700 whitespace-nowrap w-fit">
                  {t("dashboard.role")}: {t(`auth.roles.${userProfile.role.toLowerCase()}`, { defaultValue: userProfile.role })}
                </span>
              )}
              {userProfile.hasSeenPairingTooltip ? (
                <span className="text-xs text-text-muted whitespace-nowrap w-fit inline-block">
                  {t("dashboard.pairingCode")}: <strong className="font-mono text-slate-900 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 dark:text-slate-100 inline-block whitespace-nowrap"><span dir="ltr" className="inline-block text-left whitespace-nowrap">{isProfileLoading ? "..." : (isCodeGenerating ? "Generating code..." : userProfile.pairingCode)}</span></strong>
                </span>
              ) : (
                <Tooltip
                  text={t("dashboard.pairingTooltip")}
                  onDismiss={() => updateProfile({ hasSeenPairingTooltip: true })}
                >
                  <span className="text-xs text-text-muted whitespace-nowrap w-fit inline-block">
                    {t("dashboard.pairingCode")}: <strong className="font-mono text-slate-900 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 dark:text-slate-100 inline-block whitespace-nowrap"><span dir="ltr" className="inline-block text-left whitespace-nowrap">{isProfileLoading ? "..." : (isCodeGenerating ? "Generating code..." : userProfile.pairingCode)}</span></strong>
                  </span>
                </Tooltip>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-primary mt-2">
              {isProfileLoading ? (
                <div className="h-9 w-64 bg-slate-100 animate-pulse rounded-lg"></div>
              ) : effectiveUserName ? (
                <Trans i18nKey="dashboard.welcomeBack" values={{ name: effectiveUserName }} components={{ bdi: <bdi /> }} />
              ) : (
                <>{t("dashboard.welcomeNeutral")}</>
              )}
            </h1>
            <p className="text-xs sm:text-sm text-text-muted mt-1 font-medium max-w-xl">
              {t("dashboard.autonomousMonitoring")}
            </p>
          </div>

          <button
            onClick={triggerSos}
            className="w-full sm:w-auto px-6 py-3.5 bg-emergency hover:bg-emergency-hover text-white font-bold text-sm rounded-xl shadow-lg border border-emergency transition transform hover:scale-105 active:scale-95 flex items-center justify-center gap-2.5 glow-pulse-sos shrink-0"
          >
            <AlertTriangle className="w-5 h-5 animate-bounce text-white" />
            <span>{t("dashboard.triggerSos")}</span>
          </button>
        </div>

        <div className="border-t border-black/5 dark:border-white/5 my-4"></div>

        {/* Live Telemetry Pill Row (Stats Grid) */}
        {/* Mobile Stat Cards Layout (< 640px) */}
        <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-1 gap-2 sm:hidden text-xs relative z-10">
          <div
            onClick={() => {
              setActiveMonitoredMemberId(null);
              setCurrentTab("tracking");
            }}
            className="flex flex-col bg-surface border border-default p-3 rounded-xl cursor-pointer hover:border-accent/50 transition"
            title={t("dashboard.openGpsTracking")}
          >
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-accent shrink-0" />
              <div className="text-[10px] text-text-muted uppercase font-bold tracking-wider whitespace-normal break-words">{t("dashboard.gpsTelemetry")}</div>
            </div>
            <div className="font-bold text-primary break-words gps-address-text whitespace-normal [overflow-wrap:anywhere] mt-1.5 text-start">
              <span style={{ unicodeBidi: "isolate" }} className="gps-address-value">{resolvedAddress}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 max-[359px]:grid-cols-1 gap-2">
            <div className="flex flex-col bg-surface border border-default p-3 rounded-xl">
              <div className="flex items-center space-x-2">
                <Battery className={`w-4 h-4 ${telemetry.batteryLevel < 20 ? 'text-red-500 animate-pulse' : 'text-slate-300'} shrink-0`} />
                <div className="text-[10px] text-text-muted uppercase font-bold tracking-wider whitespace-normal break-words">{t("dashboard.battery")}</div>
              </div>
              <div className="font-bold text-primary break-words mt-1.5 flex flex-col text-start">
                <span style={{ unicodeBidi: "isolate" }}>{telemetry.batteryLevel}%</span>
                {telemetry.isCharging && (
                  <span className="text-[10px] text-text-muted font-normal mt-0.5">{t("dashboard.charging")}</span>
                )}
              </div>
            </div>

            <div className="flex flex-col bg-surface border border-default p-3 rounded-xl">
              <div className="flex items-center space-x-2">
                <Radio className="w-4 h-4 text-accent shrink-0" />
                <div className="text-[10px] text-text-muted uppercase font-bold tracking-wider whitespace-normal break-words">{t("dashboard.geofenceStatus")}</div>
              </div>
              <div className="font-bold text-primary break-words mt-1.5 text-start">
                {safeZones.length === 0 ? (
                  t("dashboard.noSafeZones")
                ) : locationUnknown ? (
                  <span className="text-muted">{t("dashboard.locationUnavailable")}</span>
                ) : insideZone ? (
                  t("dashboard.inside", { zone: formatUserName(insideZone.name) })
                ) : (
                  <span className="text-amber-600 dark:text-amber-400">{t("dashboard.outsideSafeZones")}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col bg-surface border border-default p-3 rounded-xl">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-slate-300 shrink-0" />
              <div className="text-[10px] text-text-muted uppercase font-bold tracking-wider whitespace-normal break-words">{t("dashboard.encryption")}</div>
            </div>
            <div className="font-bold text-primary break-words mt-1.5 text-start">
              <span style={{ unicodeBidi: "isolate" }}>{t("dashboard.httpsSecure")}</span>
            </div>
          </div>
        </div>

        {/* Desktop Stat Cards Layout (>= 640px) - Stays as it is */}
        <div className="mt-6 pt-5 border-t border-slate-200 hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs relative z-10">
          <div className="flex items-center space-x-3 bg-surface border border-default p-4 rounded-xl">
            <Battery className={`w-4 h-4 ${telemetry.batteryLevel < 20 ? 'text-red-500 animate-pulse' : 'text-slate-300'} shrink-0`} />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-text-muted uppercase font-bold tracking-wider whitespace-normal break-words">{t("dashboard.battery")}</div>
              <div className="font-bold text-primary break-words flex flex-col text-start">
                <span style={{ unicodeBidi: "isolate" }}>{telemetry.batteryLevel}%</span>
                {telemetry.isCharging && (
                  <span className="text-[10px] text-text-muted font-normal mt-0.5">{t("dashboard.charging")}</span>
                )}
              </div>
            </div>
          </div>

          <div
            onClick={() => {
              setActiveMonitoredMemberId(null);
              setCurrentTab("tracking");
            }}
            className="flex items-center space-x-3 bg-surface border border-default p-4 rounded-xl cursor-pointer hover:border-accent/50 transition"
            title={t("dashboard.openGpsTracking")}
          >
            <MapPin className="w-4 h-4 text-accent shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-text-muted uppercase font-bold tracking-wider whitespace-normal break-words">{t("dashboard.gpsTelemetry")}</div>
              <div className="font-bold text-primary break-words gps-address-text whitespace-normal [overflow-wrap:anywhere] text-start"><span style={{ unicodeBidi: "isolate" }} className="gps-address-value">{resolvedAddress}</span></div>
            </div>
          </div>

          <div className="flex items-center space-x-3 bg-surface border border-default p-4 rounded-xl">
            <Radio className="w-4 h-4 text-accent shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-text-muted uppercase font-bold tracking-wider whitespace-normal break-words">{t("dashboard.geofenceStatus")}</div>
              <div className="font-bold text-primary break-words text-start">
                {safeZones.length === 0 ? (
                  t("dashboard.noSafeZones")
                ) : locationUnknown ? (
                  <span className="text-muted">{t("dashboard.locationUnavailable")}</span>
                ) : insideZone ? (
                  t("dashboard.inside", { zone: formatUserName(insideZone.name) })
                ) : (
                  <span className="text-amber-600 dark:text-amber-400">{t("dashboard.outsideSafeZones")}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3 bg-surface border border-default p-4 rounded-xl">
            <ShieldCheck className="w-4 h-4 text-slate-300 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-text-muted uppercase font-bold tracking-wider whitespace-normal break-words">{t("dashboard.encryption")}</div>
              <div className="font-bold text-primary break-words text-start">
                <span style={{ unicodeBidi: "isolate" }}>{t("dashboard.httpsSecure")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MONITORED FAMILY MEMBERS & WARDS STRIP */}
      <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm text-primary">
        <div className="guardian-feed-header flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2 sm:gap-4">
          <div className="guardian-feed-heading min-w-0 w-full sm:w-auto sm:flex-1">
            <h3 className="font-extrabold text-base text-primary flex items-center gap-2 flex-wrap">
              <Users className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <span className="text-teal-600 dark:text-teal-400 font-extrabold">{t("dashboard.linkedGuardianFeed")}</span>
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-start">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700">
                {t("dashboard.linked", { count: linkedMembers.length })}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                {t("dashboard.watchingYou", { count: watchers.length })}
              </span>
            </div>
            <p className="mt-2 text-xs text-text-muted">
              {t("dashboard.linkedFeedDescription")}
            </p>
          </div>

          <div className="flex justify-start sm:justify-end w-full sm:w-auto">
            <button
              onClick={() => setCurrentTab("profile")}
              className="guardian-feed-pair px-3 py-1.5 text-xs font-bold text-accent bg-surface-hover hover:bg-border border border-default rounded-xl transition flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-accent" />
              <span>{t("dashboard.pairMember")}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {linkedMembers.length === 0 ? (
            <div className="col-span-full p-4 rounded-xl bg-surface border border-default text-xs text-text-muted flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 overflow-hidden">
              <span dir={isUrduUi ? "rtl" : "auto"} className="w-full sm:flex-1 break-words whitespace-normal [overflow-wrap:anywhere]">{t("dashboard.noLinkedMembers")}</span>
              <button
                onClick={() => setCurrentTab("profile")}
                className="w-full sm:w-auto px-4 py-2.5 text-xs font-bold text-primary bg-surface-hover hover:bg-border border border-default rounded-xl transition flex items-center justify-center gap-1.5 shadow-sm shrink-0"
              >
                <span>{t("dashboard.enterPairingCode")}</span>
                <span>&rarr;</span>
              </button>
            </div>
          ) : (
            linkedMembers.map((m) => {
              const lastSeenVal = m.telemetry?.lastSeen || m.lastSeen;
              const battVal = m.telemetry?.batteryLevel;
              const formatted = formatLastSeen(lastSeenVal, battVal, (key, count) => t(key, count === undefined ? undefined : { count }));
              const isLowBatt = typeof battVal === 'number' && battVal > 0 && battVal < 20;
              return (
                <div
                  key={m.id}
                  onClick={() => {
                    setActiveMonitoredMemberId(m.id);
                    setCurrentTab("tracking");
                  }}
                  className={`w-full p-4 rounded-xl bg-surface border transition cursor-pointer flex items-center justify-between max-[359px]:flex-col max-[359px]:items-stretch ${
                    m.isEmergencyActive
                      ? "border-emergency bg-emergency/10 shadow-md shadow-emergency/10"
                      : "border-default hover:border-accent/50"
                  }`}
                >
                  <div className="min-w-0 flex items-center space-x-3 max-[359px]:w-full">
                    <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center font-bold text-on-accent text-sm shadow-md shrink-0">
                      {m.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-1.5 max-[359px]:flex-wrap max-[359px]:gap-1">
                        <h4 className="font-extrabold text-xs text-slate-900 dark:text-white max-[359px]:whitespace-nowrap max-[359px]:break-normal">{formatUserName(m.name)}</h4>
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-surface-hover text-accent whitespace-nowrap">
                          {t(`auth.roles.${m.role.toLowerCase()}`, { defaultValue: m.role })}
                        </span>
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase whitespace-nowrap ${formatted.isLive ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-500/20 text-slate-400"}`}>
                          {formatted.label}
                        </span>
                      </div>
                      <div className={`text-[10px] flex items-center gap-2 mt-0.5 ${formatted.muted ? "text-slate-400 opacity-80" : "text-text-muted"}`}>
                        <span className="flex items-center gap-1">
                          <Battery className={`w-3 h-3 ${isLowBatt ? "text-red-400" : formatted.muted ? "text-slate-400" : "text-emerald-400"}`} />
                          <span dir="ltr" className={formatted.muted ? "text-slate-400" : "text-slate-900 dark:text-white"}>{formatted.displayBattery}</span>
                        </span>
                        <span>•</span>
                        <span className="truncate max-w-[90px] text-slate-900 dark:text-white">
                          {(m.activeSafeZoneName && m.activeSafeZoneName !== "None" && m.activeSafeZoneName !== "Safe Perimeter") ? m.activeSafeZoneName.charAt(0).toUpperCase() + m.activeSafeZoneName.slice(1) : "--"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1 text-xs font-bold text-accent max-[359px]:w-full max-[359px]:justify-end max-[359px]:mt-2">
                    <Navigation className="w-3.5 h-3.5" />
                    <span className="text-[10px]">{t("dashboard.track")}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Safety Score Gauge & Agentic AI Guidance Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Safety Score Circular Gauge */}
        <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm flex flex-col items-center justify-center text-center relative">
          <div className="w-full flex justify-between items-center mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-accent" />
              {t("dashboard.liveSafetyIndex")}
            </span>
            <button
              onClick={() => fetchAiAssessment()}
              disabled={isAiLoading}
              className="p-2 text-muted hover:text-primary bg-surface-hover border border-default rounded-lg transition disabled:opacity-50"
              title={t("dashboard.recalculateScore")}
            >
              <RefreshCw className={`w-4 h-4 ${isAiLoading ? 'animate-spin text-accent' : ''}`} />
            </button>
          </div>

          {/* Gauge Graphic */}
          <div className="relative my-4 flex items-center justify-center">
            <svg className="w-44 h-44 transform -rotate-90 relative z-10">
              <circle
                cx="88"
                cy="88"
                r="72"
                stroke="currentColor"
                strokeWidth="12"
                className="text-border"
                fill="transparent"
              />
              <circle
                cx="88"
                cy="88"
                r="72"
                stroke="currentColor"
                strokeWidth="12"
                strokeDasharray={452}
                strokeDashoffset={aiAssessment === null ? 452 : 452 - (452 * score) / 100}
                strokeLinecap="round"
                className={`transition-all duration-1000 ${aiAssessment === null ? 'text-muted/30' : 'text-accent'}`}
                fill="transparent"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
              <span dir="ltr" className="text-5xl font-extrabold text-on-surface tracking-tighter">
                {aiAssessment === null ? "--" : score}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted mt-0.5">
                {t("dashboard.points")}
              </span>
            </div>
          </div>

          <div className={`px-4 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border ${aiAssessment === null || aiAssessment?.source === "local-fallback" || aiAssessment?.source === "fallback" ? 'bg-slate-100 text-slate-600 border-slate-200' : getScoreColor(score)}`}>
            {aiAssessment === null ? t("dashboard.evaluating") : aiAssessment?.source === "local-fallback" || aiAssessment?.source === "fallback" ? t("dashboard.localBaseline") : (aiAssessment?.statusCategory === "OPTIMAL" ? t("dashboard.optimal") : (aiAssessment?.statusCategory ? t(`statusLabels.${aiAssessment.statusCategory.toLowerCase()}`, { defaultValue: aiAssessment.statusCategory }) : t("dashboard.optimalSafety")))}
          </div>

          <p dir="auto" className="text-xs text-muted mt-3 leading-relaxed font-medium text-start">
            {aiAssessment === null ? t("dashboard.evaluatingDescription") : aiAssessment?.source === "local-fallback" || aiAssessment?.source === "fallback" ? t("dashboard.localBaselineDescription") : t("dashboard.safetyScoreDescription")}
          </p>
        </div>

        {/* Agentic AI Guardian Summary */}
        <div aria-busy={isAiLoading ? "true" : "false"} className="mobile-safe-width lg:col-span-2 bg-surface border border-default text-primary rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm flex flex-col justify-between relative">
          <div>
            <div className="mobile-ai-header flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2 sm:gap-4">
              <div className="min-w-0 flex items-center space-x-3 w-full sm:w-auto sm:flex-1">
                <div className="w-10 h-10 rounded-xl bg-surface-hover border border-default flex items-center justify-center text-accent shadow-md shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="mobile-ai-title font-extrabold text-base tracking-tight text-primary flex items-center gap-2">
                    {t("dashboard.aiAssessment")}
                    {!(aiAssessment === null || aiAssessment?.source === "local-fallback" || aiAssessment?.source === "fallback") && (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-accent/10 text-accent border border-accent/30">
                        Gemini 3.6 Flash
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-muted">
                    {aiAssessment === null ? t("dashboard.evaluating") : aiAssessment?.source === "local-fallback" || aiAssessment?.source === "fallback" ? t("dashboard.localBaseline") : t("dashboard.contextualEvaluation")}
                  </p>
                  {isAiLoading && (
                    <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-accent/10 text-accent border border-accent/30 animate-pulse">
                      {t("dashboard.updating")}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex justify-start sm:justify-end w-full sm:w-auto">
                <button
                  onClick={onOpenAiDrawer}
                  className="flex items-center space-x-1.5 px-3.5 py-2 text-xs font-bold bg-accent hover:bg-accent-hover text-on-accent rounded-xl shadow-md border border-accent/30 transition transform hover:scale-105 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-on-accent" />
                  <span>{t("dashboard.chatWithAi")}</span>
                </button>
              </div>
            </div>

            {aiAssessment === null ? (
              <div className="p-4 bg-surface rounded-xl border border-default space-y-2 animate-pulse">
                <div className="h-3 bg-surface-hover rounded w-3/4"></div>
                <div className="h-3 bg-muted rounded w-1/2"></div>
              </div>
            ) : aiAssessment?.source === "local-fallback" || aiAssessment?.source === "fallback" ? (
              <div className="p-4 bg-surface-hover rounded-xl border border-default space-y-3">
                <h4 className="text-xs font-bold text-primary uppercase tracking-wider">{t("dashboard.basicSafetyTips")}</h4>
                <ul dir="auto" className="space-y-2 text-start" style={{ textAlign: "start" }}>
                  <li dir={aiDir} className="flex items-start gap-2 text-xs text-muted font-medium text-start" style={{ textAlign: "start" }}>
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 text-start" style={{ textAlign: "start" }}>
                      <SimpleMarkdown content={t("dashboard.baselineTipCharge")} />
                    </div>
                  </li>
                  <li dir={aiDir} className="flex items-start gap-2 text-xs text-muted font-medium text-start" style={{ textAlign: "start" }}>
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 text-start" style={{ textAlign: "start" }}>
                      <SimpleMarkdown content={t("dashboard.baselineTipContacts")} />
                    </div>
                  </li>
                  <li dir={aiDir} className="flex items-start gap-2 text-xs text-muted font-medium text-start" style={{ textAlign: "start" }}>
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 text-start" style={{ textAlign: "start" }}>
                      <SimpleMarkdown content={t("dashboard.baselineTipTracking")} />
                    </div>
                  </li>
                </ul>
                <p className="text-[11px] text-muted italic pt-1">{t("dashboard.tapReanalyze")}</p>
              </div>
            ) : (
              <div>
                <div dir={aiDir} className="ai-assessment-text text-xs text-primary leading-relaxed bg-surface-hover p-4 rounded-xl border border-default font-medium text-start whitespace-normal [overflow-wrap:anywhere] break-words" style={{ textAlign: "start" }}>
                  <SimpleMarkdown content={`"${aiAssessment?.assessment || t("dashboard.defaultAssessment")}"`} />
                </div>
                {aiAssessment?.generatedAt && (
                  <div
                    className="generated-at-line mt-2 text-[10px] text-text-muted font-mono"
                    dir={isUrduUi ? "rtl" : "auto"}
                  >
                    {t("dashboard.generatedAt", {
                      time: isUrduUi
                        ? `\u2066${generatedAtLabel}\u2069`
                        : generatedAtLabel,
                    })}
                  </div>
                )}
                {Boolean((aiAssessment as any)?.language && (aiAssessment as any).language !== i18n.language) && (
                  <p className="text-[11px] text-amber-500 italic mt-2" dir="auto">{t("dashboard.languageMismatchNote")}</p>
                )}
              </div>
            )}

            {/* Actionable Tips List */}
            {!(aiAssessment === null || aiAssessment?.source === "local-fallback" || aiAssessment?.source === "fallback") && (
              <div className="mt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
                  {t("dashboard.recommendedProtocols")}
                </span>
                <ul dir="auto" className="mt-2 space-y-2 text-start" style={{ textAlign: "start" }}>
                  {aiAssessment?.actionableTips?.map((tip, idx) => (
                    <li key={idx} dir={aiDir} className="flex items-start gap-2 text-xs text-muted font-medium text-start" style={{ textAlign: "start" }}>
                      <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0 text-start" style={{ textAlign: "start" }}>
                        <SimpleMarkdown content={tip} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-5 pt-3.5 border-t border-default flex justify-end items-center text-xs text-muted">
            <button
              onClick={() => fetchAiAssessment()}
              className="text-accent hover:text-accent-hover font-bold transition flex items-center gap-1"
            >
              <span>{t("dashboard.reanalyze")}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>

      {/* Emergency Contacts Quick Access Bar */}
      <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2 sm:gap-4">
          <div className="min-w-0">
            <h3 className="font-extrabold text-base text-primary">
              {t("dashboard.trustedGuardians")}
            </h3>
            <p className="text-xs text-text-muted">
              {t("dashboard.guardiansDescription")}
            </p>
          </div>
          <div className="flex justify-start sm:justify-end w-full sm:w-auto">
            <button
              onClick={() => setCurrentTab("contacts")}
              className="text-xs font-bold text-accent hover:text-accent-hover flex items-center gap-1 transition whitespace-nowrap"
            >
              <span>{t("dashboard.manageGuardians", { count: contacts.length })}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {priorityContacts.map((contact) => (
            <div
              key={contact.id}
              className="p-4 rounded-xl bg-muted border border-default flex items-center justify-between transition hover:border-accent/50"
            >
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-on-accent text-xs shadow-md border border-accent/30 bg-accent"
                >
                  P{contact.priority}
                </div>
                <div>
                  <h4 className="font-bold text-xs text-primary truncate max-w-[110px]">
                    {formatUserName(contact.name)}
                  </h4>
                  <span className="text-[10px] text-text-muted block font-medium">
                    {contact.relationship ? t(`dashboard.relationships.${contact.relationship.toLowerCase()}`, { defaultValue: contact.relationship }) : contact.relationship} • {contact.phone}
                  </span>
                </div>
              </div>

              <div className="flex space-x-1.5">
                <a
                  href={`tel:${contact.phone}`}
                  className="p-2 rounded-xl bg-surface-hover text-primary hover:border-accent/50 border border-default transition"
                  title={t("dashboard.callContact", { name: formatUserName(contact.name) })}
                >
                  <Phone className="w-4 h-4 text-accent" />
                </a>
                <a
                  href={`sms:${contact.phone}?body=GuardianAI%20SOS%20Alert`}
                  className="p-2 rounded-xl bg-surface-hover text-primary hover:border-accent/50 border border-default transition"
                  title={t("dashboard.smsContact", { name: formatUserName(contact.name) })}
                >
                  <MessageSquare className="w-4 h-4 text-accent" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Safe Zones Overview & Recent Alerts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Safe Zones Quick Card */}
        <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2 sm:gap-4">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-surface-hover text-accent border border-default shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm text-primary">
                  {t("dashboard.safeZonesStatus")}
                </h3>
                <p className="text-xs text-muted">{t("dashboard.verifiedPerimeters")}</p>
              </div>
            </div>
            <div className="flex justify-start sm:justify-end w-full sm:w-auto">
              <button
                onClick={() => setCurrentTab("safezones")}
                className="text-xs font-bold text-accent hover:text-accent-hover whitespace-nowrap"
              >
                {t("dashboard.openRadar")}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {safeZones.map((zone) => (
              <div
                key={zone.id}
                className="p-4 rounded-xl border border-default bg-surface flex flex-wrap items-center gap-2 text-xs transition"
              >
                <div className="flex-1 min-w-[10rem] whitespace-normal">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-primary">{zone.name ? zone.name.charAt(0).toUpperCase() + zone.name.slice(1) : ""}</span>
                    {zone.category && zone.name && zone.category.trim().toLowerCase() !== zone.name.trim().toLowerCase() && (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-muted text-primary border border-default">
                        {t(`safeZones.categories.${zone.category}`, { defaultValue: zone.category })}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted mt-0.5 font-medium min-w-0 break-words">
                    {t("dashboard.radius")}: <span dir="ltr">{zone.radiusMeters}m</span> • <span dir="auto" style={{ unicodeBidi: "isolate" }}>{formatZoneAddress(zone.address)}</span>
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 ${
                    !zone.isActive
                      ? "bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600"
                      : locationUnknown
                        ? "bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600"
                        : geofenceStatuses[zone.id]
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                          : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                  }`}
                >
                  {!zone.isActive ? t("dashboard.inactive") : locationUnknown ? t("dashboard.unknown") : (geofenceStatuses[zone.id] ? t("dashboard.insideZone") : t("dashboard.outsideZone"))}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Alerts Feed */}
        <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2 sm:gap-4">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-surface-hover text-red-400 border border-default shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm text-primary">
                  {t("dashboard.alertsFeed")}
                </h3>
                <p className="text-xs text-muted">{t("dashboard.alertsDescription")}</p>
              </div>
            </div>
            {unresolvedAlerts.length > 0 && (
              <div className="flex justify-start sm:justify-end w-full sm:w-auto">
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-red-600 text-white whitespace-nowrap">
                  {t("dashboard.activeAlerts", { count: unresolvedAlerts.length })}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {alerts.length === 0 ? (
              <div className="text-center py-8 text-xs text-muted font-medium">
                {t("dashboard.noAlerts")}
              </div>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="p-4 rounded-xl border border-default bg-surface text-xs space-y-1 transition"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-bold ${
                        alert.severity === "CRITICAL"
                          ? "text-red-400"
                          : "text-primary"
                      }`}
                    >
                      {alert.type === "INCIDENT_RESOLVED" && alert.title === "Emergency Resolved" ? t("dashboard.alertTypes.INCIDENT_RESOLVED", { defaultValue: "Emergency Resolved" }) : alert.title}
                    </span>
                    <span className="text-[10px] text-muted flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" /> <span dir="ltr">{alert.timestamp}</span>
                    </span>
                  </div>
                  <p className="text-muted text-[11px] font-medium" dir="auto">{alert.description === "Your incident has been marked as safe." ? t("dashboard.incidentSafeDesc", { defaultValue: "Your incident has been marked as safe." }) : alert.description}</p>
                  <div className="text-[10px] text-muted pt-1 flex justify-between flex-wrap gap-2 font-mono">
                    <span className="min-w-0 break-words">📍 {alert.locationName}</span>
                    <span className="font-bold uppercase text-accent shrink-0 whitespace-nowrap">
                      {alert.type === "SOS_PANIC" ? t("dashboard.alertTypes.SOS_PANIC", { defaultValue: "Emergency SOS" }) :
                       alert.type === "CHECKIN_SAFE" ? t("dashboard.alertTypes.CHECKIN_SAFE", { defaultValue: "Safe Check-In" }) :
                       alert.type === "INCIDENT_RESOLVED" ? t("dashboard.alertTypes.INCIDENT_RESOLVED", { defaultValue: "Emergency Resolved" }) :
                       alert.type === "GUARDIAN_LINK" ? t("dashboard.alertTypes.GUARDIAN_LINK", { defaultValue: "Guardian Link" }) :
                       alert.type === "GEOFENCE_EXIT" ? t("dashboard.alertTypes.GEOFENCE_EXIT", { defaultValue: "Geofence Exit" }) :
                       alert.type === "GEOFENCE_ENTRY" ? t("dashboard.alertTypes.GEOFENCE_ENTRY", { defaultValue: "Geofence Entry" }) :
                       alert.type === "LOW_BATTERY" ? t("dashboard.alertTypes.LOW_BATTERY", { defaultValue: "Low Battery" }) :
                       alert.type === "INACTIVITY" ? t("dashboard.alertTypes.INACTIVITY", { defaultValue: "Inactivity" }) :
                       alert.type === "AI_RISK_WARN" ? t("dashboard.alertTypes.AI_RISK_WARN", { defaultValue: "AI Risk Warning" }) :
                       alert.type === "VOICE_TRIGGER" ? t("dashboard.alertTypes.VOICE_TRIGGER", { defaultValue: "Voice Trigger" }) :
                       alert.type === "CHECKIN_EXPIRED" ? t("dashboard.alertTypes.CHECKIN_EXPIRED", { defaultValue: "Check-In Expired" }) : alert.type}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
};
