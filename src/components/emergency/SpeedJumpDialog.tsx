import React, { useEffect, useRef, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useApp } from "../../context/AppState";
import { authedFetch } from "../../utils/authedFetch";

const WINDOW_SECONDS = 30;

/**
 * Shown when the user's speed suddenly jumps from walking to vehicle speed
 * (isSuddenSpeedIncreaseDetected). Asks "Are you OK?" for 30 seconds.
 * If there is no answer, guardians get a quiet notification (NOT a full SOS).
 * Off by default; enabled from Settings.
 */
export const SpeedJumpDialog: React.FC = () => {
  const { t } = useTranslation();
  const { settings, telemetry, isSuddenSpeedIncreaseDetected, activeIncident } = useApp();

  const [open, setOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(WINDOW_SECONDS);

  const deadlineRef = useRef<number>(0);
  const promptedRef = useRef<boolean>(false);
  const sentRef = useRef<boolean>(false);
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;

  const enabled = Boolean(settings?.speedJumpAlertEnabled);


  // Open once per walking -> vehicle jump
  useEffect(() => {
    if (!isSuddenSpeedIncreaseDetected) {
      promptedRef.current = false;
      return;
    }
    if (!enabled || activeIncident || promptedRef.current) return;
    promptedRef.current = true;
    sentRef.current = false;
    deadlineRef.current = Date.now() + WINDOW_SECONDS * 1000;
    setSecondsLeft(WINDOW_SECONDS);
    setOpen(true);
  }, [isSuddenSpeedIncreaseDetected, enabled, activeIncident]);

  const sendGuardianAlert = async () => {
    if (sentRef.current) return;
    sentRef.current = true;
    setOpen(false);
    const tel = telemetryRef.current;
    try {
      await authedFetch("/api/fcm/send-geofence-alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: tel.currentAddress,
          lat: tel.currentLat,
          lng: tel.currentLng,
          eventType: "SPEED_JUMP",
          zoneName: "",
        }),
      });
    } catch (e) {
      console.warn("Speed jump alert dispatch failed:", e);
    }
  };

  // Countdown
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        void sendGuardianAlert();
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const handleImOk = () => {
    sentRef.current = true;
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-primary/40 backdrop-blur-md"
      role="alertdialog"
      aria-live="assertive"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-surface border-2 border-amber-500 rounded-3xl shadow-2xl overflow-hidden">
        <div className="h-1.5 w-full bg-amber-500 animate-pulse" />
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 shrink-0">
              <ShieldAlert className="w-7 h-7 text-amber-400" />
            </div>
            <h2 className="text-lg font-bold text-primary break-words min-w-0">
              {t("speedJump.title")}
            </h2>
          </div>
          <p className="text-sm text-text-muted break-words">{t("speedJump.body")}</p>
          <p className="text-xs font-bold text-amber-600 dark:text-amber-400 break-words">
            {t("speedJump.countdown", { seconds: secondsLeft })}
          </p>
          <button
            type="button"
            onClick={handleImOk}
            className="w-full py-3 rounded-2xl bg-teal-600 text-white font-bold text-sm"
          >
            {t("speedJump.imOk")}
          </button>
        </div>
      </div>
    </div>
  );
};
