import React, { useState, useEffect, useRef } from "react";
import {
  AlertTriangle,
  Volume2,
  VolumeX,
  Zap,
  Smartphone,
  Sliders,
  CheckCircle2,
  Clock,
  Flame,
  ShieldAlert,
  Play,
  Activity,
  BellRing,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { useTranslation } from "react-i18next";
import { Tooltip } from "../common/Tooltip";

export const EmergencySosButton: React.FC = () => {
  const { t } = useTranslation();
  const {
    userProfile,
    isSosActive,
    sosCountdown,
    triggerSos,
    cancelSos,
    dispatchEmergencyIncident,
    settings,
    updateSettings,
    contacts,
    checkInDeadline,
    checkInFinalWarning,
    startCheckIn,
    cancelCheckIn,
    updateProfile,
  } = useApp();

  const [isPressing, setIsPressing] = useState(false);
  const [pressProgress, setPressProgress] = useState(0); // 0 to 100
  const [nowTick, setNowTick] = useState(Date.now());
  const [selectedCheckInMin, setSelectedCheckInMin] = useState<number>(30);
  const pressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!checkInDeadline) {
      setNowTick(Date.now());
      return;
    }
    const interval = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [checkInDeadline]);

  // Press & Hold Handler
  const startHold = () => {
    setIsPressing(true);
    setPressProgress(0);

    const holdMs = (settings.sosHoldDurationSec || 3) * 1000;
    const intervalMs = 50;
    const increment = (intervalMs / holdMs) * 100;

    progressIntervalRef.current = setInterval(() => {
      setPressProgress((prev) => {
      if (prev + increment >= 100) {
        clearInterval(progressIntervalRef.current!);
        dispatchEmergencyIncident("Hold SOS Button Completed");
        return 100;
      }
      return prev + increment;
      });

    }, intervalMs);
  };

  const endHold = () => {
    setIsPressing(false);
    setPressProgress(0);
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  };

  const triggerInstantSos = () => {
    dispatchEmergencyIncident("Instant Single-Tap SOS");
  };

  const simulateShakeGps = () => {
    dispatchEmergencyIncident("Simulated Shake-to-SOS Gesture");
  };

  const simulateVolumeShortcut = () => {
    dispatchEmergencyIncident("Simulated Triple Volume Button Click");
  };

  return (
    <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-8 text-primary shadow-sm relative overflow-hidden">
      <div className="relative z-10 flex flex-col items-center text-center space-y-6">
        
        {/* Header Title */}
        <div>
          <span className="px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-surface-hover text-emergency border border-emergency/30 inline-flex items-center gap-1.5 mb-2">
            <span className="w-2 h-2 rounded-full bg-emergency animate-ping"></span>
            {t("sos.panicCore")}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-primary tracking-tight">
            {t("sos.dispatchButton")}
          </h2>
          <p className="text-xs sm:text-sm text-text-muted max-w-md mx-auto mt-1">
            {Math.max(userProfile?.linkedGuardianUids?.length || 0, contacts.length) > 0
              ? t("sos.linkedGuardiansSummary", { count: Math.max(userProfile?.linkedGuardianUids?.length || 0, contacts.length), seconds: settings.sosHoldDurationSec || 3 })
              : t("sos.noGuardianLinkedYet", { seconds: settings.sosHoldDurationSec || 3 })}
          </p>
        </div>

        {/* Check-In Safety Timer Card */}
        <div className="bg-surface-hover rounded-2xl p-4 border border-default space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-sm text-primary flex items-center gap-2">
              <Clock className="w-4 h-4 text-accent" />
              {t("sos.checkInTimer")}
            </h3>
            {checkInDeadline && (
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold text-on-accent ${nowTick + 120000 >= checkInDeadline ? "bg-emergency animate-pulse" : "bg-accent"}`}>
                {Math.floor((checkInDeadline - nowTick) / 60000)}:
                {Math.floor(((checkInDeadline - nowTick) % 60000) / 1000).toString().padStart(2, '0')}
              </span>
            )}
          </div>

          {checkInFinalWarning && (
            <div className="rounded-lg p-2 bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
              {t("sos.checkInExpired")}
            </div>
          )}
          
          {!checkInDeadline ? (
            <div className="flex gap-2">
              {[30, 60, 120].map((min) => (
                <button
                  key={min}
                  onClick={() => {
                    setSelectedCheckInMin(min);
                    startCheckIn(min);
                  }}
                  className={`flex-1 py-1.5 px-3 rounded-full text-xs font-bold transition border ${
                    selectedCheckInMin === min
                      ? "bg-accent text-on-accent border-accent shadow-sm"
                      : "bg-surface-hover text-primary border-default hover:bg-border"
                  }`}
                >
                  {t("sos.minutes", { count: min })}
                </button>
              ))}
            </div>
          ) : (
            <button
              onClick={cancelCheckIn}
              className="w-full py-2 text-xs font-bold bg-accent hover:bg-accent-hover text-on-accent rounded-xl transition"
            >
              {t("sos.cancelCheckIn")}
            </button>
          )}
        </div>

        {/* Large Central SOS Button */}
        {!userProfile.hasSeenSosTooltip ? (
            <Tooltip
                text={t("sos.sosTooltip")}
                onDismiss={() => updateProfile({ hasSeenSosTooltip: true })}
            >
                <div className="relative my-4 flex items-center justify-center">
                {/* Ripple rings */}
                <div className="absolute w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-emergency/15 animate-ping pointer-events-none"></div>
                <div className="absolute w-48 h-48 sm:w-64 sm:h-64 rounded-full border-2 border-emergency/30 animate-pulse pointer-events-none"></div>

                {/* SVG Circular Progress Ring */}
                <svg className="w-48 h-48 sm:w-64 sm:h-64 transform -rotate-90 pointer-events-none absolute">
                    <circle
                    cx="50%"
                    cy="50%"
                    r="42%"
                    className="stroke-border fill-none"
                    strokeWidth="8"
                    />
                    <circle
                    cx="50%"
                    cy="50%"
                    r="42%"
                    className="stroke-emergency fill-none transition-all duration-75"
                    strokeWidth="8"
                    strokeDasharray="264"
                    strokeDashoffset={264 - (264 * pressProgress) / 100}
                    strokeLinecap="round"
                    />
                </svg>

                {/* Main Hold Button */}
                <button
                    onMouseDown={startHold}
                    onMouseUp={endHold}
                    onMouseLeave={endHold}
                    onTouchStart={startHold}
                    onTouchEnd={endHold}
                    className={`w-48 h-48 sm:w-64 sm:h-64 rounded-full bg-emergency text-white font-black shadow-2xl flex flex-col items-center justify-center transition-all duration-200 transform ${
                    isPressing
                        ? "scale-95 shadow-red-900/40 ring-8 ring-emergency/30"
                        : "hover:scale-105 shadow-red-500/30"
                    }`}
                >
                    <AlertTriangle className={`w-10 h-10 sm:w-14 sm:h-14 mb-1 ${isPressing ? "animate-bounce" : "animate-pulse"}`} />
                    <span className="text-3xl sm:text-4xl font-black tracking-widest">
                    {isPressing ? `${Math.round(pressProgress)}%` : "SOS"}
                    </span>
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-rose-50 opacity-90 mt-0.5">
                    {isPressing ? "Hold to Trigger" : "Press & Hold"}
                    </span>
                </button>
                </div>
            </Tooltip>
        ) : (
            <div className="relative my-4 flex items-center justify-center">
            {/* Ripple rings */}
            <div className="absolute w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-emergency/15 animate-ping pointer-events-none"></div>
            <div className="absolute w-48 h-48 sm:w-64 sm:h-64 rounded-full border-2 border-emergency/30 animate-pulse pointer-events-none"></div>

            {/* SVG Circular Progress Ring */}
            <svg className="w-48 h-48 sm:w-64 sm:h-64 transform -rotate-90 pointer-events-none absolute">
                <circle
                cx="50%"
                cy="50%"
                r="42%"
                className="stroke-border fill-none"
                strokeWidth="8"
                />
                <circle
                cx="50%"
                cy="50%"
                r="42%"
                className="stroke-emergency fill-none transition-all duration-75"
                strokeWidth="8"
                strokeDasharray="264"
                strokeDashoffset={264 - (264 * pressProgress) / 100}
                strokeLinecap="round"
                />
            </svg>

            {/* Main Hold Button */}
            <button
                onMouseDown={startHold}
                onMouseUp={endHold}
                onMouseLeave={endHold}
                onTouchStart={startHold}
                onTouchEnd={endHold}
                className={`w-48 h-48 sm:w-64 sm:h-64 rounded-full bg-emergency text-white font-black shadow-2xl flex flex-col items-center justify-center transition-all duration-200 transform ${
                isPressing
                    ? "scale-95 shadow-red-900/40 ring-8 ring-emergency/30"
                    : "hover:scale-105 shadow-red-500/30"
                }`}
            >
                <AlertTriangle className={`w-10 h-10 sm:w-14 sm:h-14 mb-1 ${isPressing ? "animate-bounce" : "animate-pulse"}`} />
                <span className="text-3xl sm:text-4xl font-black tracking-widest">
                {isPressing ? `${Math.round(pressProgress)}%` : "SOS"}
                </span>
                <span className="text-[10px] uppercase font-extrabold tracking-wider text-rose-50 opacity-90 mt-0.5">
                {isPressing ? t("sos.holdToTrigger") : t("sos.pressHold")}
                </span>
            </button>
            </div>
        )}

        {/* Instant Panic Action Button */}
        <div className="w-full max-w-md flex flex-col sm:flex-row gap-3">
          <button
            onClick={triggerInstantSos}
            className="flex-1 py-3.5 px-4 bg-emergency hover:bg-emergency-hover text-white font-black rounded-2xl text-xs uppercase tracking-wider shadow-lg shadow-emergency/40 flex items-center justify-center gap-2 transition transform hover:scale-[1.02] active:scale-95"
          >
            <Flame className="w-4 h-4 fill-white" />
            <span>{t("sos.instantDispatch")}</span>
          </button>
        </div>

        {/* SOS Controls & Shortcut Settings Strip */}
        <div className="w-full max-w-2xl bg-surface border border-default rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-left">
          
          {/* Hold Duration Config */}
          <div className="space-y-1.5">
            <div className="font-bold text-primary flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-accent" />
              <span>{t("sos.holdDuration")}:</span>
            </div>
            <div className="flex gap-1">
              {[1, 3, 5].map((sec) => (
                <button
                  key={sec}
                  onClick={() => updateSettings({ sosHoldDurationSec: sec })}
                  className={`flex-1 py-1 rounded-lg text-[11px] font-extrabold transition ${
                    settings.sosHoldDurationSec === sec
                      ? "bg-accent text-on-accent"
                      : "bg-surface-hover text-muted hover:bg-border"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          {/* Silent SOS Stealth Mode Toggle */}
          <div className="space-y-1.5">
            <div className="font-bold text-primary flex items-center gap-1.5">
              {settings.silentSosMode ? (
                <VolumeX className="w-3.5 h-3.5 text-amber-600" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-accent" />
              )}
              <span>{t("sos.stealthMode")}:</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={settings.silentSosMode}
                aria-label={t("sos.stealthMode")}
                onClick={() => updateSettings({ silentSosMode: !settings.silentSosMode })}
              >
                <span />
              </button>
              <span className="text-[10px] font-bold text-text-muted">
                {settings.silentSosMode ? t("sos.silentNoSiren") : t("sos.audibleAlarmActive")}
              </span>
            </div>
          </div>

          {/* Physical Gesture Simulators */}
          <div className="space-y-1.5">
            <div className="font-bold text-primary flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-emergency" />
              <span>{t("sos.gestureTest")}:</span>
            </div>
            <div className="flex gap-1">
              <button
                onClick={simulateShakeGps}
                className="w-full py-1.5 px-2 bg-transparent border border-default text-primary hover:bg-surface-hover rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
                title={t("sos.simulateShake")}
              >
                <Smartphone className="w-3.5 h-3.5 text-emergency shrink-0" />
                <span className="truncate">{t("sos.shakePhone")}</span>
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
