import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Phone,
  Radio,
  ShieldAlert,
  X,
  Send,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { useTranslation } from "react-i18next";
import { SmsFallbackPanel } from "../emergency/SmsFallbackPanel";
import { getNotifiedCount, getTotalTargets } from "../../utils/notifiedCount";

export const SOSModal: React.FC = () => {
  const { t, i18n } = useTranslation();
  const {
    isSosActive,
    sosCountdown,
    cancelSos,
    userProfile,
    contacts,
    telemetry,
    setCurrentTab,
    isOffline,
    activeIncident,
  } = useApp();
  const [isBeeping, setIsBeeping] = useState<boolean>(true);
  const [pendingTimedOut, setPendingTimedOut] = useState<boolean>(false);

  // Play audio sound oscillator in browser during countdown
  useEffect(() => {
    if (!isSosActive || sosCountdown === 0 || !isBeeping) return;

    let audioCtx: AudioContext | null = null;

    try {
      audioCtx = new (
        window.AudioContext || (window as any).webkitAudioContext
      )();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // Pitch 880Hz
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.onended = () => {
        try {
          if (audioCtx && audioCtx.state !== "closed") {
            audioCtx.close().catch(() => {});
          }
        } catch (e) {
          // already closed, ignore
        }
      };

      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch (e) {
      // Browser audio context policy fallback
    }

    return () => {
      try {
        if (audioCtx && audioCtx.state !== "closed") {
          audioCtx.close().catch(() => {});
        }
      } catch (e) {
        // already closed, ignore
      }
    };
  }, [isSosActive, sosCountdown, isBeeping]);

  // If the server has not answered 8 seconds after dispatch, stop showing "Sending..."
  // and treat the alert as not delivered, so the screen never stays stuck.
  useEffect(() => {
    setPendingTimedOut(false);
    if (!isSosActive || sosCountdown !== 0) return;
    const hasServerResult = typeof activeIncident?.delivered === "number";
    const dispatchPending = activeIncident?.dispatchPending ?? false;
    if (hasServerResult || (!dispatchPending && !activeIncident)) return;
    const timer = setTimeout(() => setPendingTimedOut(true), 8000);
    return () => clearTimeout(timer);
  }, [
    isSosActive,
    sosCountdown,
    activeIncident?.id,
    activeIncident?.dispatchPending,
    activeIncident?.delivered,
  ]);

  if (!isSosActive) return null;

  const isDispatched = sosCountdown === 0;
  const isQueued = isOffline || activeIncident?.status === "QUEUED";

  // Coordinates: short, readable and language-neutral (e.g. 24.8574° N, 67.2742° E).
  const latNum = Number(telemetry.currentLat);
  const lngNum = Number(telemetry.currentLng);
  const hasFix =
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    !(latNum === 0 && lngNum === 0);
  const coordsText = hasFix
    ? `${Math.abs(latNum).toFixed(4)}° ${latNum >= 0 ? "N" : "S"}, ${Math.abs(lngNum).toFixed(4)}° ${lngNum >= 0 ? "E" : "W"}`
    : "";
  const rawLocName = String(telemetry.lastLocationName || "").trim();
  const locationName =
    !rawLocName || rawLocName.toLowerCase() === "location not yet available"
      ? ""
      : rawLocName.toLowerCase() === "waiting for gps signal"
        ? t("report.waitingForGps", { defaultValue: "Waiting for GPS signal" })
        : rawLocName;
  const accuracyNum = Number(telemetry.gpsAccuracyMeters);
  const accuracyText =
    Number.isFinite(accuracyNum) && accuracyNum > 0
      ? `±${Math.round(accuracyNum)}m`
      : "—";

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-3 sm:p-4 bg-primary/40 backdrop-blur-lg animate-in fade-in">
      <div
        className="relative w-full max-w-lg my-auto max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-surface border-2 border-emergency rounded-3xl shadow-2xl p-6 pb-6 text-primary text-center"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {/* Close / Cancel Button */}
        <button
          onClick={cancelSos}
          className="absolute top-4 right-4 p-2 text-muted hover:text-primary bg-surface-hover rounded-full transition"
        >
          <X className="w-5 h-5" />
        </button>

        {!isDispatched ? (
          /* COUNTDOWN MODE */
          <div className="py-6 flex flex-col items-center">
            <div className="relative flex items-center justify-center w-32 h-32 mb-6">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75"></span>
              <div className="relative z-10 w-28 h-28 rounded-full bg-rose-600 border-4 border-white flex flex-col items-center justify-center shadow-lg shadow-rose-600/50">
                <span className="text-4xl font-extrabold text-on-accent animate-pulse">
                  {sosCountdown}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-rose-100">
                  {t("sos.sec")}
                </span>
              </div>
            </div>

            <h2 className="text-2xl font-black text-rose-500 dark:text-rose-400 tracking-tight flex items-center justify-center gap-2">
              <AlertTriangle className="w-6 h-6 animate-bounce" />
              {t("sos.panicTitle")}
            </h2>
            <p className="mt-2 text-sm text-muted max-w-xs">
              {t("sos.broadcastCountdown", { seconds: sosCountdown })}
            </p>

            <div className="mt-6 flex flex-col sm:flex-row gap-3 w-full max-w-xs">
              <button
                onClick={cancelSos}
                className="w-full py-3 px-4 font-bold text-primary bg-amber-400 hover:bg-amber-300 rounded-xl shadow-lg transition"
              >
                {t("sos.cancelFalseAlarm")}
              </button>
            </div>

            <button
              onClick={() => setIsBeeping(!isBeeping)}
              className="mt-4 text-xs text-slate-400 underline hover:text-slate-200"
            >
              {isBeeping ? t("sos.muteSiren") : t("sos.enableSiren")}
            </button>
          </div>
        ) : (
          /* DISPATCHED MODE */
          (() => {
            const totalContacts = contacts.length;
            const linkedGuardiansCount =
              userProfile.linkedGuardianUids?.length || 0;

            const notifiedCount = getNotifiedCount(
              activeIncident,
              contacts,
              linkedGuardiansCount,
            );
            const deliveredCount = notifiedCount;
            const totalTargets = getTotalTargets(
              activeIncident,
              contacts,
              linkedGuardiansCount,
            );

            const realTargetCount = Math.max(
              totalContacts,
              linkedGuardiansCount,
            );
            const hasAnyTarget = realTargetCount > 0;
            const nobodyAlerted = !hasAnyTarget;
            const dispatchPending = activeIncident?.dispatchPending ?? false;
            const hasServerResult =
              typeof activeIncident?.delivered === "number";
            const isPending =
              (dispatchPending &&
                pendingTimedOut === false &&
                hasServerResult === false) ||
              (hasServerResult === false &&
                isQueued === false &&
                hasAnyTarget &&
                pendingTimedOut === false);
            const isSlow =
              hasServerResult === false &&
              isQueued === false &&
              hasAnyTarget &&
              pendingTimedOut === true;
            const alertNotDelivered =
              nobodyAlerted === false &&
              isPending === false &&
              isSlow === false &&
              (isQueued || notifiedCount === 0);
            const atLeastOneDelivered = isQueued === false && notifiedCount > 0;

            return (
              <div className="py-4 flex flex-col items-center">
                <div
                  className={`w-16 h-16 rounded-full ${nobodyAlerted || alertNotDelivered || isSlow ? "bg-amber-500/20 border border-amber-500 text-amber-500" : "bg-rose-600/20 border border-rose-500 text-rose-500"} flex items-center justify-center mb-4 animate-bounce`}
                >
                  <ShieldAlert className="w-10 h-10" />
                </div>

                {/* Status pill only for the "dispatched" case. For warning states the heading below
                    already says the same thing, so no duplicate text is shown. */}
                {atLeastOneDelivered && (
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emergency text-on-accent uppercase tracking-widest mb-2 animate-pulse">
                    {t("sos.broadcastDispatched")}
                  </span>
                )}

                <h2
                  className={`text-xl font-bold ${nobodyAlerted || alertNotDelivered || isSlow ? "text-amber-500 dark:text-amber-400" : "text-primary dark:text-primary"}`}
                >
                  {nobodyAlerted
                    ? t("sos.status.nobodyAlertedTitle")
                    : isSlow
                      ? t("sos.status.slowHeadline", {
                          defaultValue: "Still sending your alert...",
                        })
                      : alertNotDelivered
                        ? t("sos.status.alertNotDeliveredTitle")
                        : isQueued
                          ? t("sos.panicSavedOnDevice")
                          : t("sos.dispatchActive")}
                </h2>
                <p className="text-xs text-muted mt-1 max-w-sm">
                  {nobodyAlerted
                    ? t("sos.status.nobodyAlertedBody")
                    : isSlow
                      ? t("sos.status.slowBody", {
                          defaultValue:
                            "If you are in danger, call Police 15 or send an SMS now.",
                        })
                      : alertNotDelivered
                        ? t("sos.status.alertNotDeliveredBody")
                        : isPending
                          ? t("sos.sendingAlert", {
                              defaultValue: "Sending alert...",
                            })
                          : isQueued
                            ? t("sos.panicSavedDescription")
                            : t("sos.pushDeliveredCount", {
                                delivered: deliveredCount,
                                total: totalTargets,
                              })}
                </p>

                {/* GPS Telemetry Box */}
                <div className="w-full mt-4 p-3 bg-surface-hover rounded-xl border border-default text-start text-xs space-y-2">
                  <div className="flex items-center text-rose-400 font-semibold gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{t("sos.broadcastingCoordinates")}:</span>
                  </div>

                  {hasFix ? (
                    <div className="font-mono text-emerald-500 dark:text-emerald-400 text-sm font-semibold">
                      <bdi dir="ltr">{coordsText}</bdi>
                    </div>
                  ) : (
                    <div className="text-amber-500 dark:text-amber-400 text-sm font-semibold">
                      {t("sos.locationUnavailable", {
                        defaultValue: "Location unavailable",
                      })}
                    </div>
                  )}

                  {locationName && (
                    <div
                      dir={i18n.dir()}
                      className="text-[11px] text-muted leading-relaxed break-words text-start"
                    >
                      {locationName}
                    </div>
                  )}

                  <div className="text-muted text-[11px] flex items-center justify-between gap-3 py-1.5 px-2.5 bg-surface/50 rounded-lg">
                    <span>
                      {t("sos.battery")}:{" "}
                      <bdi dir="ltr">{telemetry.batteryLevel}%</bdi>
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 font-bold">
                      •
                    </span>
                    <span>
                      {t("sos.accuracy")}: <bdi dir="ltr">{accuracyText}</bdi>
                    </span>
                  </div>
                </div>

                {/* Call Police 15 Button (Large Primary Button, above SMS panel, in all cases) */}
                <a
                  href="tel:15"
                  className="w-full mt-4 py-3.5 px-4 font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-lg flex items-center justify-center gap-2.5 transition transform hover:scale-[1.02]"
                >
                  <Phone className="w-5 h-5 text-white animate-pulse" />
                  <span>{t("sos.police15")}</span>
                </a>

                <SmsFallbackPanel />

                {/* Contacts Dispatched List or Add Emergency Contact Button */}
                {contacts.length === 0 ? (
                  <div className="w-full mt-4 text-center">
                    <button
                      onClick={() => {
                        cancelSos();
                        setCurrentTab("contacts");
                      }}
                      className="w-full py-3 px-4 font-bold text-primary bg-surface-hover hover:bg-border border border-default rounded-xl flex items-center justify-center gap-2 transition shadow-md"
                    >
                      <span>{t("sos.addEmergencyContact")}</span>
                    </button>
                  </div>
                ) : (
                  <div className="w-full mt-4 text-start">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      {t("sos.notifiedContacts", { count: contacts.length })}:
                    </span>
                    <div className="mt-2 space-y-2 max-h-36 overflow-y-auto pe-1">
                      {contacts.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-hover border border-default text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2 h-2 shrink-0 rounded-full bg-emerald-500 animate-pulse"></span>
                            <span className="font-semibold text-primary truncate">
                              {c.name}
                            </span>
                            <span className="text-[10px] text-muted shrink-0">
                              (
                              {t(
                                `dashboard.relationships.${String(c.relationship).toLowerCase()}`,
                                { defaultValue: c.relationship },
                              )}
                              )
                            </span>
                          </div>
                          {(() => {
                            const waiting =
                              isOffline || activeIncident?.status === "QUEUED";
                            const noContacts = contacts.length === 0;
                            const log =
                              !waiting && !noContacts
                                ? activeIncident?.fcmLogs?.find(
                                    (l) => l.contactName === c.name,
                                  )
                                : null;
                            const status = log
                              ? log.status
                              : waiting
                                ? "WAITING"
                                : noContacts
                                  ? "NO_CONTACTS"
                                  : "PENDING";

                            const colorClass =
                              status === "DELIVERED"
                                ? "text-emerald-400"
                                : status === "PENDING" || status === "WAITING"
                                  ? "text-amber-400"
                                  : status === "FAILED"
                                    ? "text-rose-400"
                                    : "text-muted";

                            const text = waiting
                              ? t("sos.waitingForInternet")
                              : noContacts
                                ? t("sos.noContactsLinked")
                                : status === "PENDING"
                                  ? t("sos.contactSending", {
                                      defaultValue: "Sending...",
                                    })
                                  : status === "DELIVERED"
                                    ? t("sos.contactSent", {
                                        defaultValue: "Notification sent",
                                      })
                                    : status === "FAILED"
                                      ? t("sos.contactFailed", {
                                          defaultValue: "Delivery failed",
                                        })
                                      : t("sos.contactNoDevice", {
                                          defaultValue:
                                            "No device linked — use SMS instead",
                                        });

                            return (
                              <div
                                className={`flex items-center gap-1.5 ${colorClass} text-[10px] font-mono shrink-0`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{text}</span>
                              </div>
                            );
                          })()}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Helpline Actions */}
                <div className="mt-6 flex flex-col sm:flex-row gap-2 w-full">
                  <button
                    onClick={() => {
                      cancelSos();
                      setCurrentTab("emergency");
                    }}
                    className="flex-1 py-3 px-3 font-bold text-on-accent bg-emergency hover:bg-emergency-hover rounded-xl flex items-center justify-center gap-2 shadow-lg transition"
                  >
                    <Radio className="w-4 h-4 animate-pulse" />
                    <span>{t("sos.openDashboard")}</span>
                  </button>
                  <button
                    onClick={cancelSos}
                    className="py-3 px-3 font-semibold text-muted hover:text-primary bg-surface-hover hover:bg-border rounded-xl transition"
                  >
                    {t("sos.dismiss")}
                  </button>
                </div>
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
};
