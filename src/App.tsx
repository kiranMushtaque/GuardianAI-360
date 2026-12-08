import React, { useState, useEffect } from "react";
import i18n from "./i18n";
import { useTranslation } from "react-i18next";
import { AppProvider, useApp } from "./context/AppState";
import { Header } from "./components/common/Header";
import { BottomNav } from "./components/common/BottomNav";
import { SOSModal } from "./components/common/SOSModal";
import { PrivacyModal } from "./components/common/PrivacyModal";
import { WelcomeTourModal } from "./components/common/WelcomeTourModal";
import { AuthScreen } from "./components/auth/AuthScreen";
import { DashboardScreen } from "./components/dashboard/DashboardScreen";
import { RealtimeTrackingScreen } from "./components/tracking/RealtimeTrackingScreen";
import { SafeZonesScreen } from "./components/safezones/SafeZonesScreen";
import { EmergencyContactsScreen } from "./components/contacts/EmergencyContactsScreen";
import { ProfileScreen } from "./components/profile/ProfileScreen";
import { PrivacyPolicyScreen } from "./components/legal/PrivacyPolicyScreen";
import { EmergencyModeScreen } from "./components/emergency/EmergencyModeScreen";
import { CheckInConfirmationDialog } from "./components/emergency/CheckInConfirmationDialog";
import { SpeedJumpDialog } from "./components/emergency/SpeedJumpDialog";
import { AIAgentsScreen } from "./components/ai/AIAgentsScreen";
import { SettingsScreen } from "./components/settings/SettingsScreen";
import { AIGuardianDrawer } from "./components/ai/AIGuardianDrawer";
import { MapPin, PhoneCall, X, ShieldAlert, Scan, Fingerprint, ShieldCheck, AlertTriangle } from "lucide-react";
import { unlockDevice } from "./lib/deviceLock";
import {
  getIncidentDisplayAddress,
  hasValidCoordinates,
  isLocationPlaceholder,
} from "./utils/sosAlertState";

const DeviceLockGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const { isDeviceLockEnabled, isBiometricsUnlocked, unlockBiometrics, userProfile, triggerSos, setCurrentTab, resetDeviceLockAndLogout } = useApp();
  const [scanning, setScanning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  if (!isDeviceLockEnabled || isBiometricsUnlocked) {
    return <>{children}</>;
  }

  const handleScan = async () => {
    setScanning(true);
    setErrorMessage(null);
    try {
      const res = await unlockDevice(userProfile.id);
      if (res.status === "ok") {
        await unlockBiometrics();
      } else {
        setFailedAttempts((prev) => prev + 1);
        if (res.status === "cancelled") {
          setErrorMessage(t("biometric.cancelled"));
        } else if (res.status === "unsupported") {
          setErrorMessage(t("biometric.unsupported"));
        } else {
          setErrorMessage(t("biometric.failed"));
        }
      }
    } catch (err: any) {
      setFailedAttempts((prev) => prev + 1);
      setErrorMessage(t("biometric.failed"));
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="bg-surface border border-default rounded-3xl p-4 sm:p-8 shadow-sm text-center my-2 max-h-[calc(100dvh-10rem)] overflow-y-auto overscroll-contain max-w-lg mx-auto">
      <div className="mx-auto flex items-center justify-center w-16 h-16 rounded-full bg-surface-hover text-accent mb-4 border border-default">
        <ShieldCheck className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-bold text-primary">
        {t("biometric.locked")}
      </h3>
      <p className="text-xs text-muted mt-1 leading-relaxed">
        {t("biometric.description")}
      </p>
      {errorMessage && (
        <div className="my-3 p-2.5 rounded-xl bg-emergency/10 border border-emergency/20 text-emergency text-xs font-semibold">
          {errorMessage}
        </div>
      )}
      <div className="my-6 flex flex-col items-center justify-center h-28 rounded-2xl bg-surface-hover border border-default relative overflow-hidden">
        {scanning ? (
          <div className="flex flex-col items-center justify-center text-accent animate-pulse">
            <Scan className="w-10 h-10 animate-spin" />
            <span className="text-xs font-semibold mt-2">{t("biometric.scanning")}</span>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-muted">
            <Fingerprint className="w-10 h-10 text-accent" />
            <span className="text-xs font-medium mt-1">{t("biometric.touchOrFace")}</span>
          </div>
        )}
      </div>

      {showResetConfirm ? (
        <div className="space-y-4 my-4 p-4 rounded-2xl bg-surface-hover border border-default text-left">
          <h4 className="font-bold text-xs text-primary">{t("biometric.resetConfirmTitle")}</h4>
          <p className="text-[11px] text-muted">{t("biometric.resetConfirmMessage")}</p>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowResetConfirm(false)}
              className="flex-1 py-2 px-3 text-xs font-bold bg-surface border border-default rounded-xl text-primary hover:bg-surface-hover transition"
            >
              {t("common.cancel")}
            </button>
            <button
              type="button"
              onClick={resetDeviceLockAndLogout}
              className="flex-1 py-2 px-3 text-xs font-bold bg-emergency text-on-accent rounded-xl shadow hover:bg-emergency-hover transition"
            >
              {t("biometric.confirmReset")}
            </button>
          </div>
        </div>
      ) : (
        <>
          {failedAttempts > 0 && (
            <div className="my-3 p-3 rounded-xl bg-surface-hover border border-default text-left space-y-2">
              <p className="text-[11px] text-muted">{t("biometric.passkeyRemovedHint")}</p>
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="w-full py-2 px-3 text-xs font-bold bg-emergency/10 border border-emergency/20 text-emergency rounded-xl hover:bg-emergency/20 transition"
              >
                {t("biometric.resetLock")}
              </button>
            </div>
          )}
          <button
            onClick={triggerSos}
            className="w-full py-3 px-4 font-bold text-on-accent bg-emergency hover:bg-emergency-hover rounded-xl shadow-lg transition flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-5 h-5" />
            <span>{t("biometric.emergencySos")}</span>
          </button>
          <button
            onClick={() => setCurrentTab("dashboard")}
            className="w-full mt-2 py-3 px-4 font-bold text-primary bg-surface-hover hover:bg-surface-hover rounded-xl border border-default transition"
          >
            {t("biometric.backToDashboard")}
          </button>
          <button
            onClick={handleScan}
            disabled={scanning}
            className="w-full mt-2 py-3 px-4 font-bold text-on-accent bg-accent hover:bg-accent-hover active:bg-accent-hover rounded-xl shadow-lg transition flex items-center justify-center gap-2"
          >
            <Fingerprint className="w-5 h-5" />
            <span>{t("biometric.authenticate")}</span>
          </button>
        </>
      )}
    </div>
  );
};

