import React, { useEffect, useState, useRef } from "react";
import { ShieldAlert, CheckCircle2, X } from "lucide-react";
import { useApp } from "../../context/AppState";
import { useTranslation } from "react-i18next";

/**
 * Full-screen confirmation dialog shown when a Check-In deadline is reached.
 * Replaces the previous behavior of immediately dispatching an SOS incident.
 *
 * Flow:
 *  - Check-In timer reaches its deadline.
 *  - This dialog appears with a 60-second countdown.
 *  - If the user taps "I'm OK" within 60s, the check-in is cancelled.
 *  - If the user is detected as active (pointer/key/touch/visibility) during
 *    the 60s window, the dialog auto-dismisses and cancels the check-in.
 *  - If neither happens, after 60s the SOS incident is dispatched.
 */
export const CheckInConfirmationDialog: React.FC = () => {
  const { t } = useTranslation();
  const {
    checkInDeadline,
    checkInFinalWarning,
    cancelCheckIn,
    dispatchEmergencyIncident,
  } = useApp();

  const [secondsLeft, setSecondsLeft] = useState<number>(60);
  const tickRef = useRef<number | null>(null);
  const dispatchedRef = useRef<boolean>(false);

  // Show / hide based on the final-warning state from the context
  const isOpen = Boolean(checkInDeadline && checkInFinalWarning);

  // Reset the internal countdown whenever the dialog opens
  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(60);
      dispatchedRef.current = false;
      if (tickRef.current !== null) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }

    // Calculate remaining seconds based on the deadline minus a 60s grace
    const tick = () => {
      if (!checkInDeadline) return;
      const remainingMs = checkInDeadline + 60_000 - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      setSecondsLeft(remainingSec);
    };
    tick();
    tickRef.current = window.setInterval(tick, 250);

    return () => {
      if (tickRef.current !== null) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
  }, [isOpen, checkInDeadline]);

  // When the 60s window fully elapses, dispatch the SOS exactly once
  useEffect(() => {
    if (!isOpen) return;
    if (secondsLeft > 0) return;
    if (dispatchedRef.current) return;
    dispatchedRef.current = true;
    dispatchEmergencyIncident("Check-In Timer Missed — Automatic Dead-Man's Switch Trigger");
  }, [secondsLeft, isOpen, dispatchEmergencyIncident]);

  if (!isOpen) return null;

  const handleImOk = () => {
    cancelCheckIn();
  };

  return (
    <div
      className="fixed inset-0 z-10000 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-md"
      role="alertdialog"
      aria-live="assertive"
      aria-modal="true"
    >
      <div className="relative w-full max-w-md bg-surface border-2 border-amber-500 rounded-3xl shadow-2xl shadow-amber-900/60 overflow-hidden">
        {/* Pulsing top bar */}
        <div className="h-1.5 w-full bg-amber-500 animate-pulse" />

        <div className="p-6">
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 animate-pulse">
                <ShieldAlert className="w-7 h-7 text-amber-400" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-amber-400 uppercase tracking-widest">
                  {t("checkIn.expired")}
                </p>
                <h2 className="text-xl font-black text-on-accent leading-tight">
                  {t("checkIn.areYouOkay")}
                </h2>
              </div>
            </div>
          </div>

          {/* Countdown ring */}
          <div className="flex flex-col items-center justify-center my-6">
            <div className="relative w-32 h-32">
              <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="rgba(245, 158, 11, 0.2)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="var(--color-warning)"
                  strokeWidth="8"
                  strokeDasharray={2 * Math.PI * 44}
                  strokeDashoffset={2 * Math.PI * 44 * (1 - secondsLeft / 60)}
                  strokeLinecap="round"
                  style={{ transition: "stroke-dashoffset 0.25s linear" }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-4xl font-black text-amber-300 tabular-nums">
                    {secondsLeft}
                  </div>
                  <div className="text-[10px] font-bold text-amber-200/80 uppercase tracking-widest">
                    {t("checkIn.seconds")}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Body copy */}
          <p className="text-center text-sm text-amber-100/90 mb-2">
            {t("checkIn.expiredDescription")}
          </p>
          <p className="text-center text-xs text-amber-200/60 mb-5">
            {t("checkIn.cancelDescription")}
          </p>

          {/* Primary action — cancel the alert */}
          <button
            onClick={handleImOk}
            className="w-full flex items-center justify-center gap-2 px-4 py-4 bg-accent hover:bg-accent-hover text-on-accent text-base font-black rounded-2xl shadow-lg shadow-emerald-900/40 transition transform active:scale-95"
            autoFocus
          >
            <CheckCircle2 className="w-5 h-5" />
            {t("checkIn.cancelAlert")}
          </button>

          {/* Secondary — proceed with SOS */}
          <button
            onClick={() => {
              if (!dispatchedRef.current) {
                dispatchedRef.current = true;
                dispatchEmergencyIncident("Check-In Timer — User Confirmed Distress");
              }
            }}
            className="mt-2 w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-900/40 hover:bg-red-900/60 text-red-200 text-xs font-bold rounded-xl border border-red-700/40 transition"
          >
            <ShieldAlert className="w-4 h-4" />
            {t("checkIn.sendSos")}
          </button>

          <p className="mt-4 text-center text-[10px] text-amber-200/40">
            {t("checkIn.footer")}
          </p>
        </div>
      </div>
    </div>
  );
};
