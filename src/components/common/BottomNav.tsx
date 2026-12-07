import React, { useState } from "react";
import {
  LayoutDashboard,
  Navigation,
  MapPin,
  Users,
  User,
  Brain,
  AlertTriangle,
  Settings,
  MoreHorizontal,
  X,
  ChevronRight,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { useTranslation } from "react-i18next";

export const BottomNav: React.FC<{ onOpenAiDrawer: () => void }> = ({
  onOpenAiDrawer,
}) => {
  const { currentTab, setCurrentTab, alerts, activeIncident } = useApp();
  const { t } = useTranslation();
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  const unreadAlerts = alerts.filter((a) => !a.isResolved).length;
  const isEmergencyActive =
    activeIncident && activeIncident.status !== "RESOLVED";

  const primaryTabs = [
    {
      id: "dashboard",
      label: t("nav.home", { defaultValue: "Home" }),
      icon: LayoutDashboard,
      badge: unreadAlerts > 0 ? unreadAlerts : undefined,
    },
    {
      id: "emergency",
      label: t("nav.sos", { defaultValue: "SOS" }),
      icon: AlertTriangle,
      badge: isEmergencyActive ? "!" : undefined,
      isEmergency: true,
    },
    {
      id: "agents",
      label: t("nav.agents", { defaultValue: "AI Agents" }),
      icon: Brain,
    },
    {
      id: "tracking",
      label: t("nav.gps", { defaultValue: "Live GPS" }),
      icon: Navigation,
    },
    {
      id: "settings",
      label: t("nav.settings", { defaultValue: "Settings" }),
      icon: Settings,
    },
  ];

  const moreTabs = [
    {
      id: "contacts",
      label: t("common.guardians", { defaultValue: "Guardians" }),
      description: t("nav.moreGuardiansDesc", {
        defaultValue: "Manage trusted contacts and linked guardians",
      }),
      icon: Users,
      tile: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300",
    },
    {
      id: "profile",
      label: t("common.profile", { defaultValue: "Profile" }),
      description: t("nav.moreProfileDesc", {
        defaultValue: "Your account and pairing code",
      }),
      icon: User,
      tile: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
    },
    {
      id: "safezones",
      label: t("common.safeZones", { defaultValue: "Safe Zones" }),
      description: t("nav.moreSafeZonesDesc", {
        defaultValue: "Places and geofence alerts",
      }),
      icon: MapPin,
      tile: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    },
  ];

  const isMoreActive = moreTabs.some((tab) => tab.id === currentTab);

  return (
    <>
      {/* More Menu Popup */}
      {showMoreMenu && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center pb-24 px-4 bg-black/40 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowMoreMenu(false)}
        >
          <div
            role="dialog"
            aria-label={t("nav.more", { defaultValue: "More" })}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-2xl w-full max-w-sm space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t("nav.more", { defaultValue: "More" })}
              </span>
              <button
                onClick={() => setShowMoreMenu(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {moreTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setCurrentTab(tab.id);
                      setShowMoreMenu(false);
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-start transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                      isActive
                        ? "bg-teal-50 dark:bg-teal-950/40 border-teal-400 dark:border-teal-700"
                        : "bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tab.tile}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {tab.label}
                      </div>
                      {/* UX بہتری: اردو ٹیکسٹ کے لیے بہتر فونٹ، لائن ہائٹ اور مکس زبانوں کی سپورٹ */}
                      <div
                        className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed break-words line-clamp-2"
                        dir="auto"
                      >
                        {tab.description}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0 text-slate-400 rtl:rotate-180" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Floating Pill Bottom Navigation Bar */}
      <div
        data-bottom-nav
        className="fixed bottom-2 left-2 right-2 sm:bottom-4 sm:left-4 sm:right-4 max-w-[480px] mx-auto bg-white/90 dark:bg-slate-800/90 backdrop-blur-2xl rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] border border-white/20 px-0 py-1 sm:py-2 pb-[env(safe-area-inset-bottom)] grid grid-cols-6 items-center gap-0 sm:gap-1 z-50"
      >
        {primaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setCurrentTab(tab.id)}
              style={{ minWidth: 0 }}
              className={`w-full flex flex-col items-center justify-center transition-all duration-200 px-0 py-1 ${
                isActive
                  ? "bg-teal-500 text-white rounded-xl shadow-md"
                  : tab.isEmergency && isEmergencyActive
                    ? "bg-red-50 text-red-600 animate-pulse border border-red-200 rounded-xl"
                    : "text-gray-500 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400"
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5 md:w-6 md:h-6 shrink-0" />
                {tab.badge !== undefined && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 flex items-center justify-center text-[9px] font-bold text-white bg-red-500 rounded-full shadow-sm">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="bn-label text-[9px] min-[360px]:text-[10px] min-[400px]:text-[11px] whitespace-nowrap overflow-visible font-medium leading-[1.2] text-center tracking-tight w-full block">
                {tab.label}
              </span>
            </button>
          );
        })}

        {/* More Button */}
        <button
          onClick={() => setShowMoreMenu(!showMoreMenu)}
          style={{ minWidth: 0 }}
          className={`w-full flex flex-col items-center justify-center transition-all duration-200 px-1 py-1 ${
            isMoreActive
              ? "bg-teal-500 text-white rounded-xl shadow-md"
              : "text-gray-500 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400"
          }`}
        >
          <MoreHorizontal className="w-5 h-5 md:w-6 md:h-6 shrink-0" />
          <span className="bn-label text-[9px] min-[360px]:text-[10px] min-[400px]:text-[11px] whitespace-nowrap overflow-visible font-medium leading-[1.2] text-center tracking-normal w-full block">
            {t("nav.more", { defaultValue: "More" })}
          </span>
        </button>
      </div>
    </>
  );
};