const MainAppContent: React.FC = () => {
  const { t } = useTranslation();
  const { isAuthenticated, currentTab, watchedIncidentAlert, dismissWatchedIncidentAlert, setCurrentTab } = useApp();
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);

  useEffect(() => {
    const handleLanguageChange = (lng: string) => {
      document.documentElement.dir = lng === 'ur' ? 'rtl' : 'ltr';
      if (lng === 'ur') {
        document.documentElement.classList.add('font-urdu');
      } else {
        document.documentElement.classList.remove('font-urdu');
      }
    };

    handleLanguageChange(i18n.language);

    i18n.on('languageChanged', handleLanguageChange);
    return () => {
      i18n.off('languageChanged', handleLanguageChange);
    };
  }, []);

  const helpContent = {
    dashboard: { title: "Dashboard", content: "This is your main control center. View your family's status, check GPS location telemetry, and access critical safety tools." },
    emergency: { title: "SOS Panic", content: "Activate the emergency SOS button to broadcast your location to all trusted guardians. Use the check-in timer for timed safety monitoring." },
    agents: { title: "AI Agents", content: "Our multi-agent AI continuously assesses your surroundings, battery levels, and location to provide real-time safety risk assessments." },
    tracking: { title: "Live GPS", content: "Monitor real-time location telemetry for yourself and linked family members with precision map controls." },
    safezones: { title: "Safe Zones", content: "Configure custom geofenced perimeters. Get instant alerts when family members enter or exit these designated safe zones." },
    contacts: { title: "Guardians", content: "Manage your trusted emergency contacts. These guardians are notified immediately if an SOS event is triggered." },
    profile: { title: "Profile", content: "Manage your account, view your unique pairing code for linking family members, and update your safety role." },
    settings: { title: "Settings", content: "Customize app preferences, manage permissions, and configure advanced safety monitoring settings." },
    privacy: { title: "Privacy Policy", content: "Review our commitment to your privacy and data security. Data is sent over HTTPS and stored in Google Firebase." }
  };

  const currentHelp = helpContent[currentTab as keyof typeof helpContent] || helpContent.dashboard;

  return (
    <>
      <PrivacyModal />
      <WelcomeTourModal />
      {!isAuthenticated ? (
        <AuthScreen />
      ) : (
        <div className="app-page relative overflow-x-hidden antialiased selection:bg-accent selection:text-on-accent dark:bg-dark-bg dark:text-dark-text transition-colors duration-300">
          {/* Top Header Navigation */}
          <Header onOpenAiDrawer={() => setIsAiDrawerOpen(true)} helpTitle={currentHelp.title} helpContent={currentHelp.content} />
          
          {/* Main Content Area */}
          <main className="mobile-main-content max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 relative z-10 animate-[fadeIn_0.3s_ease-out]">
            {currentTab === "dashboard" && <DashboardScreen onOpenAiDrawer={() => setIsAiDrawerOpen(true)} />}
            {currentTab === "emergency" && <EmergencyModeScreen />}
            {currentTab === "agents" && <AIAgentsScreen />}
            {currentTab === "tracking" && <RealtimeTrackingScreen />}
            {currentTab === "safezones" && <SafeZonesScreen />}
            {currentTab === "contacts" && <DeviceLockGate><EmergencyContactsScreen /></DeviceLockGate>}
            {currentTab === "privacy" && <PrivacyPolicyScreen />}
            {currentTab === "profile" && <DeviceLockGate><ProfileScreen /></DeviceLockGate>}
            {currentTab === "settings" && <DeviceLockGate><SettingsScreen /></DeviceLockGate>}
          </main>

          {/* Go-Router Shell Branching Bottom Navigation */}
          <BottomNav onOpenAiDrawer={() => setIsAiDrawerOpen(true)} />

          {/* Global Modals & Overlay Drawers */}
          <SOSModal />
          <AIGuardianDrawer isOpen={isAiDrawerOpen} onClose={() => setIsAiDrawerOpen(false)} />
          {/* Check-In expired — full-screen confirmation dialog before any
              SOS dispatch. User must confirm "I'm OK" or any tap counts as
              activity and cancels the alert. */}
          <CheckInConfirmationDialog />
          <SpeedJumpDialog />

          {/* ── GUARDIAN SOS ALERT MODAL ── Real-time cross-account emergency banner */}
          {watchedIncidentAlert && watchedIncidentAlert.status === "DISPATCHED" && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-primary/40 dark:bg-slate-950/80 backdrop-blur-sm animate-fade-in">
              <div className="relative w-full max-w-md bg-surface border-2 border-emergency rounded-3xl shadow-2xl overflow-hidden">
                {/* Pulsing top bar */}
                <div className="h-1.5 w-full bg-emergency animate-pulse" />

                <div className="p-6">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-2xl bg-emergency/10 border border-emergency/20">
                        <ShieldAlert className="w-7 h-7 text-emergency" />
                      </div>
                      <div>
                        <p className="text-[11px] font-bold text-emergency uppercase tracking-widest">{t("guardianAlert.emergencyAlert")}</p>
                        <h2 className="text-xl font-black text-primary leading-tight">{t("guardianAlert.sosTriggered")}</h2>
                      </div>
                    </div>
                    <button
                      onClick={dismissWatchedIncidentAlert}
                      className="p-2 rounded-xl bg-surface-hover hover:bg-surface-hover text-muted transition"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Who triggered */}
                  <div className="mb-4 p-4 rounded-2xl bg-surface-hover border border-default">
                    <p className="text-2xl font-black text-primary mb-1">{watchedIncidentAlert.userName}</p>
                    <p className="text-xs text-muted">{t("guardianAlert.triggeredDesc")}</p>
                    {watchedIncidentAlert.userPhone && (
                      <p className="text-xs text-primary mt-1">📞 {watchedIncidentAlert.userPhone}</p>
                    )}
                  </div>

                  {/* Location */}
                  <div className="mb-5 flex items-start gap-2 p-3 rounded-xl bg-surface-hover border border-default">
                    <MapPin className="w-4 h-4 text-emergency mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-primary">
                        {getIncidentDisplayAddress(
                          watchedIncidentAlert.currentAddress,
                          watchedIncidentAlert.lat,
                          watchedIncidentAlert.lng,
                          t("dashboard.locationAcquiring", { defaultValue: "Location acquiring..." })
                        )}
                      </p>
                      {hasValidCoordinates(watchedIncidentAlert.lat, watchedIncidentAlert.lng) &&
                        !isLocationPlaceholder(watchedIncidentAlert.currentAddress) && (
                          <p className="text-[10px] text-muted mt-0.5">
                            {watchedIncidentAlert.lat.toFixed(5)}°N, {watchedIncidentAlert.lng.toFixed(5)}°E
                          </p>
                        )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => {
                        dismissWatchedIncidentAlert();
                        setCurrentTab("tracking");
                      }}
                      className="flex items-center justify-center gap-2 px-4 py-3 bg-emergency hover:bg-emergency-hover text-white text-sm font-bold rounded-xl shadow-lg transition"
                    >
                      <MapPin className="w-4 h-4" />
                      {t("guardianAlert.trackLive")}
                    </button>
                    {watchedIncidentAlert.userPhone && (
                      <a
                        href={`tel:${watchedIncidentAlert.userPhone}`}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-accent hover:bg-accent-hover text-white text-sm font-bold rounded-xl shadow-lg transition"
                      >
                        <PhoneCall className="w-4 h-4" />
                        {t("guardianAlert.callNow")}
                      </a>
                    )}
                    {!watchedIncidentAlert.userPhone && (
                      <button
                        onClick={dismissWatchedIncidentAlert}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-surface-hover hover:bg-surface-hover text-primary text-sm font-bold rounded-xl transition"
                      >
                        <X className="w-4 h-4" />
                        {t("guardianAlert.dismiss")}
                      </button>
                    )}
                  </div>

                  <p className="mt-3 text-center text-[10px] text-muted">
                    Incident #{watchedIncidentAlert.incidentId} · {watchedIncidentAlert.timestamp}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
