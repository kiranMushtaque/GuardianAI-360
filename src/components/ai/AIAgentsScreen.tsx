import React, { useState, useEffect, useRef } from "react";
import {
  Bot,
  Brain,
  ShieldAlert,
  Navigation,
  Activity,
  MessageSquare,
  FileText,
  Send,
  RefreshCw,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Play,
  Layers,
  Sparkles,
  PhoneCall,
  Lock,
  Radio,
  Sliders,
  Compass,
  Database,
  Share2,
  Copy,
  Check,
  User,
  ShieldCheck,
  Info,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { AIChatMessage } from "../../types";
import { IncidentReportGenerator } from "../reports/IncidentReportGenerator";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { authedFetch } from "../../utils/authedFetch";
import { SimpleMarkdown } from "../common/SimpleMarkdown";
import { getHaversineDistanceMeters } from "../../utils/geo";

type AgentTabId =
  | "chief"
  | "emergency"
  | "location"
  | "risk"
  | "communication"
  | "report_assistant";

export const AIAgentsScreen: React.FC = () => {
  const { t, i18n: translationI18n } = useTranslation();
  const activeI18n = i18n || translationI18n;
  const { userProfile, effectiveUserName, telemetry, updateTelemetry, safeZones, alerts, contacts, activeIncident, isSosActive, addAlert, isSuddenSpeedIncreaseDetected, aiAssessment, sosRecipientCount } = useApp();
  const guardianCount = sosRecipientCount;
  const currentAddress = telemetry.currentAddress?.trim() || "";
  const isGpsFixAvailable =
    telemetry.isGpsActive &&
    Number.isFinite(telemetry.currentLat) &&
    Number.isFinite(telemetry.currentLng) &&
    !(telemetry.currentLat === 0 && telemetry.currentLng === 0);
  const hasResolvedAddress =
    Boolean(currentAddress) &&
    currentAddress !== "Waiting for GPS signal" &&
    currentAddress !== "Location not yet available";
  const resolvedAddress = hasResolvedAddress ? currentAddress : "";
  const nearestSafeZone = isGpsFixAvailable
    ? safeZones
        .filter(
          (zone) =>
            zone.isActive &&
            Number.isFinite(zone.lat) &&
            Number.isFinite(zone.lng) &&
            Number.isFinite(zone.radiusMeters),
        )
        .map((zone) => ({
          zone,
          distanceFromBoundary: Math.max(
            0,
            getHaversineDistanceMeters(
              telemetry.currentLat,
              telemetry.currentLng,
              zone.lat,
              zone.lng,
            ) - zone.radiusMeters,
          ),
        }))
        .sort((a, b) => a.distanceFromBoundary - b.distanceFromBoundary)[0]
    : undefined;
  const safeZoneDistance = nearestSafeZone?.distanceFromBoundary;

  const [activeTab, setActiveTab] = useState<AgentTabId>("chief");

  // Summary cards in the Chief Agent tab reuse the exact same state change as
  // the tab buttons, then smoothly bring the agent detail area back to the top.
  const detailAreaRef = useRef<HTMLDivElement>(null);
  const [detailScrollSignal, setDetailScrollSignal] = useState(0);

  const formatChiefStatus = (rawStatus?: string): string => {
    if (!rawStatus) return t("ai.notEvaluatedYet");
    const statusMap: Record<string, string> = {
      ACTIVE_MONITORING: t("ai.chiefStatuses.activeMonitoring"),
      OPTIMAL_STABLE: t("ai.chiefStatuses.optimalStable"),
      ELEVATED_WATCH: t("ai.chiefStatuses.elevatedWatch"),
      TACTICAL_ALERT: t("ai.chiefStatuses.tacticalAlert"),
      CRITICAL_THREAT: t("ai.chiefStatuses.criticalThreat"),
      CRITICAL_THREAT_ORCHESTRATED: t("ai.chiefStatuses.criticalThreatOrchestrated"),
    };
    const upper = rawStatus.toUpperCase();
    if (statusMap[upper]) {
      return statusMap[upper];
    }
    const withSpaces = rawStatus.replace(/_/g, " ").trim();
    if (!withSpaces) return rawStatus;
    return withSpaces.charAt(0).toUpperCase() + withSpaces.slice(1).toLowerCase();
  };

  const getChiefSummaryText = (summary?: string): string => {
    if (!summary) return t("ai.runAuditStatus");
    if (summary.includes("parsed fallback")) {
      return t("ai.chiefFallbackNote");
    }
    return summary;
  };

  const selectAgentTabFromCard = (tabId: AgentTabId) => {
    setActiveTab(tabId);
    setDetailScrollSignal((previous) => previous + 1);
  };

  useEffect(() => {
    if (detailScrollSignal === 0) return;
    const frame = requestAnimationFrame(() => {
      detailAreaRef.current?.scrollIntoView?.({
        behavior: "smooth",
        block: "start",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [detailScrollSignal]);

  // 1. CHIEF AGENT STATE
  const [orchestrating, setOrchestrating] = useState(false);
  const [orchestrationData, setOrchestrationData] = useState<any>(null);

  // 2. EMERGENCY AGENT STATE
  const [tacticalScenario, setTacticalScenario] = useState("Unfollowed while walking home late");
  const [threatLevel, setThreatLevel] = useState("ELEVATED");
  const [loadingTactics, setLoadingTactics] = useState(false);
  const [tacticsData, setTacticsData] = useState<any>(null);
  const tacticalScenarioLabels: Record<string, string> = {
    "Unfollowed while walking home late": t("ai.scenarios.followed"),
    "Public transport harassment or aggression": t("ai.scenarios.transport"),
    "Suspected house break-in / intruder outside": t("ai.scenarios.intruder"),
    "Stranded vehicle in isolated area": t("ai.scenarios.stranded"),
  };

  // 3. LOCATION AGENT STATE
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [locationData, setLocationData] = useState<any>(null);

  // 4. RISK AGENT STATE
  const [simulatedNight, setSimulatedNight] = useState(telemetry.isNightTime);
  const [simulatedBattery, setSimulatedBattery] = useState(telemetry.batteryLevel);
  const [batteryUserModified, setBatteryUserModified] = useState(false);
  const [loadingRisk, setLoadingRisk] = useState(false);
  const [riskData, setRiskData] = useState<any>(null);

  useEffect(() => {
    if (!batteryUserModified) {
      setSimulatedBattery(telemetry.batteryLevel);
    }
  }, [telemetry.batteryLevel, batteryUserModified]);

  // 5. COMMUNICATION AGENT STATE
  const [commFormatData, setCommFormatData] = useState<any>(null);
  const [copiedSms, setCopiedSms] = useState(false);

  // 6. REPORT & ASSISTANT AGENT STATE
  const [reportData, setReportData] = useState<any>(null);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [showInteractivePdf, setShowInteractivePdf] = useState(false);

  // Chat Assistant
  const [chatMessages, setChatMessages] = useState<AIChatMessage[]>([
    {
      id: "m_1",
      role: "assistant",
      content: effectiveUserName ? t("ai.initialGreeting", { name: effectiveUserName }) : t("ai.initialGreetingNeutral"),
      timestamp: t("ai.justNow"),
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    const handleLangChange = () => {
      setChatMessages((prev) => {
        if (prev.length === 1 && prev[0].role === "assistant") {
          return [
            {
              ...prev[0],
              content: effectiveUserName ? t("ai.initialGreeting", { name: effectiveUserName }) : t("ai.initialGreetingNeutral"),
            },
          ];
        }
        return prev;
      });
    };
    i18n.on('languageChanged', handleLangChange);
    return () => {
      i18n.off('languageChanged', handleLangChange);
    };
  }, [effectiveUserName, t]);

  // CHIEF AGENT EXECUTION
  const runChiefOrchestrator = async () => {
    setOrchestrating(true);
    try {
      const res = await authedFetch("/api/ai/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userRole: userProfile.role,
          locationName: resolvedAddress,
          currentAddress: resolvedAddress,
          batteryLevel: telemetry.batteryLevel,
          isNightTime: telemetry.isNightTime,
          isSosActive,
          speed: telemetry.speedKmH,
          safeZoneStatus: safeZones.some((z) => z.isActive) ? "Inside Configured Perimeter" : "Unmonitored Zone",
          guardianCount,
          language: i18n.language,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setOrchestrationData(data);
      } else {
        let errData: any = {};
        try { errData = await res.json(); } catch {}
        if (res.status === 429 || errData.code === "AI_DAILY_LIMIT") {
          setOrchestrationData({
            chiefStatus: t("dashboard.activeMonitoring"),
            summary: t("ai.chiefSummary"),
            riskScore: 85,
            primaryRecommendation: t("ai.primaryRecommendation"),
            source: "local-fallback",
          });
        }
      }
    } catch (e) {
      console.warn("Orchestration notice:", e);
    } finally {
      setOrchestrating(false);
    }
  };

  // EMERGENCY AGENT TACTICS EXECUTION
  const fetchEmergencyTactics = async () => {
    setLoadingTactics(true);
    try {
      const res = await authedFetch("/api/ai/emergency-tactics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario: tacticalScenario,
          threatLevel,
          guardianCount,
          language: i18n.language,
          familyLocationScript: t("ai.familyLocationScript"),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setTacticsData(data);
      } else {
        let errData: any = {};
        try { errData = await res.json(); } catch {}
        if (res.status === 429 || errData.code === "AI_DAILY_LIMIT") {
          setTacticsData({
            scenario: tacticalScenario || t("ai.generalPeril"),
            tacticalSteps: [
              t("ai.dailyLimitNotice"),
              t("ai.tacticalFallbackStep"),
              t("ai.tacticalFallbackSos"),
              t("ai.tacticalFallbackContact")
            ],
            deescalationPhrase: t("ai.familyLocationScript"),
            source: "local-fallback",
          });
        }
      }
    } catch (e) {
      console.warn("Tactics notice:", e);
    } finally {
      setLoadingTactics(false);
    }
  };

  // LOCATION AGENT EXECUTION
  const fetchLocationAnalysis = async () => {
    setLoadingLocation(true);
    try {
      const res = await authedFetch("/api/ai/location-anomaly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: isGpsFixAvailable ? telemetry.currentLat : null,
          lng: isGpsFixAvailable ? telemetry.currentLng : null,
          address: resolvedAddress,
          speed: isGpsFixAvailable ? telemetry.speedKmH : null,
          safeZoneDistance: safeZoneDistance ?? null,
          nearestSafeHaven: nearestSafeZone
            ? `${nearestSafeZone.zone.name} (${Math.round(safeZoneDistance ?? 0)}m away)`
            : undefined,
          suddenSpeedIncrease: isSuddenSpeedIncreaseDetected,
        }),
      });
      const data = await res.json();
      setLocationData(data);
      if (data.isExtremeRisk) {
        addAlert({
          title: t("ai.unusualMovementTitle"),
          description: t("ai.unusualMovementDescription", { name: userProfile.name }),
          severity: "INFO",
          locationName: telemetry.currentAddress,
          lat: telemetry.currentLat,
          lng: telemetry.currentLng,
          isResolved: false,
          type: "CHECKIN_SAFE",
        });
      }
    } catch (e) {
      console.warn("Location analysis notice:", e);
    } finally {
      setLoadingLocation(false);
    }
  };

  // RISK AGENT EXECUTION
  const runRiskAssessment = async () => {
    if (!resolvedAddress) {
      setRiskData({
        safetyScore: 85,
        statusCategory: "OPTIMAL",
        assessment: t("dashboard.localBaselineDescription"),
        actionableTips: [],
        source: "local-fallback",
      });
      return;
    }

    setLoadingRisk(true);
    try {
      const res = await authedFetch("/api/ai/assess-risk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userRole: userProfile.role,
          currentAddress: resolvedAddress,
          batteryLevel: simulatedBattery,
          isNightTime: simulatedNight,
          nearbyAlertsCount: alerts.length,
          userPrompt: "Assess dynamic risk and multi-factor safety index.",
          guardianCount,
          language: i18n.language,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setRiskData(data);
      } else {
        let errData: any = {};
        try { errData = await res.json(); } catch {}
        if (res.status === 429 || errData.code === "AI_DAILY_LIMIT") {
          setRiskData({
            safetyScore: 85,
            statusCategory: "OPTIMAL",
            assessment: t("ai.assessmentUnavailable"),
            actionableTips: [
              t("dashboard.baselineTipCharge"),
              t("dashboard.baselineTipContacts"),
              t("dashboard.baselineTipTracking")
            ],
            source: "local-fallback",
          });
        }
      }
    } catch (e) {
      console.warn("Risk assessment notice:", e);
    } finally {
      setLoadingRisk(false);
    }
  };

  // COMMUNICATION AGENT FORMATTING
  const formatCommunicationPayload = async () => {
    try {
      const res = await authedFetch("/api/ai/format-communication", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userProfile,
          address: telemetry.currentAddress,
          batteryLevel: telemetry.batteryLevel,
          incidentType: isSosActive ? "ACTIVE_SOS_PANIC" : "ROUTINE_GPS_SYNC",
          isSosActive,
          previewTitle: t("ai.locationUpdateTitle"),
          previewBody: t("ai.locationUpdateMessage", { name: userProfile.name || "User" }),
          previewLabel: t("ai.previewOnly"),
        }),
      });
      const data = await res.json();
      setCommFormatData(data);
    } catch (e) {
      console.warn("Comm format notice:", e);
    }
  };

  // REPORT AGENT GENERATION
  const isGeneratingReportRef = useRef(false);
  const generateOfficialReport = async () => {
    if (isGeneratingReportRef.current) return;
    isGeneratingReportRef.current = true;
    setGeneratingReport(true);
    try {
      const riskAgentScore = riskData?.source === "gemini-3.6-flash"
        ? riskData.safetyScore
        : null;
      const assessmentScore =
        aiAssessment?.source === "gemini-3.6-flash" &&
        aiAssessment.statusCategory !== "AI_CONSENT_DECLINED" &&
        !aiAssessment.fallbackReason
          ? aiAssessment.safetyScore
          : null;
      let reportTelemetry = telemetry;
      if (typeof navigator !== "undefined" && "getBattery" in navigator) {
        try {
          const battery = await (navigator as Navigator & {
            getBattery: () => Promise<{ level: number; charging: boolean }>;
          }).getBattery();
          reportTelemetry = {
            ...telemetry,
            batteryLevel: Math.round(battery.level * 100),
            isCharging: battery.charging,
          };
          updateTelemetry({
            batteryLevel: reportTelemetry.batteryLevel,
            isCharging: reportTelemetry.isCharging,
          });
        } catch (error) {
          console.warn("Live battery refresh for report failed:", error);
        }
      }
      const res = await authedFetch("/api/ai/generate-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userProfile,
          safeZonesCount: safeZones.length,
          activeAlertsCount: alerts.length,
          telemetry: reportTelemetry,
          contacts,
          sosRecipientCount,
          noneConfiguredLabel: t("report.noneConfigured"),
          sosRecipientsLabel: t("report.sosRecipients"),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          alerts,
          safetyScore: riskAgentScore ?? assessmentScore ?? null,
          notEvaluatedYetLabel: t("ai.notEvaluatedYet"),
          language: i18n.language,
        }),
      });
      const data = await res.json();
      setReportData(data);
    } catch (e) {
      console.warn("Report notice:", e);
    } finally {
      isGeneratingReportRef.current = false;
      setGeneratingReport(false);
    }
  };

  // ASSISTANT AGENT CHAT SEND — respects the user's AI chat data consent.
  const aiChatEnabled = userProfile.consentPreferences?.shareAiConversations !== false;

  const handleChatSend = async (promptToSend?: string) => {
    const text = promptToSend || chatInput;
    if (!text.trim() || chatLoading) return;

    if (!aiChatEnabled) {
      const blockedMsg: AIChatMessage = {
        id: "ai_blocked_" + Date.now().toString(36),
        role: "assistant",
        content:
          t("ai.chatDisabledMessage"),
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setChatMessages((prev) => [...prev, blockedMsg]);
      setChatInput("");
      return;
    }

    const userMsg: AIChatMessage = {
      id: "u_" + Date.now().toString(36),
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setChatLoading(true);

    try {
      const res = await authedFetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...chatMessages, userMsg],
          userRole: userProfile.role,
          guardianCount,
          context: {
            battery: telemetry.batteryLevel,
            location: resolvedAddress,
            address: resolvedAddress,
            isNight: telemetry.isNightTime,
            guardianCount,
          },
          language: i18n.language,
        }),
      });

      if (res.ok) {
        let data: { reply?: string };
        try {
          const responseData: unknown = await res.json();
          if (!responseData || typeof responseData !== "object" || Array.isArray(responseData)) {
            throw new Error("Chat response was not a JSON object.");
          }
          data = {
            reply: "reply" in responseData && typeof responseData.reply === "string"
              ? responseData.reply
              : undefined,
          };
        } catch (error) {
          console.error("Chat response parse error:", error);
          const invalidResponseMsg: AIChatMessage = {
            id: "ai_err_" + Date.now().toString(36),
            role: "assistant",
            content: t("ai.chatResponseFailed", { status: res.status }),
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          };
          setChatMessages((prev) => [...prev, invalidResponseMsg]);
          return;
        }
        const aiMsg: AIChatMessage = {
          id: "ai_" + Date.now().toString(36),
          role: "assistant",
          content: data.reply || t("ai.defaultReply"),
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setChatMessages((prev) => [...prev, aiMsg]);
      } else {
        let errData: any = {};
        try { errData = await res.json(); } catch {}
        const isDailyLimit = res.status === 429 && errData.code === "AI_DAILY_LIMIT";
        const isBusyOrLimited =
          [408, 429, 502, 503, 504].includes(res.status) ||
          errData.code === "AI_BUSY";
        const content = isDailyLimit
          ? t("ai.dailyLimitChat")
          : isBusyOrLimited
            ? t("ai.busyChat")
            : t("ai.chatRequestFailed", { status: res.status });
        const errChatMsg: AIChatMessage = {
          id: "ai_err_" + Date.now().toString(36),
          role: "assistant",
          content,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setChatMessages((prev) => [...prev, errChatMsg]);
      }
    } catch (e) {
      console.warn("Chat error:", e);
      const fallbackMsg: AIChatMessage = {
        id: "ai_err_" + Date.now().toString(36),
        role: "assistant",
        content: t("ai.chatConnectionFailed"),
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setChatMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="mobile-safe-width space-y-6 pb-32">
      {/* Milestone 6 Top Header Banner */}
      <div className={`bg-surface border border-default p-6 sm:p-8 rounded-2xl shadow-sm flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden ${activeTab === "chief" ? "flex" : "hidden md:flex"}`}>
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-3 rounded-xl bg-accent/10 text-accent border border-accent/30">
              <Brain className="w-6 h-6" />
            </div>
            <div>
              <span className="px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-text-muted border border-slate-200">
                {t("ai.framework")}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-primary mt-1.5 tracking-tight">
                {t("ai.title")}
              </h1>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-text-muted mt-2 max-w-xl font-medium">
            {t("ai.description")}
          </p>
        </div>

        <button
          onClick={runChiefOrchestrator}
          disabled={orchestrating}
          className="flex items-center justify-center space-x-2 px-6 py-3.5 text-xs font-bold text-on-accent bg-accent hover:bg-accent-hover rounded-xl shadow-md border border-accent/30 transition transform hover:scale-105 disabled:opacity-50 shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 ${orchestrating ? "animate-spin" : ""}`}
          />
          <span>
            {orchestrating ? t("ai.orchestrating") : t("ai.runAudit")}
          </span>
        </button>
      </div>

      {/* Agent detail area — target of the summary-card smooth scroll */}
      <div ref={detailAreaRef} className="scroll-mt-20 space-y-6">
        {activeTab !== "chief" && (
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={() => selectAgentTabFromCard("chief")}
              className="inline-flex items-center gap-2 self-start min-h-[44px] px-1 bg-transparent border-0 shadow-none rounded-md text-accent text-xs font-bold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition"
            >
              <ChevronLeft
                aria-hidden="true"
                className="w-4 h-4 shrink-0 rtl:rotate-180"
              />
              <span>{t("ai.backToAllAgents")}</span>
            </button>
          </div>
        )}

        {/* ==================== 1. CHIEF AGENT TAB ==================== */}
        {activeTab === "chief" && (
          <div className="space-y-6 animate-in fade-in">
            {/* Chief Synthesis Card */}
            <div className="mobile-safe-width bg-surface text-primary border border-default rounded-3xl p-6 shadow-sm relative overflow-hidden">
              <div className="agent-assessment-header flex items-center justify-between mb-4">
                <div className="min-w-0 flex items-center space-x-3">
                  <div className="p-3 rounded-2xl bg-accent/10 border border-accent/30 text-accent">
                    <Brain className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="agent-assessment-title font-extrabold text-base text-primary flex items-center gap-2">
                      {t("ai.tabs.chief")}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                          orchestrationData
                            ? "bg-green-100 text-green-700 border-green-200 dark:bg-green-950/60 dark:text-green-300 dark:border-green-800"
                            : "bg-surface-hover text-muted border-default"
                        }`}
                      >
                        {orchestrationData
                          ? t("ai.orchestratorOnline")
                          : t("ai.ready")}
                      </span>
                    </h3>
                    <p
                      className="text-xs text-muted"
                      dir={i18n.language === "ur" ? "rtl" : undefined}
                      style={
                        i18n.language === "ur"
                          ? { overflowWrap: "normal", wordBreak: "normal" }
                          : undefined
                      }
                    >
                      {orchestrationData ? (
                        <>
                          {t("ai.idLabel")}:{" "}
                          <span dir="ltr" className="inline-block">
                            {orchestrationData.orchestrationId ||
                              t("ai.notEvaluatedYet")}
                          </span>{" "}
                          •{" "}
                        </>
                      ) : null}
                      {i18n.language === "ur" ? (
                        <>
                          <span style={{ unicodeBidi: "isolate" }}>Gemini</span>{" "}
                          ملٹی ایجنٹ ترکیب
                        </>
                      ) : (
                        t("ai.geminiSynthesis")
                      )}
                    </p>
                  </div>
                </div>

                {orchestrationData ? (
                  <span className="px-3 py-1 rounded-xl font-black text-xs bg-accent/10 text-accent border border-accent/30">
                    {t("ai.status")}:{" "}
                    {formatChiefStatus(orchestrationData.chiefStatus)}
                  </span>
                ) : null}
              </div>

              <div className="p-4 bg-bg-muted border border-default rounded-2xl text-xs leading-relaxed text-primary mb-5">
                <SimpleMarkdown
                  content={getChiefSummaryText(orchestrationData?.summary)}
                />
              </div>

              {/* Primary Action Recommendation */}
              <div className="flex items-center gap-3 p-4 bg-accent/10 border border-accent/30 rounded-2xl">
                <Sparkles className="w-5 h-5 text-accent shrink-0" />
                <div>
                  <span className="text-[10px] font-black uppercase text-accent tracking-wider block">
                    {t("ai.primaryDirective")}
                  </span>
                  <div className="text-xs font-bold text-primary text-start">
                    <SimpleMarkdown
                      content={
                        orchestrationData?.primaryRecommendation ||
                        t("ai.notEvaluatedYet")
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Sub-Agents Status Matrix Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Risk Agent Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => selectAgentTabFromCard("risk")}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " " ||
                    event.key === "Spacebar"
                  ) {
                    event.preventDefault();
                    selectAgentTabFromCard("risk");
                  }
                }}
                className={`pointer-events-auto cursor-pointer select-none bg-surface border border-default ${orchestrationData?.agentNotes?.riskAgent ? "p-5" : "px-4 pt-3.5 !pb-2.5 self-start"} rounded-3xl shadow-sm hover:border-accent/60 hover:bg-surface-hover active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface transition`}
              >
                <div
                  className={`flex items-center justify-between ${orchestrationData?.agentNotes?.riskAgent ? "mb-3" : "mb-0"}`}
                >
                  <div className="flex items-center space-x-2">
                    <Activity className="w-5 h-5 text-amber-400" />
                    <h4 className="font-extrabold text-sm text-primary">
                      {t("ai.tabs.risk")}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-surface-hover text-primary border border-default">
                      {orchestrationData?.riskScore
                        ? `${orchestrationData.riskScore}/100`
                        : t("ai.notEvaluatedYet")}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="w-4 h-4 shrink-0 text-accent rtl:rotate-180"
                    />
                  </div>
                </div>
                {orchestrationData?.agentNotes?.riskAgent && (
                  <p
                    dir="auto"
                    className="text-xs text-muted font-medium leading-relaxed text-start"
                  >
                    {orchestrationData.agentNotes.riskAgent}
                  </p>
                )}
              </div>

              {/* Location Agent Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => selectAgentTabFromCard("location")}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " " ||
                    event.key === "Spacebar"
                  ) {
                    event.preventDefault();
                    selectAgentTabFromCard("location");
                  }
                }}
                className={`pointer-events-auto cursor-pointer select-none bg-surface border border-default ${safeZones.length === 0 || orchestrationData?.agentNotes?.locationAgent ? "p-5" : "px-4 pt-3.5 !pb-2.5 self-start"} rounded-3xl shadow-sm hover:border-accent/60 hover:bg-surface-hover active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface transition`}
              >
                <div
                  className={`flex items-center justify-between ${safeZones.length === 0 || orchestrationData?.agentNotes?.locationAgent ? "mb-3" : "mb-0"}`}
                >
                  <div className="flex items-center space-x-2">
                    <Navigation className="w-5 h-5 text-emerald-400" />
                    <h4 className="font-extrabold text-sm text-primary">
                      {t("ai.tabs.location")}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-accent/10 text-accent border border-accent/30">
                      {safeZones.length === 0
                        ? t("ai.noSafeZoneShort")
                        : orchestrationData
                          ? t("ai.geofenceOk")
                          : t("ai.notEvaluatedYet")}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="w-4 h-4 shrink-0 text-accent rtl:rotate-180"
                    />
                  </div>
                </div>
                {safeZones.length === 0 ? (
                  <p
                    dir="auto"
                    className="text-xs text-slate-300 font-medium leading-relaxed text-start"
                  >
                    {t("ai.noSafeZoneConfigured")}
                  </p>
                ) : (
                  orchestrationData?.agentNotes?.locationAgent && (
                    <p
                      dir="auto"
                      className="text-xs text-slate-300 font-medium leading-relaxed text-start"
                    >
                      {orchestrationData.agentNotes.locationAgent}
                    </p>
                  )
                )}
              </div>

              {/* Emergency Agent Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => selectAgentTabFromCard("emergency")}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " " ||
                    event.key === "Spacebar"
                  ) {
                    event.preventDefault();
                    selectAgentTabFromCard("emergency");
                  }
                }}
                className={`pointer-events-auto cursor-pointer select-none bg-surface border border-default ${orchestrationData?.agentNotes?.emergencyAgent ? "p-5" : "px-4 pt-3.5 !pb-2.5 self-start"} rounded-3xl shadow-sm hover:border-accent/60 hover:bg-surface-hover active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface transition`}
              >
                <div
                  className={`flex items-center justify-between ${orchestrationData?.agentNotes?.emergencyAgent ? "mb-3" : "mb-0"}`}
                >
                  <div className="flex items-center space-x-2">
                    <ShieldAlert className="w-5 h-5 text-rose-400" />
                    <h4 className="font-extrabold text-sm text-primary">
                      {t("ai.tabs.emergency")}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                      {orchestrationData
                        ? t("ai.standby")
                        : t("ai.notEvaluatedYet")}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="w-4 h-4 shrink-0 text-accent rtl:rotate-180"
                    />
                  </div>
                </div>
                {orchestrationData?.agentNotes?.emergencyAgent && (
                  <p
                    dir="auto"
                    className="text-xs text-slate-300 font-medium leading-relaxed text-start"
                  >
                    {orchestrationData.agentNotes.emergencyAgent}
                  </p>
                )}
              </div>

              {/* Communication Agent Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => selectAgentTabFromCard("communication")}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " " ||
                    event.key === "Spacebar"
                  ) {
                    event.preventDefault();
                    selectAgentTabFromCard("communication");
                  }
                }}
                className={`pointer-events-auto cursor-pointer select-none bg-surface border border-default ${orchestrationData?.agentNotes?.communicationAgent ? "p-5" : "px-4 pt-3.5 !pb-2.5 self-start"} rounded-3xl shadow-sm hover:border-accent/60 hover:bg-surface-hover active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface transition`}
              >
                <div
                  className={`flex items-center justify-between ${orchestrationData?.agentNotes?.communicationAgent ? "mb-3" : "mb-0"}`}
                >
                  <div className="flex items-center space-x-2">
                    <Radio className="w-5 h-5 text-cyan-400" />
                    <h4 className="font-extrabold text-sm text-primary">
                      {t("ai.tabs.communication")}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-cyan-100 text-cyan-800 border border-cyan-300 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-500/30">
                      {orchestrationData
                        ? t("ai.ready")
                        : t("ai.notEvaluatedYet")}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="w-4 h-4 shrink-0 text-accent rtl:rotate-180"
                    />
                  </div>
                </div>
                {orchestrationData?.agentNotes?.communicationAgent && (
                  <p
                    dir="auto"
                    className="text-xs text-slate-300 font-medium leading-relaxed text-start"
                  >
                    {orchestrationData.agentNotes.communicationAgent}
                  </p>
                )}
              </div>

              {/* Report & Assistant Agent Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => selectAgentTabFromCard("report_assistant")}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " " ||
                    event.key === "Spacebar"
                  ) {
                    event.preventDefault();
                    selectAgentTabFromCard("report_assistant");
                  }
                }}
                className={`pointer-events-auto cursor-pointer select-none bg-surface border border-default ${orchestrationData?.agentNotes?.reportAgent ? "p-5" : "px-4 pt-3.5 !pb-2.5 self-start"} rounded-3xl shadow-sm hover:border-accent/60 hover:bg-surface-hover active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface transition md:col-span-2`}
              >
                <div
                  className={`flex items-center justify-between ${orchestrationData?.agentNotes?.reportAgent ? "mb-3" : "mb-0"}`}
                >
                  <div className="flex items-center space-x-2">
                    <FileText className="w-5 h-5 text-accent" />
                    <h4 className="font-extrabold text-sm text-primary">
                      {t("ai.reportAssistantAgent")}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-accent/10 text-accent border border-accent/30 whitespace-nowrap shrink-0">
                      {orchestrationData
                        ? t("ai.auditLogged")
                        : t("ai.notEvaluatedYet")}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="w-4 h-4 shrink-0 text-accent rtl:rotate-180"
                    />
                  </div>
                </div>
                {orchestrationData?.agentNotes?.reportAgent && (
                  <p
                    dir="auto"
                    className="text-xs text-slate-300 font-medium leading-relaxed text-start"
                  >
                    {orchestrationData.agentNotes.reportAgent}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 2. EMERGENCY AGENT TAB ==================== */}
        {activeTab === "emergency" && (
          <div className="space-y-6 animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      {t("ai.emergencyTitle")}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t("ai.emergencyDescription")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Scenario Selector */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {t("ai.selectScenario")}
                  </label>
                  <div role="radiogroup" aria-label={t("ai.selectScenario")} className="space-y-2">
                  {Object.entries(tacticalScenarioLabels).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={tacticalScenario === value}
                      dir="auto"
                      onClick={() => { setTacticalScenario(value); setTacticsData(null); }}
                      className={`w-full text-start px-3 py-3 rounded-xl border text-xs transition ${tacticalScenario === value ? "bg-accent/10 border-accent text-accent font-bold" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {t("ai.threatSeverity")}
                  </label>
                  <div className="flex gap-2">
                    {["ELEVATED", "HIGH", "CRITICAL"].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setThreatLevel(lvl)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-black transition ${
                          threatLevel === lvl
                            ? "bg-red-600 text-white shadow-md"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {t(`statusLabels.${lvl.toLowerCase()}`, {
                          defaultValue: lvl,
                        })}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={fetchEmergencyTactics}
                disabled={loadingTactics}
                className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs rounded-2xl shadow-lg transition flex items-center justify-center space-x-2"
              >
                <Zap
                  className={`w-4 h-4 ${loadingTactics ? "animate-spin" : ""}`}
                />
                <span>
                  {loadingTactics
                    ? t("ai.generatingProtocol")
                    : t("ai.generateGuidance")}
                </span>
              </button>

              {/* Render Tactical Results */}
              {tacticsData && (
                <div className="p-5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-2xl space-y-4">
                  <h4 className="font-extrabold text-xs uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    {t("ai.tacticalProtocolFor")}:{" "}
                    {tacticalScenarioLabels[tacticsData.scenario] ||
                      tacticsData.scenario}
                  </h4>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                      {t("ai.actionPlan")}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {tacticsData.tacticalSteps?.map(
                        (step: string, i: number) => (
                          <div
                            key={i}
                            className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 flex items-start gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <SimpleMarkdown content={step} />
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>

                  {tacticsData.deescalationPhrase && (
                    <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl">
                      <span className="text-[10px] font-black uppercase text-amber-300 block">
                        {t("ai.deescalationScript")}
                      </span>
                      <div className="text-xs italic text-white mt-1 text-start">
                        <SimpleMarkdown
                          content={`"${tacticsData.deescalationPhrase}"`}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== 3. LOCATION AGENT TAB ==================== */}
        {activeTab === "location" && (
          <div className="space-y-6 animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <Navigation className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {t("ai.locationTitle")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("ai.locationDescription")}
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    {t("ai.currentGpsFix")}:
                  </span>
                  <span
                    dir="auto"
                    className="font-bold text-slate-900 dark:text-white text-start"
                  >
                    {telemetry.currentAddress}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    {t("ai.transitSpeed")}:
                  </span>
                  <span className="font-bold text-accent">
                    {telemetry.speedKmH} km/h
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    {t("ai.activeSafeZones")}:
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {t("ai.configured", { count: safeZones.length })}
                  </span>
                </div>
              </div>

              <button
                onClick={fetchLocationAnalysis}
                disabled={loadingLocation}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-2xl shadow-lg transition flex items-center justify-center space-x-2"
              >
                <Compass
                  className={`w-4 h-4 ${loadingLocation ? "animate-spin" : ""}`}
                />
                <span>
                  {loadingLocation
                    ? t("ai.analyzingTrajectory")
                    : t("ai.runAnomalyCheck")}
                </span>
              </button>

              {locationData && (
                <div className="p-5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-2xl space-y-3 text-xs text-slate-700 dark:text-slate-200">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 uppercase text-[11px]">
                      {t("ai.geospatialOutput")}:
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30">
                      {locationData.anomalyProbabilityScore == null
                        ? t("ai.notEnoughMovementData")
                        : `${t("ai.anomalyProbability")}: ${locationData.anomalyProbabilityScore}%`}
                    </span>
                  </div>
                  {locationData.anomalyProbabilityScore != null && (
                    <div className="text-start">
                      <SimpleMarkdown content={locationData.analysis} />
                    </div>
                  )}
                  {locationData.nearestSafeHaven && (
                    <div
                      dir="auto"
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-accent text-start"
                    >
                      📍 {t("ai.nearestSafeRefuge")}:{" "}
                      <SimpleMarkdown
                        content={locationData.nearestSafeHaven}
                        className="inline-block"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== 4. RISK AGENT TAB ==================== */}
        {activeTab === "risk" && (
          <div className="space-y-6 animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  <Activity className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {t("ai.riskTitle")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("ai.riskDescription")}
                  </p>
                </div>
              </div>

              {/* Interactive Simulation Controls */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  {t("ai.simulateFactors")}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        {t("ai.batteryLevel")}{" "}
                        <span className="text-[9px] font-normal text-accent bg-accent/10 px-1.5 py-0.5 rounded">
                          {t("ai.simulated")}
                        </span>
                        :
                      </span>
                      <span className="font-bold text-accent">
                        {simulatedBattery}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="100"
                      value={simulatedBattery}
                      onChange={(e) => {
                        setBatteryUserModified(true);
                        setSimulatedBattery(parseInt(e.target.value));
                      }}
                      className="w-full accent-accent"
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {t("ai.timeOfDayNight")}:
                    </span>
                    <input
                      type="checkbox"
                      checked={simulatedNight}
                      onChange={(e) => setSimulatedNight(e.target.checked)}
                      className="w-4 h-4 text-accent rounded"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={runRiskAssessment}
                disabled={loadingRisk}
                className="w-full py-3 bg-accent hover:bg-accent-hover text-on-accent font-extrabold text-xs rounded-2xl shadow-lg transition flex items-center justify-center space-x-2"
              >
                <Activity
                  className={`w-4 h-4 ${loadingRisk ? "animate-spin" : ""}`}
                />
                <span>
                  {loadingRisk
                    ? t("ai.calculatingIndex")
                    : t("ai.calculateScore")}
                </span>
              </button>

              {riskData && (
                <div className="p-5 bg-slate-50 text-primary border border-slate-200 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-400 uppercase">
                        {t("ai.calculatedScore")}:
                      </span>
                      {riskData.source === "local-fallback" && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 border border-amber-500/20">
                          {t("dashboard.localBaseline")}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-2xl font-black ${riskData.source === "local-fallback" ? "text-amber-500 text-base" : "text-emerald-400"}`}
                    >
                      {riskData.source === "local-fallback"
                        ? t("ai.notEnoughData")
                        : `${riskData.safetyScore} / 100`}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
                    <SimpleMarkdown content={riskData.assessment} />
                  </div>

                  {Array.isArray(riskData.actionableTips) && (
                    <div className="space-y-1">
                      <span className="text-[10px] font-black uppercase text-accent block">
                        {t("ai.preventiveRecommendations")}
                      </span>
                      {riskData.actionableTips.map(
                        (tip: string, idx: number) => (
                          <div
                            key={idx}
                            className="text-xs text-muted flex items-center gap-2"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <SimpleMarkdown content={tip} />
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== 5. COMMUNICATION AGENT TAB ==================== */}
        {activeTab === "communication" && (
          <div className="space-y-6 animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
                  <Radio className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {t("ai.communicationTitle")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("ai.communicationDescription")}
                  </p>
                </div>
              </div>

              <button
                onClick={formatCommunicationPayload}
                className="w-full py-3 bg-accent hover:bg-accent-hover text-on-accent font-extrabold text-xs rounded-2xl shadow-lg transition flex items-center justify-center space-x-2"
              >
                <Radio className="w-4 h-4" />
                <span>{t("ai.formatPayloads")}</span>
              </button>

              {commFormatData && (
                <div className="space-y-4 pt-2">
                  {/* Formatted SMS Card */}
                  <div className="p-5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-2 text-primary">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-teal-600 dark:text-teal-400 uppercase text-[10px]">
                        {t("ai.formattedSms")}:
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {!isSosActive && (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[9px] font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 whitespace-nowrap">
                            {t("ai.previewOnly")}
                          </span>
                        )}
                        <button
                          onClick={() => {
                            if (!commFormatData?.formattedSms) return;
                            navigator.clipboard.writeText(
                              commFormatData.formattedSms,
                            );
                            setCopiedSms(true);
                            setTimeout(() => setCopiedSms(false), 2000);
                          }}
                          disabled={!commFormatData?.formattedSms}
                          className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-extrabold transition flex items-center gap-1.5 shadow-md disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:opacity-100 disabled:cursor-not-allowed"
                        >
                          {copiedSms ? (
                            <Check className="w-3.5 h-3.5 text-white" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedSms ? t("ai.copied") : t("ai.copySms")}
                          </span>
                        </button>
                      </div>
                    </div>
                    <div className="p-3 bg-slate-950 rounded-xl text-[11px] font-mono text-emerald-300 whitespace-pre-wrap leading-relaxed text-start">
                      <SimpleMarkdown content={commFormatData.formattedSms} />
                    </div>
                  </div>

                  {/* FCM Push Notification Card */}
                  <div className="p-5 bg-surface border border-default rounded-2xl space-y-2 text-primary">
                    <span className="font-bold text-teal-600 dark:text-teal-400 uppercase text-[10px] block">
                      {t("ai.fcmPush")}:
                    </span>
                    <div className="p-3.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-xs space-y-1 text-slate-900 dark:text-slate-100 shadow-xs">
                      <div
                        dir="auto"
                        className="font-bold text-slate-900 dark:text-white text-start"
                      >
                        {commFormatData.formattedFcmPush?.title}
                      </div>
                      <div
                        dir="auto"
                        className="text-slate-700 dark:text-slate-200 text-[11px] text-start"
                      >
                        {commFormatData.formattedFcmPush?.body}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== 6. REPORT & ASSISTANT AGENT TAB ==================== */}
        {activeTab === "report_assistant" && (
          <div className="space-y-4 animate-in fade-in">
            {/* Official Audit Report Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="p-3 rounded-2xl bg-accent/10 text-accent border border-accent/30 shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      {t("ai.reportTitle")}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t("ai.reportDescription")}
                    </p>
                  </div>
                </div>

                <button
                  onClick={generateOfficialReport}
                  disabled={generatingReport}
                  className="px-4 py-2.5 bg-accent hover:bg-accent-hover text-on-accent font-bold text-xs rounded-2xl shadow transition flex items-center space-x-1.5 whitespace-nowrap self-start sm:self-auto"
                >
                  <FileText
                    className={`w-4 h-4 ${generatingReport ? "animate-spin" : ""}`}
                  />
                  <span>
                    {generatingReport
                      ? t("ai.generating")
                      : t("ai.generateReport")}
                  </span>
                </button>
              </div>

              {reportData && (
                <div className="space-y-4">
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => setShowInteractivePdf(false)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        !showInteractivePdf
                          ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {t("ai.markdownAudit")}
                    </button>
                    <button
                      onClick={() => setShowInteractivePdf(true)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                        showInteractivePdf
                          ? "bg-accent text-on-accent shadow-md"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{t("ai.pdfExport")}</span>
                    </button>
                  </div>

                  {!showInteractivePdf ? (
                    <pre
                      dir="auto"
                      className="p-5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-primary text-xs font-mono whitespace-pre-wrap break-words leading-relaxed max-h-80 overflow-y-auto text-start"
                    >
                      {reportData.reportMarkdown}
                    </pre>
                  ) : (
                    <div className="pt-2 -mx-4 sm:mx-0">
                      <IncidentReportGenerator
                        incident={
                          activeIncident
                            ? {
                                ...activeIncident,
                                batteryLevel:
                                  reportData.batteryLevel ??
                                  telemetry.batteryLevel,
                              }
                            : {
                                id: reportData.reportId,
                                userId: userProfile.id,
                                userName: userProfile.name,
                                userPhone: userProfile.phone,
                                userRole: userProfile.role,
                                timestamp: reportData.generatedAt || "",
                                locationName:
                                  telemetry.currentAddress ||
                                  telemetry.lastLocationName ||
                                  "",
                                currentAddress:
                                  telemetry.currentAddress ||
                                  telemetry.lastLocationName ||
                                  "",
                                lat: telemetry.currentLat,
                                lng: telemetry.currentLng,
                                batteryLevel:
                                  reportData.batteryLevel ??
                                  telemetry.batteryLevel,
                                status: "QUEUED",
                                silentMode: false,
                                contactsNotifiedCount: 0,
                                fcmLogs: [],
                                timeline: [],
                              }
                        }
                        userProfile={userProfile}
                        telemetry={telemetry}
                        reportSummary={reportData.reportMarkdown}
                        isSafetySummary={!activeIncident}
                        linkedContactCount={contacts.length}
                        generatedAt={reportData.generatedAt}
                        reportTimeZone={reportData.reportTimeZone}
                        onClose={() => setShowInteractivePdf(false)}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Assistant Agent Chat Interface */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-accent/10 text-accent border border-accent/30">
                  <Bot className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {t("ai.assistantTitle")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("ai.assistantDescription")}
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3 max-h-72 overflow-y-auto text-xs text-primary">
                {chatMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl max-w-[85%] text-start ${
                      m.role === "user"
                        ? "bg-rose-600 ml-auto text-white"
                        : "bg-slate-800 text-slate-200 border border-slate-700"
                    }`}
                    dir="auto"
                    style={{ textAlign: "start" }}
                  >
                    {m.role === "assistant" ? (
                      <div
                        dir="auto"
                        className="text-start"
                        style={{ textAlign: "start" }}
                      >
                        <SimpleMarkdown content={m.content} />
                      </div>
                    ) : (
                      <p
                        dir="auto"
                        className="text-start"
                        style={{ textAlign: "start" }}
                      >
                        {m.content}
                      </p>
                    )}
                  </div>
                ))}
                {chatLoading && (
                  <div className="text-slate-400 text-[11px] animate-pulse">
                    {t("ai.assistantThinking")}
                  </div>
                )}
              </div>

              {!aiChatEnabled && (
                <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-200 text-[11px] leading-snug">
                  {t("ai.chatDisabledShort")}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleChatSend();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  dir="auto"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={!aiChatEnabled}
                  placeholder={
                    aiChatEnabled
                      ? t("ai.askSafetyQuestion")
                      : t("ai.chatDisabledPlaceholder")
                  }
                  className="flex-1 p-3 text-start bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-900 dark:text-white focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim() || !aiChatEnabled}
                  className="px-5 py-3 bg-accent hover:bg-accent-hover text-on-accent text-xs font-bold rounded-2xl shadow transition disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
