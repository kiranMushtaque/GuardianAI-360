import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useApp } from "../../context/AppState";
import { buildMapsLink, buildSmsLink, isIOSDevice } from "../../utils/sms";
import { Copy, MessageSquare } from "lucide-react";

export const SmsFallbackPanel: React.FC = () => {
  const { t } = useTranslation();
  const { isOffline, activeIncident, contacts, telemetry, userProfile, effectiveUserName } = useApp();
  const [copyError, setCopyError] = useState(false);

  if (!activeIncident) return null;

  const isQueued = isOffline || activeIncident.status === "QUEUED";
  const lat = telemetry.currentLat || activeIncident.lat;
  const lng = telemetry.currentLng || activeIncident.lng;

  const message = t("sos.smsFallback.messageBody", {
    name: effectiveUserName || userProfile.name || "User",
    mapsLink: buildMapsLink(lat, lng),
    lat: lat.toFixed(5),
    lng: lng.toFixed(5),
    battery: telemetry.batteryLevel,
    interpolation: { escapeValue: false },
  });

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopyError(false);
    } catch (err) {
      setCopyError(true);
    }
  };

  return (
    <div className={`mt-4 p-4 w-full rounded-xl border ${isQueued ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700" : "bg-surface-hover border-default"}`}>
      <h3 className={`font-bold text-sm ${isQueued ? "text-amber-800 dark:text-amber-200" : "text-primary"}`}>
        {t("sos.smsFallback.title")}
      </h3>
      <p className="text-xs text-muted mt-1 mb-3">
        {t("sos.smsFallback.helperText")}
      </p>

      <div className="flex flex-wrap gap-2">
        {contacts.slice(0, 3).map((contact) => (
          <a
            key={contact.id}
            href={buildSmsLink(contact.phone, message, isIOSDevice())}
            className="flex items-center gap-2 px-3 py-2 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 rounded-lg text-xs font-bold"
          >
            <MessageSquare className="w-4 h-4" />
            {t("sos.smsFallback.smsTo", { name: contact.name })}
          </a>
        ))}
        <a
          href={buildSmsLink(undefined, message, isIOSDevice())}
          className="flex items-center gap-2 px-3 py-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-bold"
        >
          <MessageSquare className="w-4 h-4" />
          {t("sos.smsFallback.smsSomeoneElse")}
        </a>
      </div>

      <button
        onClick={copyToClipboard}
        className="mt-3 flex items-center gap-2 text-xs font-bold text-accent hover:text-accent-hover"
      >
        <Copy className="w-4 h-4" />
        {t("sos.smsFallback.copyMessage")}
      </button>

      {copyError && (
        <textarea
          readOnly
          value={message}
          className="mt-2 w-full p-2 text-xs bg-surface border border-default rounded-lg"
          rows={3}
        />
      )}
    </div>
  );
};
