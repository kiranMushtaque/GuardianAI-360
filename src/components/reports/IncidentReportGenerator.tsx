import React, { useRef, useState } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas-pro";
import {
  FileText,
  Download,
  Share2,
  Printer,
  Copy,
  Check,
  ShieldAlert,
  MapPin,
  Clock,
  Battery,
  Navigation,
  User,
  CheckCircle2,
  PhoneCall,
  Sparkles,
  X,
  ExternalLink,
} from "lucide-react";
import {
  IncidentRecord,
  UserProfile,
  DeviceTelemetry,
  IncidentTimelineEvent,
} from "../../types";
import { formatUserName } from "../../utils/geo";
import { useTranslation } from "react-i18next";
import { getNotifiedCount } from "../../utils/notifiedCount";
import { getTimelineDispatchInfo } from "../../utils/timelineDispatchText";
import { getSosAlertState } from "../../utils/sosAlertState";
import { formatReportDate } from "../../utils/formatReportDate";
import { SimpleMarkdown } from "../common/SimpleMarkdown";

// PDF is captured in a wide (A4-like) layout so it needs far fewer pages.
// Set to false to go back to capturing the narrow phone layout.
const PDF_WIDE_LAYOUT = true;

interface IncidentReportGeneratorProps {
  incident: IncidentRecord;
  userProfile: UserProfile;
  telemetry: DeviceTelemetry;
  reportSummary?: string;
  onClose?: () => void;
  isSample?: boolean;
  isSafetySummary?: boolean;
  linkedContactCount?: number;
  generatedAt?: string;
  reportTimeZone?: string;
}

export const IncidentReportGenerator: React.FC<
  IncidentReportGeneratorProps
