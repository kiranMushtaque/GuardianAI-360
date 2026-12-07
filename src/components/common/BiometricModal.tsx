import React, { useState } from "react";
import { AlertTriangle, Scan, Fingerprint, ShieldCheck } from "lucide-react";
import { useApp } from "../../context/AppState";
import { useTranslation } from "react-i18next";
import { unlockDevice } from "../../lib/deviceLock";

export const BiometricModal: React.FC = () => {
  const { t } = useTranslation();
  const { isBiometricsUnlocked, unlockBiometrics, userProfile, isDeviceLockEnabled, triggerSos, setCurrentTab, resetDeviceLockAndLogout } = useApp();
  const [scanning, setScanning] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  if (!isDeviceLockEnabled || isBiometricsUnlocked) return null;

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
    <div className="w-full max-w-sm max-h-[calc(100dvh-10rem)] overflow-y-auto overscroll-contain bg-surface border border-default rounded-3xl p-4 shadow-2xl text-center my-2 mx-auto">
        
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

        {/* Scan Visualization */}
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
              className="w-full mt-2 py-3 px-4 font-bold text-primary bg-surface-hover rounded-xl border border-default transition"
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
