import React, { useState, useEffect } from "react";
import {
  Moon,
  Sun,
  Globe,
  Sliders,
  ShieldCheck,
  Bell,
  Camera,
  Mic,
  MapPin,
  Lock,
  Trash2,
  CheckCircle2,
  Vibrate,
  Smartphone,
  LogOut,
  AlertTriangle,
  Bot,
  Users,
  Save,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { AppSettings, ConsentPreferences } from "../../types";
import { useTranslation } from "react-i18next";
import { isDeviceLockSupported } from "../../lib/deviceLock";

export const SettingsScreen: React.FC = () => {
  const { t } = useTranslation();
  const [deviceLockSupported, setDeviceLockSupported] = useState(false);
  useEffect(() => {
    let mounted = true;
    isDeviceLockSupported().then((supported) => {
      if (mounted) {
        setDeviceLockSupported(supported);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);
  const {
    settings, updateSettings, toggleTheme, setLanguage, clearAlerts, logout, setCurrentTab,
    userProfile, setConsentPreferences, setIsWelcomeTourOpen, isDeviceLockEnabled, setDeviceLockEnabled,
  } = useApp();

  const initialConsent: ConsentPreferences = {
    shareLocationWithGuardians: userProfile.consentPreferences?.shareLocationWithGuardians ?? true,
    shareContactsWithGuardians: userProfile.consentPreferences?.shareContactsWithGuardians ?? true,
    shareAiConversations: userProfile.consentPreferences?.shareAiConversations ?? true,
  };
  const [consentDraft, setConsentDraft] = useState<ConsentPreferences>(initialConsent);
  const [consentSavedAt, setConsentSavedAt] = useState<string | null>(null);
  const [locationDeclineAttempted, setLocationDeclineAttempted] = useState(false);

  const handleConsentToggle = (key: keyof ConsentPreferences, value: boolean) => {
    if (key === "shareLocationWithGuardians" && value === false) {
      setLocationDeclineAttempted(true);
      setConsentDraft((prev) => ({ ...prev, shareLocationWithGuardians: true }));
      return;
    }
    setLocationDeclineAttempted(false);
    setConsentDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveConsent = () => {
    setConsentPreferences(consentDraft);
    setConsentSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  };

  const consentChanged =
    consentDraft.shareLocationWithGuardians !== initialConsent.shareLocationWithGuardians ||
    consentDraft.shareContactsWithGuardians !== initialConsent.shareContactsWithGuardians ||
    consentDraft.shareAiConversations !== initialConsent.shareAiConversations;

  const handlePermissionToggle = (key: keyof AppSettings["permissions"]) => {
    updateSettings({
      permissions: {
        ...settings.permissions,
        [key]: !settings.permissions[key],
      },
    });
  };

  return (
    <div className="space-y-6 pb-32">
      
      {/* Theme & Language Configuration */}
      <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-sm text-primary break-words">
            {t("settings.appearance")}
          </h3>
          <p className="text-xs text-text-muted break-words">
            {t("settings.appearanceDescription")}
          </p>
        </div>

        <div className="divide-y divide-black/5 dark:divide-white/5">
          
          {/* Theme Toggle */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <div className="p-2 rounded-xl bg-surface border border-default text-accent shrink-0">
                {settings.theme === "dark" ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-accent" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-xs text-primary break-words">
                  {t("settings.interfaceTheme")}
                </div>
                <div className="text-[11px] text-text-muted capitalize break-words">{settings.theme === "dark" ? t("settings.dark") : t("settings.light")} {t("settings.mode")}</div>
              </div>
            </div>

            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={settings.theme === "dark"}
                onClick={toggleTheme}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.theme === "dark" ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.theme === "dark" ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Voice Trigger SOS */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <div className="p-2 rounded-xl bg-surface border border-default text-accent shrink-0">
                <Mic className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-xs text-primary break-words">{t("settings.voiceSos")}</div>
                <div className="text-[11px] text-text-muted break-words">{t("settings.voiceSosDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              {typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window) ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.voiceTriggerEnabled}
                  onClick={() => updateSettings({ voiceTriggerEnabled: !settings.voiceTriggerEnabled })}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    settings.voiceTriggerEnabled ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      settings.voiceTriggerEnabled ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              ) : (
                <span className="text-[10px] text-emergency font-semibold px-2 py-1 rounded bg-emergency/10 border border-emergency/20">{t("settings.notSupported")}</span>
              )}
            </div>
          </div>
          {typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window) && settings.voiceTriggerEnabled && (
            <div className="space-y-1.5 pt-1 pb-4">
              <input
                type="text"
                dir="auto"
                value={settings.voiceTriggerCodeword}
                onChange={(e) => updateSettings({ voiceTriggerCodeword: e.target.value })}
                placeholder={t("settings.codewordPlaceholder")}
                className="w-full p-2.5 text-xs text-start bg-surface border border-default rounded-xl focus:outline-none text-primary placeholder-text-muted break-words"
              />
              <p className="text-[10px] text-text-muted break-words">
                {t("settings.codewordDescription")}
              </p>
            </div>
          )}

          {/* Speed Jump Alert Toggle */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <div className="flex-1 min-w-0">
                <div className="font-bold text-xs text-primary break-words">{t("settings.speedJumpAlert")}</div>
                <div className="text-[11px] text-text-muted break-words">{t("settings.speedJumpAlertDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(settings.speedJumpAlertEnabled)}
                onClick={() => updateSettings({ speedJumpAlertEnabled: !settings.speedJumpAlertEnabled })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.speedJumpAlertEnabled ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.speedJumpAlertEnabled ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Language Toggle */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <div className="p-2 rounded-xl bg-surface border border-default text-accent shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-xs text-primary break-words">
                  {t('common.language')}
                </div>
                <div className="text-[11px] text-text-muted uppercase break-words">{settings.language}</div>
              </div>
            </div>

            <div className="shrink-0 ml-4">
              <select
                value={settings.language}
                onChange={(e) => setLanguage(e.target.value as AppSettings["language"])}
                className="px-3 py-2 text-xs font-bold bg-surface border border-default rounded-xl text-primary focus:outline-none"
              >
                <option value="en">{t("settings.languages.english")}</option>
                <option value="ur">{t("settings.languages.urdu")}</option>
              </select>
            </div>
          </div>

          {/* Device Lock (WebAuthn Biometric/PIN) */}
          <div className="flex flex-wrap items-center justify-between w-full gap-y-2 py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <div className="p-2 rounded-xl bg-surface border border-default text-accent shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-xs text-primary break-words">{t("settings.deviceLockTitle")}</div>
                <div className="text-[11px] text-text-muted break-words">{t("settings.deviceLockDescription")}</div>
              </div>
            </div>
            <div className={deviceLockSupported ? "shrink-0 ml-4" : "w-full basis-full"}>
              {deviceLockSupported ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDeviceLockEnabled}
                  onClick={async () => {
                    const res = await setDeviceLockEnabled(!isDeviceLockEnabled);
                    if (!res.success && res.message) {
                      alert(res.message);
                    }
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    isDeviceLockEnabled ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      isDeviceLockEnabled ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              ) : (
                <span className="text-[10px] text-emergency font-semibold px-2 py-1 rounded bg-emergency/10 border border-emergency/20 block w-full basis-full break-words !whitespace-normal text-start">
                  {t("settings.deviceLockUnsupported")}
                </span>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* SOS Trigger Sensitivity Settings */}
      <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-sm text-primary break-words">
            {t("settings.sosSensitivity")}
          </h3>
          <p className="text-xs text-text-muted break-words">
            {t("settings.sosSensitivityDescription")}
          </p>
        </div>

        <div className="divide-y divide-black/5 dark:divide-white/5 text-xs">
          {/* Hold duration */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words hyphens-none">{t("settings.holdDuration")}</div>
                <div className="text-[11px] text-text-muted break-words hyphens-none">{t("settings.holdDurationDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 self-start sm:self-center ms-0 sm:ms-4">
              <select
                value={settings.sosHoldDurationSec}
                onChange={(e) => updateSettings({ sosHoldDurationSec: parseInt(e.target.value) })}
                className="px-3 py-2 bg-surface border border-default rounded-xl font-bold text-primary"
              >
                <option value={3}>{t("settings.secondsRecommended")}</option>
                <option value={5}>{t("settings.seconds", { count: 5 })}</option>
              </select>
            </div>
          </div>

          {/* Shake gesture */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <Vibrate className="w-5 h-5 text-emergency shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">{t("settings.shakeSos")}</div>
                <div className="text-[11px] text-text-muted break-words">{t("settings.shakeSosDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={settings.shakeToSos}
                onClick={() => updateSettings({ shakeToSos: !settings.shakeToSos })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.shakeToSos ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.shakeToSos ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Volume button shortcut */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <Smartphone className="w-5 h-5 text-accent shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">{t("settings.volumeShortcut")}</div>
                <div className="text-[11px] text-text-muted break-words">{t("settings.volumeShortcutDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={false}
                disabled
                className="relative inline-flex h-6 w-11 shrink-0 cursor-not-allowed rounded-full border-2 border-transparent opacity-50 bg-gray-300 dark:bg-gray-600"
              >
                <span className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out translate-x-0.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* App Feature Switches */}
      <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-sm text-primary break-words">
            {t("settings.featureSwitches")}
          </h3>
          <p className="text-xs text-text-muted break-words">
            {t("settings.featureSwitchesDescription")}
          </p>
        </div>

        <div className="divide-y divide-black/5 dark:divide-white/5 text-xs">
          
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <MapPin className="w-5 h-5 text-accent shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">{t("settings.location")}</div>
                <div className="text-[10px] text-text-muted break-words">{t("settings.locationDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={settings.permissions.location}
                onClick={() => handlePermissionToggle("location")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.permissions.location ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.permissions.location ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <Camera className="w-5 h-5 text-accent shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">{t("settings.camera")}</div>
                <div className="text-[10px] text-text-muted break-words">{t("settings.cameraDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={settings.permissions.camera}
                onClick={() => handlePermissionToggle("camera")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.permissions.camera ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.permissions.camera ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <Mic className="w-5 h-5 text-warning shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">{t("settings.microphone")}</div>
                <div className="text-[10px] text-text-muted break-words">{t("settings.microphoneDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={settings.permissions.microphone}
                onClick={() => handlePermissionToggle("microphone")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.permissions.microphone ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.permissions.microphone ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <Bell className="w-5 h-5 text-accent shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">{t("settings.notifications")}</div>
                <div className="text-[10px] text-text-muted break-words">{t("settings.notificationsDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={settings.permissions.notifications}
                onClick={() => handlePermissionToggle("notifications")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.permissions.notifications ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    settings.permissions.notifications ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Granular Consent Controls */}
      <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-sm text-primary flex items-center gap-2 break-words">
            <ShieldCheck className="w-4 h-4 text-accent" />
            {t("settings.consent")}
          </h3>
          <p className="text-xs text-text-muted break-words">
            {t("settings.consentDescription")}
          </p>
        </div>

        {locationDeclineAttempted && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-300" />
            <div className="break-words">
              <strong>{t("settings.locationConsentRequired")}</strong> {t("settings.locationConsentDescription")}
            </div>
          </div>
        )}

        <div className="divide-y divide-black/5 dark:divide-white/5 text-xs">
          {/* Location — required */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0 bg-accent/5 p-3 rounded-2xl">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <MapPin className="w-5 h-5 text-accent shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">
                  {t("settings.locationConsentLabel")}
                </div>
                <div className="text-[10px] text-text-muted break-words">
                  {t("settings.locationConsentDescriptionFull")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 ml-4" dir="ltr">
              <span className="text-[10px] font-bold text-accent whitespace-nowrap">
                {t("settings.alwaysOn")}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={true}
                disabled
                aria-label={t("settings.locationAria")}
                className="relative inline-flex h-6 w-11 shrink-0 cursor-not-allowed rounded-full border-2 border-transparent opacity-90 bg-teal-500"
                dir="ltr"
              >
                <span className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out translate-x-5" />
              </button>
            </div>
          </div>

          {/* Contacts — optional */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <Users className="w-5 h-5 text-accent shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">
                  {t("settings.contactsConsentLabel")}
                </div>
                <div className="text-[10px] text-text-muted break-words">
                  {t("settings.contactsConsentDescription")}
                </div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={consentDraft.shareContactsWithGuardians}
                onClick={() => handleConsentToggle("shareContactsWithGuardians", !consentDraft.shareContactsWithGuardians)}
                aria-label={t("settings.contactsAria")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  consentDraft.shareContactsWithGuardians ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    consentDraft.shareContactsWithGuardians ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* AI chat — optional */}
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <Bot className="w-5 h-5 text-warning shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">
                  {t("settings.aiConsentLabel")}
                </div>
                <div className="text-[10px] text-text-muted break-words">
                  {t("settings.aiConsentDescription")}
                </div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <button
                type="button"
                role="switch"
                aria-checked={consentDraft.shareAiConversations}
                onClick={() => handleConsentToggle("shareAiConversations", !consentDraft.shareAiConversations)}
                aria-label={t("settings.aiAria")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  consentDraft.shareAiConversations ? "bg-teal-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    consentDraft.shareAiConversations ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="text-[10px] text-text-muted break-words">
            {consentSavedAt
              ? t("settings.saved")
              : consentChanged
                ? t("settings.unsaved")
                : t("settings.saved")}
          </div>
          <button
            type="button"
            onClick={handleSaveConsent}
            disabled={!consentChanged}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl transition ${
              consentChanged
                ? "bg-accent hover:bg-accent-hover text-on-accent"
                : "bg-surface-hover text-text-muted cursor-not-allowed"
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            {t("settings.saveConsent")}
          </button>
        </div>
      </div>

      {/* Privacy & History Controls */}
      <div className="bg-surface border border-default rounded-2xl p-4 sm:rounded-3xl sm:p-6 overflow-hidden shadow-sm space-y-4">
        <div>
          <h3 className="font-bold text-sm text-primary break-words">
            {t("settings.privacyGuarantee")}
          </h3>
          <p className="text-xs text-text-muted break-words">
            {t("settings.privacyDescription")}
          </p>
        </div>

        <div className="divide-y divide-black/5 dark:divide-white/5 text-xs">
          <div className="flex items-center justify-between w-full py-4 border-b border-black/5 dark:border-white/5 last:border-0">
            <div className="flex items-center space-x-3 flex-1 min-w-0">
              <Lock className="w-5 h-5 text-accent shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-primary break-words">{t("settings.encryption")}</div>
                <div className="text-[11px] text-text-muted break-words">{t("settings.encryptionDescription")}</div>
              </div>
            </div>
            <div className="shrink-0 ml-4">
              <span className="text-accent font-bold">{t("settings.active")}</span>
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <button
            onClick={() => setCurrentTab("privacy")}
            className="w-full py-3 px-4 rounded-2xl bg-surface-hover border border-default text-accent font-bold text-xs hover:bg-border transition flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t("settings.viewPrivacy")}</span>
          </button>

          <button
            onClick={() => setIsWelcomeTourOpen(true)}
            className="w-full py-3 px-4 rounded-2xl bg-surface-hover border border-default text-accent font-bold text-xs hover:bg-border transition flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t("settings.replayTour")}</span>
          </button>

          <button
            onClick={clearAlerts}
            className="w-full py-3 px-4 rounded-2xl bg-emergency/10 border border-emergency/20 text-emergency font-bold text-xs hover:bg-emergency/20 transition flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t("settings.clearAlerts")}</span>
          </button>

          <button
            onClick={logout}
            className="w-full py-3 px-4 rounded-2xl bg-primary dark:bg-slate-800 border border-default dark:border-slate-700 text-white dark:text-slate-100 font-bold text-xs hover:bg-primary/90 dark:hover:bg-slate-700 transition flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>{t("settings.logout")}</span>
          </button>
        </div>
      </div>

    </div>
  );
};
