import React, { useState } from "react";
import {
  Battery,
  Signal,
  Moon,
  Sun,
  Lock,
  Unlock,
  AlertTriangle,
  UserCheck,
  Languages,
  MapPin,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { UserRole, AppSettings } from "../../types";
import { HelpIcon } from "./HelpIcon";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { useTranslation } from "react-i18next";
import { unlockDevice } from "../../lib/deviceLock";

export const Header: React.FC<{
  onOpenAiDrawer: () => void;
  helpTitle: string;
  helpContent: string;
}> = ({ onOpenAiDrawer, helpTitle, helpContent }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const {
    userProfile,
    telemetry,
    settings,
    toggleTheme,
    setLanguage,
    triggerSos,
    isBiometricsUnlocked,
    lockBiometrics,
    updateProfile,
    isOffline,
    queuedIncidentsCount,
    isDeviceLockEnabled,
    unlockBiometrics,
  } = useApp();

  const [showRoleMenu, setShowRoleMenu] = useState(false);

  const roles: UserRole[] = ["Woman", "Parent", "Child"];

  return (
    <header className="h-16 flex items-center justify-between px-2 sm:px-4 max-[400px]:px-1.5 max-[400px]:gap-0.5 border-b border-black/5 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md sticky top-0 z-40 transition-all">
      <div className="max-w-7xl mx-auto w-full flex items-center justify-between min-w-0">
        {/* Brand & Logo */}
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 shrink">
          <div className="flex items-center justify-center shrink-0">
            <img
              src="/icon-192.png"
              alt="GuardianAI Logo"
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
            />
          </div>
          <div className="min-w-0 truncate">
            <div className="flex items-center space-x-2 flex-wrap sm:flex-nowrap min-w-0">
              <span className="text-base sm:text-xl font-bold bg-gradient-to-r from-teal-600 to-teal-400 bg-clip-text text-transparent tracking-tight whitespace-nowrap truncate min-w-0 max-[359px]:hidden">
                GuardianAI 360
              </span>
              <div className="hidden sm:flex items-center space-x-2">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${isOffline ? "text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800" : "text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800"}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isOffline ? "bg-red-500" : "bg-teal-500"}`} />
                  {isOffline ? t("common.offline") : t("common.secure")}
                </span>
                {queuedIncidentsCount > 0 && (
                  <span className="text-[10px] font-semibold text-amber-600">
                    • {queuedIncidentsCount} {t("common.queued")}
                  </span>
                )}
              </div>
            </div>
            <p className="text-[11px] font-medium text-text-muted hidden xl:block">
              {t("common.tagline")}
            </p>
          </div>
        </div>

        {/* Telemetry & Quick Indicators */}
        <div className="hidden xl:flex items-center space-x-4 text-xs font-medium text-text-muted px-4 py-2 rounded-full bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <div className="flex items-center space-x-1.5">
            <Battery
              className={`w-4 h-4 ${telemetry.batteryLevel < 20 ? "text-emergency animate-pulse" : "text-text-muted"}`}
            />
            <span className="font-mono">{telemetry.batteryLevel}%</span>
          </div>
          <div className="h-3 w-px bg-border"></div>
          <div className="flex items-center space-x-1.5">
            <Signal
              className={`w-4 h-4 ${isOnline ? "text-text-muted" : "text-emergency"}`}
            />
            <span className={isOnline ? "" : "text-emergency"}>
              {isOnline ? t("common.online") : t("common.offline")}
            </span>
          </div>
          <div className="h-3 w-px bg-border"></div>
          <span className="flex items-center gap-1 text-text-muted">
            <MapPin className="w-3.5 h-3.5 text-text-muted shrink-0" />
            <span className="whitespace-nowrap">
              {t("common.gpsLocked")} ({telemetry.gpsAccuracyMeters}m)
            </span>
          </span>
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0 max-[400px]:space-x-0.5">
          {/* Offline / queued indicator (also on phones) */}
          {(isOffline || queuedIncidentsCount > 0) && (
            <span className="sm:hidden inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-300 dark:border-red-800 shrink-0 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              {isOffline ? t("common.offline") : queuedIncidentsCount + " " + t("common.queued")}
            </span>
          )}

          {/* Account chip (read-only) */}
          <div
            data-account-chip
            title={userProfile.name}
            className="flex items-center gap-2 p-0.5 sm:px-2 sm:py-1.5 rounded-full sm:rounded-xl sm:bg-surface-hover sm:border sm:border-default shrink-0 max-w-[200px]"
          >
            <span className="w-7 h-7 rounded-full bg-accent text-white flex items-center justify-center text-xs font-bold shrink-0">
              {(userProfile.name || "?").trim().charAt(0).toUpperCase()}
            </span>
            <span className="hidden md:block min-w-0 leading-tight">
              <span className="block text-xs font-bold text-primary truncate">{userProfile.name}</span>
              <span className="block text-[10px] text-text-muted truncate">
                {t("auth.roles." + userProfile.role.toLowerCase(), { defaultValue: userProfile.role })}
              </span>
            </span>
          </div>

          {/* Language Toggle */}
          <button
            onClick={() => {
              const langs: AppSettings["language"][] = ["en", "ur"];
              const nextIdx =
                (langs.indexOf(settings.language) + 1) % langs.length;
              setLanguage(langs[nextIdx]);
            }}
            className="p-2 rounded-sm sm:p-2.5 sm:rounded-xl bg-slate-100 dark:bg-slate-800 hover:border-accent/50 text-primary border border-slate-200 dark:border-slate-700 transition flex items-center space-x-1 shrink-0"
            title={t("common.changeLanguage")}
          >
            <Languages className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-accent shrink-0" />
            <span className="text-xs font-bold uppercase">
              {settings.language.toUpperCase()}
            </span>
          </button>

          {/* Biometrics Lock Toggle */}
          <button
            onClick={lockBiometrics}
            className="hidden sm:flex p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:border-accent/50 text-primary border border-slate-200 dark:border-slate-700 transition items-center justify-center shrink-0"
            title={
              isBiometricsUnlocked
                ? t("common.biometricsActive")
                : t("common.biometricsLocked")
            }
          >
            {isBiometricsUnlocked ? (
              <Unlock className="w-5 h-5 md:w-6 md:h-6 text-accent shrink-0" />
            ) : (
              <Lock className="w-5 h-5 md:w-6 md:h-6 text-text-muted shrink-0" />
            )}
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-sm sm:p-2.5 sm:rounded-xl bg-slate-100 dark:bg-slate-800 hover:border-accent/50 text-primary border border-slate-200 dark:border-slate-700 transition flex items-center justify-center shrink-0"
            title={
              settings.theme === "dark"
                ? t("common.lightMode")
                : t("common.darkMode")
            }
          >
            {settings.theme === "dark" ? (
              <Sun className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-amber-400 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-accent shrink-0" />
            )}
          </button>

          <span className="hidden sm:inline-block shrink-0">
            <HelpIcon title={helpTitle} content={helpContent} />
          </span>

          {/* Quick SOS Trigger Button */}
          <button
            onClick={triggerSos}
            className="flex items-center space-x-1 px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-bold text-white bg-emergency hover:bg-emergency-hover rounded-xl border border-emergency transition transform hover:scale-105 active:scale-95 shadow-md shrink-0"
          >
            <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white shrink-0" />
            <span>SOS</span>
          </button>
        </div>
      </div>
    </header>
  );
};