> = ({
  incident,
  userProfile,
  telemetry,
  reportSummary: suppliedReportSummary,
  onClose,
  isSample,
  isSafetySummary = false,
  linkedContactCount = 0,
  generatedAt,
  reportTimeZone,
}) => {
  const { t, i18n } = useTranslation();
  const reportRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [shared, setShared] = useState<boolean>(false);

  const realAccuracy =
    (incident as any).gpsAccuracyMeters ?? telemetry?.gpsAccuracyMeters;
  const accuracyStr =
    realAccuracy != null && realAccuracy > 0 ? `±${realAccuracy}m` : "—";

  const hasGpsFix =
    Number.isFinite(Number(incident.lat)) &&
    Number.isFinite(Number(incident.lng)) &&
    !(Number(incident.lat) === 0 && Number(incident.lng) === 0);

  const contactsList = (userProfile as any)?.contacts || [];
  const linkedGuardianCount = userProfile?.linkedGuardianUids?.length || 0;
  const notifiedCount = getNotifiedCount(
    incident,
    contactsList,
    linkedGuardianCount,
  );
  const serverDelivered = (incident as any)?.delivered;
  const hasServerResult = typeof serverDelivered === "number";
  const hasDispatchResult =
    hasServerResult ||
    (incident?.fcmLogs && incident.fcmLogs.length > 0) ||
    (incident as any)?.linkedGuardiansNotified > 0;
  const contactCountDisplay = hasDispatchResult
    ? notifiedCount
    : "not recorded";

  const reportGeneratedAt = generatedAt
    ? formatReportDate(generatedAt, reportTimeZone)
    : formatReportDate(new Date());
  const formattedTimestamp = incident.timestamp
    ? formatReportDate(incident.timestamp, reportTimeZone)
    : reportGeneratedAt;

  const reportSummary =
    suppliedReportSummary ||
    t("report.fallbackReportSummary", {
      timestamp: formattedTimestamp,
      accuracy: accuracyStr,
    });

  const renderWithIsolatedUnits = (text: string) => {
    const regex =
      /(\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM|am|pm)?\b|±\d+(?:\.\d+)?m)/g;
    const parts = text.split(regex);
    return parts.map((part, i) => {
      if (regex.test(part)) {
        return (
          <span key={i} dir="ltr" style={{ unicodeBidi: "isolate" }}>
            {part}
          </span>
        );
      }
      return part;
    });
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
    // description element and wrap exactly like the plain-string descriptions do.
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
      const contacts = contactsList;
      const isOffline = false;
      const activeIncident = incident;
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

  // Network status label: telemetry.networkStatus is stored in English ("Online" / "Offline").
  const networkLabel = (() => {
    const raw = String(telemetry.networkStatus || "");
    if (String(i18n.language || "").startsWith("ur")) {
      if (raw.toLowerCase() === "online") return "آن لائن";
      if (raw.toLowerCase() === "offline") return "آف لائن";
    }
    return raw;
  })();

  // PDF Export Handler using html2canvas-pro + jsPDF
  const handleExportPdf = async () => {
    if (!reportRef.current) return;
    setIsExporting(true);

    try {
      const element = reportRef.current;
      const pdfScale = 2;
      // Bottom edges of every card (measured in the captured clone), so pages can end between
      // cards instead of cutting through one.
      let breakPoints: number[] = [];
      const canvas = await html2canvas(element, {
        scale: pdfScale,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowHeight: element.scrollHeight,
        ...(PDF_WIDE_LAYOUT ? { windowWidth: 1100 } : {}),
        scrollY: 0,
        onclone: (clonedDoc, clonedElement) => {
          if (!clonedElement) return;
          const allEls = clonedElement.querySelectorAll("*");
          const elementsToProcess = [clonedElement, ...Array.from(allEls)];

          elementsToProcess.forEach((el) => {
            if (!(el instanceof HTMLElement)) return;
            const style = clonedDoc.defaultView!.getComputedStyle(el);

            const checkAndReplace = (prop: string, safeValue: string) => {
              const val = style.getPropertyValue(prop);
              if (val && val.includes("var(")) {
                el.style.setProperty(prop, safeValue);
              }
            };

            checkAndReplace("box-shadow", "none");
            checkAndReplace("text-shadow", "none");
            checkAndReplace("filter", "none");
            checkAndReplace("backdrop-filter", "none");
            checkAndReplace("border-image-source", "none");
            checkAndReplace("background-image", "none");
            checkAndReplace("color", "#0f172a");
            checkAndReplace("background-color", "transparent");
            checkAndReplace("border-top-color", "#e2e8f0");
            checkAndReplace("border-right-color", "#e2e8f0");
            checkAndReplace("border-bottom-color", "#e2e8f0");
            checkAndReplace("border-left-color", "#e2e8f0");
            checkAndReplace("outline-color", "transparent");
            checkAndReplace("text-decoration-color", "transparent");
            checkAndReplace("fill", "transparent");
            checkAndReplace("stroke", "transparent");
          });

          const summaryBox = clonedElement.querySelector(
            '[data-pdf="summary"]',
          );
          if (summaryBox instanceof HTMLElement) {
            summaryBox.style.backgroundColor = "#3b1d6e";
            summaryBox.style.backgroundImage = "none";
          }

          clonedElement.style.backgroundColor = "#ffffff";
          clonedElement.style.color = "#0f172a";

          if (PDF_WIDE_LAYOUT) {
            clonedElement.style.width = "900px";
            clonedElement.style.maxWidth = "900px";

            // Tighter spacing in the PDF copy only (the on-screen report is not affected).
            const compactStyle = clonedDoc.createElement("style");
            compactStyle.textContent = `
              .pdf-compact { padding: 22px !important; }
              .pdf-compact > * { margin-top: 0 !important; margin-bottom: 14px !important; }
              .pdf-compact > *:last-child { margin-bottom: 0 !important; }
              .pdf-compact .leading-relaxed { line-height: 1.45 !important; }
            `;
            clonedDoc.head.appendChild(compactStyle);
            clonedElement.classList.add("pdf-compact");
          }

          const cloneTop = clonedElement.getBoundingClientRect().top;
          breakPoints = Array.from(
            clonedElement.querySelectorAll("[data-pdf-block]"),
          )
            .map((b) =>
              Math.round(
                (b.getBoundingClientRect().bottom - cloneTop) * pdfScale,
              ),
            )
            .sort((a, b) => a - b);
        },
      });

      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeightPerPage = pdf.internal.pageSize.getHeight();
      const canvasPageHeight = (canvas.width * pdfHeightPerPage) / pdfWidth;
      // If the report is only slightly taller than one page, shrink it to fit on a single page
      // instead of leaving a nearly empty second page.
      const totalMm = (canvas.height * pdfWidth) / canvas.width;
      if (totalMm <= pdfHeightPerPage * 1.35) {
        const k = Math.min(1, pdfHeightPerPage / totalMm);
        const w = pdfWidth * k;
        const h = totalMm * k;
        pdf.addImage(
          canvas.toDataURL("image/png"),
          "PNG",
          (pdfWidth - w) / 2,
          0,
          w,
          h,
        );
        pdf.save(
          isSafetySummary
            ? `GuardianAI_Safety_Summary_${incident.id}.pdf`
            : `GuardianAI_Incident_Report_${incident.id}.pdf`,
        );
        return;
      }

      let heightLeft = canvas.height;
      let position = 0;
      let pageCount = 0;

      while (heightLeft > 0) {
        let sliceHeight = Math.min(heightLeft, canvasPageHeight);
        if (heightLeft > canvasPageHeight) {
          const target = position + canvasPageHeight;
          const candidates = breakPoints.filter(
            (bp) => bp > position + canvasPageHeight * 0.35 && bp <= target,
          );
          if (candidates.length > 0) {
            sliceHeight = candidates[candidates.length - 1] - position;
          }
        }
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceHeight;
        const ctx = pageCanvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(
            canvas,
            0,
            position,
            canvas.width,
            sliceHeight,
            0,
            0,
            canvas.width,
            sliceHeight,
          );
        }
        const pageData = pageCanvas.toDataURL("image/png");

        if (pageCount > 0) {
          pdf.addPage();
        }

        const renderHeight = (sliceHeight * pdfWidth) / canvas.width;
        pdf.addImage(pageData, "PNG", 0, 0, pdfWidth, renderHeight);

        heightLeft -= sliceHeight;
        position += sliceHeight;
        pageCount++;
      }
      pdf.save(
        isSafetySummary
          ? `GuardianAI_Safety_Summary_${incident.id}.pdf`
          : `GuardianAI_Incident_Report_${incident.id}.pdf`,
      );
    } catch (err) {
      console.error("PDF generation canvas fallback:", err);
      // Fallback: jsPDF pure text generation
      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 14;
      const contentWidth = pageWidth - margin * 2;
      let y = 20;

      pdf.setFontSize(18);
      pdf.text(
        t(isSafetySummary ? "report.safetySummaryTitle" : "report.pdfTitle"),
        margin,
        y,
      );
      y += 10;

      pdf.setFontSize(11);
      if (isSafetySummary) {
        pdf.text(`${t("report.reportId")}: ${incident.id}`, margin, y);
        y += 8;
        pdf.text(`${t("report.status")}: ${t("report.noIncident")}`, margin, y);
        y += 8;
        pdf.text(`${t("report.generated")}: ${reportGeneratedAt}`, margin, y);
        y += 8;
        pdf.text(
          `${t("report.guardiansReceivingSos")}: ${linkedGuardianCount}`,
          margin,
          y,
        );
        y += 8;
        pdf.text(
          `${t("report.emergencyContacts")}: ${linkedContactCount}`,
          margin,
          y,
        );
        y += 8;
        pdf.text(
          `${t("report.batteryLevel")}: ${incident.batteryLevel}%`,
          margin,
          y,
        );
        y += 8;
        pdf.text(
          `${t("report.location")}: ${incident.currentAddress && incident.currentAddress.trim().toLowerCase() === "waiting for gps signal" ? t("report.waitingForGps", { defaultValue: "Waiting for GPS signal" }) : incident.currentAddress || incident.locationName}`,
          margin,
          y,
        );
        y += 10;
      } else {
        pdf.text(`${t("report.incidentId")}: ${incident.id}`, margin, y);
        y += 8;
        pdf.text(
          `${t("report.protectedUser")}: ${formatUserName(userProfile.name) || "User"} (${userProfile.phone || "N/A"})`,
          margin,
          y,
        );
        y += 8;
        pdf.text(`${t("report.timestamp")}: ${formattedTimestamp}`, margin, y);
        y += 8;
        pdf.text(
          `${t("report.location")}: ${incident.currentAddress && incident.currentAddress.trim().toLowerCase() === "waiting for gps signal" ? t("report.waitingForGps", { defaultValue: "Waiting for GPS signal" }) : incident.currentAddress || incident.locationName}`,
          margin,
          y,
        );
        y += 8;
        pdf.text(
          `${t("report.coordinates")}: ${hasGpsFix ? `${incident.lat.toFixed(5)}° N, ${incident.lng.toFixed(5)}° E` : t("sos.locationUnavailable", { defaultValue: "Location unavailable" })}`,
          margin,
          y,
        );
        y += 8;
        pdf.text(
          `${t("report.batteryLevel")}: ${incident.batteryLevel}%`,
          margin,
          y,
        );
        y += 8;
        pdf.text(
          `${t("report.contactsNotified")}: ${contactCountDisplay}`,
          margin,
          y,
        );
        y += 10;
      }
      const cleanReportSummary = reportSummary
        .replace(/^#{1,6}[ \t]+/gm, "")
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/^[ \t]*[-*][ \t]+/gm, "");
      pdf.text(`${t("report.reportSummary")}:`, margin, y);
      y += 8;

      const splitSummary = pdf.splitTextToSize(
        cleanReportSummary,
        contentWidth,
      );
      for (const line of splitSummary) {
        if (y > pageHeight - margin) {
          pdf.addPage();
          y = margin;
        }
        pdf.text(line, margin, y);
        y += 6;
      }

      pdf.save(
        isSafetySummary
          ? `GuardianAI_Safety_Summary_${incident.id}.pdf`
          : `GuardianAI_Incident_Report_${incident.id}.pdf`,
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Native Print Handler
  const handlePrint = () => {
    window.print();
  };

  // Share Handler
  const handleShare = async () => {
    const shareText = `[GuardianAI 360 Incident Audit Report]
ID: ${incident.id}
User: ${userProfile.name || "User"}
Status: ${incident.status}
Location: ${incident.currentAddress}
Timestamp: ${formattedTimestamp}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `GuardianAI Incident Report - ${incident.id}`,
          text: shareText,
          url: window.location.href,
        });
        setShared(true);
        setTimeout(() => setShared(false), 2500);
        return;
      } catch (e) {
        // Fallback to copy
      }
    }

    // Fallback: Copy to clipboard
    navigator.clipboard.writeText(shareText);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="bg-surface border-default rounded-3xl text-primary shadow-sm max-w-4xl mx-auto w-full max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media print {
          body { background: white !important; }
          .max-h-\\[calc\\(100dvh-2rem\\)\\] { max-height: none !important; overflow: visible !important; }
          .overflow-y-auto { overflow: visible !important; max-height: none !important; }
        }
      `,
        }}
      />

      {/* Top Action Header Bar */}
      <div className="sticky top-0 z-20 relative bg-surface px-4 sm:px-8 pr-14 sm:pr-16 py-3 sm:py-4 border-b border-default flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        {onClose && (
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-[36px] h-[36px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 flex items-center justify-center transition shadow-xs"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <div className="flex items-center space-x-3">
          <div className="p-3 rounded-2xl bg-accent/30 border border-accent/50 text-accent">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-mono font-bold text-slate-400"
                title={incident.id}
              >
                {isSafetySummary
                  ? `${t("report.reportId")}: ${incident.id}`
                  : `#${incident.id.slice(0, 8)}...`}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-primary mt-1">
              {t(
                isSafetySummary ? "report.safetySummaryTitle" : "report.title",
              )}
            </h2>
          </div>
        </div>

        {/* Export & Action Buttons */}
        <div className="flex items-center flex-wrap gap-1.5">
          <button
            onClick={handleExportPdf}
            disabled={isExporting}
            className="px-3 py-2 bg-accent hover:bg-accent-hover text-on-accent rounded-xl text-xs font-extrabold shadow-md shadow-accent/30 transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download
              className={`w-3.5 h-3.5 ${isExporting ? "animate-spin" : ""}`}
            />
            <span>
              {isExporting ? t("report.generatingPdf") : t("report.exportPdf")}
            </span>
          </button>

          <button
            onClick={handlePrint}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t("report.print")}</span>
          </button>

          <button
            onClick={handleShare}
            className="px-3 py-2 bg-accent hover:bg-accent-hover text-on-accent rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow"
          >
            {copiedLink || shared ? (
              <Check className="w-3.5 h-3.5 text-on-accent" />
            ) : (
              <Share2 className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedLink
                ? t("report.copiedLink")
                : shared
                  ? t("report.shared")
                  : t("report.share")}
            </span>
          </button>
        </div>
      </div>

      {/* Scrollable Content Body */}
      <div className="overflow-y-auto flex-1 p-2 sm:p-8 space-y-6">
        {/* PRINTABLE REPORT CONTAINER (Captured by html2canvas for PDF) */}
        <div
          ref={reportRef}
          className="bg-white border border-slate-200 p-6 sm:p-8 rounded-3xl space-y-6 text-slate-900 shadow-sm"
        >
          {isSample && (
            <div className="p-3 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-800 font-black text-center text-xs uppercase tracking-widest">
              {t("report.sampleIncidentBanner")}
            </div>
          )}
          {/* Report Header Branding */}
          <div
            data-pdf-block="1"
            className="min-w-0 flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-800"
          >
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <div className="min-w-7 shrink-0 whitespace-nowrap px-2 h-7 rounded-lg bg-emergency flex items-center justify-center font-black text-on-accent text-xs">
                  360
                </div>
                <span className="font-extrabold text-base tracking-tight text-slate-900">
                  {t("report.securitySystem")}
                </span>
              </div>
              <div className="text-[10px] text-slate-600 mt-1">
                {t(
                  isSafetySummary
                    ? "report.safetySummaryCertification"
                    : "report.certification",
                )}
              </div>
            </div>

            <div className="min-w-0 max-w-full text-right">
              <span
                className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                  isSafetySummary
                    ? "bg-slate-100 text-slate-800 border border-slate-300"
                    : incident.status === "RESOLVED"
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-rose-100 text-rose-800 border border-rose-300"
                }`}
              >
                {t("report.status")}:{" "}
                {isSafetySummary
                  ? t("report.noIncident")
                  : t(`report.statusValues.${incident.status.toLowerCase()}`, {
                      defaultValue: incident.status,
                    })}
              </span>
              <div className="text-[11px] font-mono text-slate-600 mt-1 flex flex-wrap gap-1">
                <span>{t("report.generated")}:</span>
                <span
                  dir="ltr"
                  style={{ unicodeBidi: "isolate" }}
                  className="whitespace-nowrap"
                >
                  {reportGeneratedAt}
                </span>
              </div>
            </div>
          </div>

          {/* Section 1: User Profile & Incident Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              data-pdf-block="1"
              className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2"
            >
              <div className="flex items-center space-x-2 text-indigo-700 font-bold text-xs uppercase tracking-wider">
                <User className="w-4 h-4" />
                <span>{t("report.protectedProfile")}</span>
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                {formatUserName(userProfile.name)}
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  {t("report.phone")}: {userProfile.phone}
                </div>
                <div>
                  {t("report.roleCategory")}:{" "}
                  {t(
                    `auth.roles.${userProfile.role === "Family Member" ? "familyMember" : userProfile.role.toLowerCase()}`,
                    { defaultValue: userProfile.role },
                  )}
                </div>
              </div>
            </div>

            <div
              data-pdf-block="1"
              className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2"
            >
              <div className="flex items-center space-x-2 text-amber-700 font-bold text-xs uppercase tracking-wider">
                <Clock className="w-4 h-4" />
                <span>
                  {t(
                    isSafetySummary
                      ? "report.safetySummaryMetadata"
                      : "report.incidentMetadata",
                  )}
                </span>
              </div>
              {isSafetySummary ? (
                <>
                  <div className="text-sm font-extrabold text-slate-900">
                    {t("report.reportId")}: {incident.id}
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <div className="flex flex-wrap gap-1">
                      <span>{t("report.generated")}:</span>
                      <span
                        dir="ltr"
                        style={{ unicodeBidi: "isolate" }}
                        className="whitespace-nowrap"
                      >
                        {reportGeneratedAt}
                      </span>
                    </div>
                    <div>
                      {t("report.guardiansReceivingSos")}: {linkedGuardianCount}
                    </div>
                    <div>
                      {t("report.emergencyContacts")}: {linkedContactCount}
                    </div>
                    <div>
                      {t("report.batteryLevel")}: {incident.batteryLevel}%
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-sm font-extrabold text-slate-900">
                    {t("report.incident", { defaultValue: "Incident" })}{" "}
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: "isolate" }}
                      className="whitespace-nowrap"
                      title={incident.id}
                    >
                      #{incident.id ? incident.id.slice(0, 8) : ""}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      {t("report.dispatchedAt")}:{" "}
                      <span dir="ltr">{formattedTimestamp}</span>
                    </div>
                    <div>
                      {t("report.silentMode")}:{" "}
                      {incident.silentMode
                        ? t("report.yesStealth")
                        : t("report.noAudible")}
                    </div>
                    <div>
                      {t("report.guardiansDispatched")}: {contactCountDisplay}{" "}
                      {t("report.primaryContacts")}
                    </div>
                    <div>
                      {t("report.batteryLevel")}: {incident.batteryLevel}%
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Section 2: Report Summary */}
          <div
            data-pdf="summary"
            data-pdf-block="1"
            className="p-5 bg-white/70 backdrop-blur-xl border border-white/40 shadow-[0_8px_32px_rgba(0,0,0,0.08)] rounded-3xl dark:bg-slate-900/70 dark:border-slate-800/60 dark:shadow-[0_8px_32px_rgba(0,0,0,0.3)] space-y-3"
          >
            <div className="flex items-center space-x-2 text-amber-700 dark:text-amber-300 font-extrabold text-xs uppercase tracking-wider">
              <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>{t("report.reportSummary")}</span>
            </div>
            <div
              dir="auto"
              className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium text-start"
            >
              {suppliedReportSummary ? (
                <SimpleMarkdown content={suppliedReportSummary} />
              ) : (
                renderWithIsolatedUnits(reportSummary)
              )}
            </div>
          </div>

          {/* Section 3: Map Snapshot & Geospatial Telemetry */}
          <div
            data-pdf-block="1"
            className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4 overflow-hidden min-w-0 max-w-full"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs uppercase tracking-wider min-w-0 max-w-full">
                <MapPin className="w-4 h-4 shrink-0" />
                <span className="!whitespace-normal break-words min-w-0 max-w-full">
                  {t("report.geospatialSnapshot")}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-600 min-w-0 break-words whitespace-normal max-w-full">
                {t("report.gpsAccuracy")}:{" "}
                <span dir="ltr" style={{ unicodeBidi: "isolate" }}>
                  {accuracyStr}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div
                data-pdf-block="1"
                className="md:col-span-2 p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
              >
                <div className="text-xs font-bold text-slate-900">
                  {t("report.currentAddress")}:
                </div>
                <div className="text-xs text-slate-700 font-medium">
                  {!hasGpsFix ? (
                    <span className="font-semibold text-amber-700">
                      {t("sos.locationUnavailable", {
                        defaultValue: "Location unavailable",
                      })}
                    </span>
                  ) : incident.currentAddress &&
                    incident.currentAddress.trim().toLowerCase() ===
                      "waiting for gps signal" ? (
                    t("report.waitingForGps", {
                      defaultValue: "Waiting for GPS signal",
                    })
                  ) : (
                    incident.currentAddress || incident.locationName
                  )}
                </div>
                {hasGpsFix ? (
                  <div className="pt-2 text-[11px] font-mono text-emerald-700 flex items-start gap-2">
                    <Navigation className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-1 min-w-0">
                      <span>
                        {t("report.latitude")}:{" "}
                        <span
                          dir="ltr"
                          style={{ unicodeBidi: "isolate" }}
                          className="whitespace-nowrap"
                        >
                          {incident.lat.toFixed(5)}° N
                        </span>
                      </span>
                      <span>
                        {t("report.longitude")}:{" "}
                        <span
                          dir="ltr"
                          style={{ unicodeBidi: "isolate" }}
                          className="whitespace-nowrap"
                        >
                          {incident.lng.toFixed(5)}° E
                        </span>
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              <div
                data-pdf-block="1"
                className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs"
              >
                <div className="font-bold text-slate-600 text-[10px] uppercase">
                  {t("report.telemetryState")}:
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{t("report.battery")}:</span>
                  <span
                    dir="ltr"
                    style={{ unicodeBidi: "isolate" }}
                    className="font-bold text-emerald-700"
                  >
                    {incident.batteryLevel}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    {t("report.transitSpeed")}:
                  </span>
                  <span
                    dir="ltr"
                    style={{ unicodeBidi: "isolate" }}
                    className="font-bold text-indigo-700"
                  >
                    {telemetry.speedKmH} km/h
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{t("report.network")}:</span>
                  <span className="font-bold text-slate-800">
                    {networkLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Chronological Incident Timeline */}
          <div
            data-pdf-block="1"
            className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div className="flex items-center gap-2 text-indigo-700 font-bold text-xs uppercase tracking-wider min-w-0">
                <Clock className="w-4 h-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {t("report.timeline")}
                </span>
              </div>
              <span className="text-[10px] text-slate-600 font-mono min-w-0 break-words whitespace-normal max-w-full">
                {incident.timeline?.length || 0} {t("report.eventsRecorded")}
              </span>
            </div>

            <div className="space-y-2.5">
              {incident.timeline?.map((ev, idx) => (
                <div
                  key={ev.id || idx}
                  data-pdf-block="1"
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-1.5 min-w-0 text-xs break-words whitespace-normal"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div
                      dir={i18n.dir()}
                      className="min-w-0 flex-1 font-bold break-words text-slate-900 text-start"
                    >
                      {getTranslatedEventTitle(ev.title)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: "isolate" }}
                      className="text-[10px] font-mono text-indigo-700 font-bold whitespace-nowrap"
                    >
                      T+{ev.timeOffsetSec}s
                    </span>
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: "isolate" }}
                      className="text-[10px] text-slate-600 whitespace-nowrap"
                    >
                      {ev.timestamp
                        ? formatReportDate(ev.timestamp, reportTimeZone)
                        : ""}
                    </span>
                  </div>

                  <div
                    dir={i18n.dir()}
                    className="text-[11px] text-slate-600 text-start break-words min-w-0 whitespace-normal"
                    style={{ overflowWrap: "anywhere", whiteSpace: "normal" }}
                  >
                    {getTranslatedEventDesc(ev)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: FCM Notification & Guardian Dispatch Logs */}
          {incident.fcmLogs && incident.fcmLogs.length > 0 && (
            <div
              data-pdf-block="1"
              className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3"
            >
              <div className="flex items-center space-x-2 text-purple-700 font-bold text-xs uppercase tracking-wider">
                <PhoneCall className="w-4 h-4" />
                <span>
                  {t(isSample ? "report.sampleFcmRecord" : "report.fcmRecord")}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {incident.fcmLogs.map((log) => (
                  <div
                    key={log.id}
                    data-pdf-block="1"
                    className="p-3 bg-white border border-slate-200 rounded-xl text-xs space-y-1"
                  >
                    <div className="font-bold text-slate-900 flex justify-between">
                      <span>
                        {isSample
                          ? `${t("report.sampleGuardian")} (${t("report.sampleContact")})`
                          : `${log.contactName} (${log.relationship ? t(`dashboard.relationships.${String(log.relationship).toLowerCase()}`, { defaultValue: log.relationship }) : ""})`}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-mono ${
                          isSample
                            ? "text-amber-600"
                            : log.status === "PENDING"
                              ? "text-amber-500"
                              : log.status === "DELIVERED"
                                ? "text-emerald-500"
                                : log.status === "FAILED"
                                  ? "text-red-500"
                                  : "text-slate-600"
                        }`}
                      >
                        {isSample
                          ? t("report.sampleDispatchStatus")
                          : log.status === "PENDING"
                            ? "Sending..."
                            : log.status === "DELIVERED"
                              ? "Delivered"
                              : log.status === "FAILED"
                                ? "Failed"
                                : "No device"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono">
                      {isSample ? t("report.samplePhone") : log.contactPhone}
                    </div>
                    <div className="text-[10px] text-slate-600 font-mono">
                      {isSample
                        ? t("report.samplePushId")
                        : `Push ID: ${log.fcmMessageId ? log.fcmMessageId.slice(-16) : "N/A"}`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer Audit Verification */}
          <div
            data-pdf-block="1"
            className="pt-4 border-t border-slate-800 text-center text-[10px] text-slate-600 space-y-1"
          >
            <p>
              {t(
                isSafetySummary
                  ? "report.safetySummaryFooterTitle"
                  : "report.footerTitle",
              )}
            </p>
            <p>
              {t(
                isSafetySummary
                  ? "report.safetySummaryFooterDescription"
                  : "report.footerDescription",
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
