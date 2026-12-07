import React, { useState, useEffect } from "react";
import {
  MapPin,
  Plus,
  Trash2,
  Edit2,
  Radio,
  CheckCircle2,
  AlertTriangle,
  X,
  Compass,
  ChevronDown,
  Layers,
  Sliders,
  Navigation,
  Home,
  GraduationCap,
  Building2,
  Stethoscope,
  Bookmark,
  Database,
  RefreshCw,
  Bell,
  BellOff,
  ShieldCheck,
  Zap,
  Info,
  Clock,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { SafeZone } from "../../types";
import { formatUserName, formatZoneAddress } from "../../utils/geo";

import { Tooltip } from "../common/Tooltip";
import { EmptyState } from "../common/EmptyState";
import { useTranslation } from "react-i18next";

export const SafeZonesScreen: React.FC = () => {
  const { t } = useTranslation();
  const {
    userProfile,
    safeZones,
    addSafeZone,
    updateSafeZone,
    deleteSafeZone,
    toggleSafeZoneActive,
    telemetry,
    alerts,
    addAlert,
    syncSafeZonesWithFirestore,
    lastFirestoreSyncTime,
    geofenceStatuses,
    updateProfile,
  } = useApp();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<SafeZone | null>(null);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState<SafeZone["category"]>("Home");
  const [address, setAddress] = useState("");
  const [radiusMeters, setRadiusMeters] = useState(250);
  const [isActive, setIsActive] = useState(true);
  const [notifyOnEntry, setNotifyOnEntry] = useState(true);
  const [notifyOnExit, setNotifyOnExit] = useState(true);

  // Firestore sync state
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Live Geofence movement simulation state
  // userMapPos in map grid percentage (x: 0-100, y: 0-100)
  const [userMapPos, setUserMapPos] = useState({ x: 50, y: 50 });
  const [previousZoneStates, setPreviousZoneStates] = useState<Record<string, boolean>>({});
  const [geofenceLogs, setGeofenceLogs] = useState<Array<{ id: string; event: "ENTRY" | "EXIT"; zoneName: string; time: string; details: string }>>([]);

  // Initial Firestore sync on mount
  useEffect(() => {
    syncSafeZonesWithFirestore();
  }, []);

  const openAddModal = () => {
    setEditingZone(null);
    setName("");
    setCategory("Home");
    const liveAddress = telemetry.currentAddress?.trim() || "";
    setAddress(liveAddress && liveAddress !== "Waiting for GPS signal" && liveAddress !== "Location not yet available" ? liveAddress : "");
    setRadiusMeters(250);
    setIsActive(true);
    setNotifyOnEntry(true);
    setNotifyOnExit(true);
    setIsModalOpen(true);
  };

  const openEditModal = (z: SafeZone) => {
    setEditingZone(z);
    setName(z.name);
    setCategory(z.category);
    setAddress(z.address);
    setRadiusMeters(z.radiusMeters);
    setIsActive(z.isActive);
    setNotifyOnEntry(z.notifyOnEntry);
    setNotifyOnExit(z.notifyOnExit);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !address) return;

    const currentLat = telemetry.currentLat !== undefined && telemetry.currentLat !== 0 ? telemetry.currentLat : 24.8138;
    const currentLng = telemetry.currentLng !== undefined && telemetry.currentLng !== 0 ? telemetry.currentLng : 67.0664;

    if (editingZone) {
      updateSafeZone(editingZone.id, {
        name,
        category,
        address,
        radiusMeters,
        isActive,
        notifyOnEntry,
        notifyOnExit,
      });
    } else {
      addSafeZone({
        name,
        category,
        address,
        lat: currentLat,
        lng: currentLng,
        radiusMeters,
        isActive,
        notifyOnEntry,
        notifyOnExit,
      });
    }

    setIsModalOpen(false);
    // Auto sync to Firestore
    syncSafeZonesWithFirestore();
  };

  const handleManualFirestoreSync = async () => {
    setIsSyncing(true);
    setSyncNotice(null);
    const res = await syncSafeZonesWithFirestore();
    setIsSyncing(false);
    if (res.success) {
      setSyncNotice(t("safeZones.syncSuccess", { count: res.syncedCount, collection: res.firestoreCollection }));
      setTimeout(() => setSyncNotice(null), 4000);
    }
  };

  // Helper to map category to icon & badge style
  const getCategoryMeta = (cat: SafeZone["category"]) => {
    switch (cat) {
      case "Home":
        return {
          icon: <Home className="w-5 h-5 text-emerald-500" />,
          bg: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
          color: "var(--color-accent)",
        };
      case "School":
        return {
          icon: <GraduationCap className="w-5 h-5 text-indigo-500" />,
          bg: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
          color: "var(--color-accent)",
        };
      case "Office":
      case "Workplace":
        return {
          icon: <Building2 className="w-5 h-5 text-blue-500" />,
          bg: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
          color: "var(--color-accent)",
        };
      case "Hospital":
        return {
          icon: <Stethoscope className="w-5 h-5 text-rose-500" />,
          bg: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
          color: "var(--color-emergency)",
        };
      case "Custom":
      default:
        return {
          icon: <Bookmark className="w-5 h-5 text-amber-500" />,
          bg: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
          color: "var(--color-warning)",
        };
    }
  };

  // Geofence Position Calculator & Entry/Exit Event Trigger
  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);

    setUserMapPos({ x, y });
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    // Map grid positions for active zones (centered at 50, 50)
    safeZones.forEach((zone) => {
      if (!zone.isActive) return;

      const zonePosX = 50;
      const zonePosY = 50;
      // Proportional radius percentage matching the rendered zone circle (15% to 35% of container)
      const zoneRadiusPct = Math.min(35, Math.max(15, (zone.radiusMeters / 2000) * 35));

      const distancePct = Math.sqrt((x - zonePosX) ** 2 + (y - zonePosY) ** 2);
      const isInside = distancePct <= zoneRadiusPct;
      const wasInside = previousZoneStates[zone.id] || false;

      // Detect Entry Event
      if (isInside && !wasInside) {
        if (zone.notifyOnEntry) {
          addAlert({
            title: t("safeZones.entryAlertTitle", { name: zone.name }),
            description: t("safeZones.entryAlertDescription", { name: zone.name, category: t(`safeZones.categories.${zone.category}`, { defaultValue: zone.category }), radius: zone.radiusMeters }),
            severity: "INFO",
            locationName: zone.name,
            isResolved: true,
            type: "GEOFENCE_EXIT", // using geofence category
          });
        }
        setGeofenceLogs((prev) => [
          {
            id: "log_" + Date.now().toString(36),
            event: "ENTRY",
            zoneName: zone.name,
            time: nowTime,
            details: t("safeZones.entryLog", { name: zone.name }),
          },
          ...prev,
        ]);
      }

      // Detect Exit Event
      if (!isInside && wasInside) {
        if (zone.notifyOnExit) {
          addAlert({
            title: t("safeZones.exitAlertTitle", { name: zone.name }),
            description: t("safeZones.exitAlertDescription", { name: zone.name, category: t(`safeZones.categories.${zone.category}`, { defaultValue: zone.category }) }),
            severity: "WARNING",
            locationName: t("safeZones.outsideLocationName", { name: zone.name }),
            isResolved: false,
            type: "GEOFENCE_EXIT",
          });
        }
        setGeofenceLogs((prev) => [
          {
            id: "log_" + Date.now().toString(36),
            event: "EXIT",
            zoneName: zone.name,
            time: nowTime,
            details: t("safeZones.exitLog", { name: zone.name, radius: zone.radiusMeters }),
          },
          ...prev,
        ]);
      }

      // Update stored zone state
      setPreviousZoneStates((prev) => ({ ...prev, [zone.id]: isInside }));
    });
  };

  return (
    <div className="space-y-6 pb-32">
      
      {/* Milestone 5 Header Banner */}
      <div className="mobile-safe-width bg-surface border border-slate-200 p-6 rounded-3xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center space-x-2">
            <div className="p-2.5 rounded-2xl bg-slate-100 text-accent">
              <MapPin className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold text-primary mt-1">
                {t("safeZones.title")}
              </h1>
            </div>
          </div>
          <p className="text-xs text-text-muted mt-2 max-w-xl">
            {t("safeZones.description")}
          </p>
        </div>

        <div className="mobile-stack-actions flex flex-wrap items-center gap-2">
          <button
            onClick={handleManualFirestoreSync}
            disabled={isSyncing}
            className="flex items-center justify-center space-x-2 px-4 py-3 text-xs font-bold text-accent bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-2xl transition"
          >
            <Database className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
            <span>{isSyncing ? t("safeZones.syncing") : t("safeZones.syncFirestore")}</span>
          </button>

          <button
            onClick={openAddModal}
            className="flex items-center justify-center space-x-2 px-5 py-3 text-xs font-extrabold text-white bg-accent hover:bg-accent-hover rounded-2xl shadow-lg transition transform hover:scale-105"
          >
            <Plus className="w-4 h-4" />
            <span>{t("safeZones.new")}</span>
          </button>
        </div>
      </div>

      {/* Sync Status Banner Notice */}
      {syncNotice && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>{syncNotice}</span>
        </div>
      )}

      {/* Firestore Database Sync Status Card */}
      <div className="mobile-safe-width bg-surface border border-default rounded-3xl p-5 text-primary shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="min-w-0 flex items-center space-x-3">
          <div className="p-3 rounded-2xl bg-accent/10 text-accent border border-accent/30">
            <Database className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="mobile-wrap-row flex items-center gap-2">
              <span className="font-extrabold text-sm text-primary">{t("safeZones.firestoreCollection")}</span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200 border border-emerald-500/40">
                {t("safeZones.onlinePersisted")}
              </span>
            </div>
            <div className="mobile-ellipsis text-xs text-muted mt-0.5">
              {t("safeZones.zonesActive", { count: safeZones.length })}
            </div>
          </div>
        </div>

        <div className="mobile-safe-width text-xs text-start sm:text-end">
          <div>{t("safeZones.lastSynced")}: <strong className="text-accent font-mono tabular-nums"><span dir="ltr">{lastFirestoreSyncTime || t("safeZones.justNow")}</span></strong></div>
        </div>
      </div>

      {/* Interactive Geofence Boundary Simulator */}
      <div className="bg-surface text-primary border border-default rounded-3xl p-5 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setIsSimulatorOpen((prev) => prev === false)}
          aria-expanded={isSimulatorOpen}
          aria-controls="geofence-simulator-content"
          className="w-full flex items-center justify-between text-start gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-2xl transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 shrink-0">
              <Radio className={`w-5 h-5 ${isSimulatorOpen ? "animate-pulse" : ""}`} />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-primary">
                {t("safeZones.testModeSimulatorTitle")}
              </h3>
              <p className="text-xs text-muted mt-0.5">
                {t("safeZones.testModeSimulatorHint")}
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-muted transition-transform duration-200 shrink-0 ${
              isSimulatorOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {isSimulatorOpen && (
          <div id="geofence-simulator-content" className="mt-4 pt-4 border-t border-default relative overflow-hidden">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
              <span className="text-[11px] text-slate-400 italic">
                {t("safeZones.simulatorDescription")}
              </span>
            </div>

            {/* Map Canvas Grid */}
            <div
              onClick={handleMapClick}
              className="relative w-full h-80 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden cursor-crosshair select-none"
              style={{
                backgroundImage: "radial-gradient(var(--color-border-default) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            >
              {/* Radar Sweeping Radar Visuals */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-64 h-64 rounded-full border border-indigo-500/20 animate-ping opacity-25 aspect-square"></div>
                <div className="absolute w-48 h-48 rounded-full border border-emerald-500/30 aspect-square"></div>
                <div className="absolute w-28 h-28 rounded-full border border-indigo-500/40 aspect-square"></div>
              </div>

              {/* Render Active Safe Zones or Demo Circle */}
              {safeZones.length === 0 ? (
                <div
                  className="absolute flex flex-col items-center pointer-events-none"
                  style={{ left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}
                >
                  <span dir="auto" className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-slate-950/90 text-white border border-slate-700 mb-1.5 shadow-md whitespace-nowrap hidden sm:inline-block">
                    {t("safeZones.demoSafeZoneExample")}
                  </span>
                  <div
                    className="rounded-full border-2 border-dashed flex items-center justify-center shadow-lg"
                    style={{ width: "120px", height: "120px", borderColor: "var(--color-accent)", backgroundColor: "var(--color-accent)10" }}
                  >
                    <Bookmark className="w-5 h-5 text-accent" />
                  </div>
                </div>
              ) : (
                safeZones.map((zone) => {
                  if (!zone.isActive) return null;
                  const meta = getCategoryMeta(zone.category);
                  const zoneRadiusPct = Math.min(35, Math.max(15, (zone.radiusMeters / 2000) * 35));

                  return (
                    <div
                      key={zone.id}
                      className="absolute pointer-events-none transition-opacity duration-300"
                      style={{
                        left: "50%",
                        top: "50%",
                        width: `${zoneRadiusPct * 2}%`,
                        height: `${zoneRadiusPct * 2}%`,
                        transform: "translate(-50%, -50%)",
                      }}
                    >
                      <div
                        className="w-full h-full rounded-full border-2 flex items-center justify-center transition-all duration-300 shadow-lg"
                        style={{
                          borderColor: meta.color,
                          backgroundColor: `${meta.color}20`,
                        }}
                      >
                        {meta.icon}
                      </div>
                      <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
                        <span dir="auto" className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-slate-950/90 text-white border border-slate-700 shadow-md">
                          <bdi>{zone.name ? formatUserName(zone.name) : ""}</bdi> (<span dir="ltr">{zone.radiusMeters}m</span>)
                        </span>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Live User Position Marker */}
              <div
                className="absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 pointer-events-none z-20"
                style={{ left: `${userMapPos.x}%`, top: `${userMapPos.y}%` }}
              >
                <div className="relative flex items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-10 w-10 rounded-full bg-accent opacity-75"></span>
                  <div className="relative z-10 p-2.5 rounded-full bg-accent text-on-accent shadow-2xl border-2 border-surface">
                    <Navigation className="w-5 h-5 transform rotate-45" />
                  </div>
                </div>
                <span
                  dir="ltr"
                  style={{ unicodeBidi: "isolate" }}
                  className="z-10 absolute -bottom-6 left-1/2 transform -translate-x-1/2 whitespace-nowrap text-[9px] font-black bg-white/90 dark:bg-slate-900/90 text-accent px-2 py-0.5 rounded-full border border-accent/30 shadow inline-flex items-center gap-1"
                >
                  <bdi>{formatUserName(userProfile.name)}</bdi>
                  <span>•</span>
                  <span>{t("safeZones.grid")}</span>
                  <span dir="ltr" className="inline-block">
                    {userMapPos.x}%, {userMapPos.y}%
                  </span>
                </span>
              </div>

              <div className="absolute bottom-3 left-3 bg-white/95 border border-slate-200 rounded-xl px-3 py-1.5 text-[11px] text-slate-600 backdrop-blur-md">
                📍 {t("safeZones.currentGpsFix")}: <bdi>{telemetry.currentAddress}</bdi>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Geofence Event Log Stream */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-accent" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
              {t("safeZones.eventLog")}
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">{t("safeZones.automatedAlertTriggers")}</span>
        </div>

        {(() => {
          const realGeofenceAlerts = alerts
            .filter((a) => a.type === "GEOFENCE_EXIT" || a.title.toLowerCase().includes("safe zone") || a.title.toLowerCase().includes("geofence"))
            .map((a) => {
              const isEntry = a.title.toLowerCase().includes("entry") || a.title.toLowerCase().includes("entered");
              return {
                id: a.id,
                event: (isEntry ? "ENTRY" : "EXIT") as "ENTRY" | "EXIT",
                zoneName: a.locationName || t("safeZones.safeZonePerimeter"),
                time: a.timestamp,
                details: a.description,
              };
            });

          const allLogsMap = new Map<string, { id: string; event: "ENTRY" | "EXIT"; zoneName: string; time: string; details: string }>();
          realGeofenceAlerts.forEach((l) => allLogsMap.set(l.id, l));
          geofenceLogs.forEach((l) => allLogsMap.set(l.id, l));

          const displayLogs = Array.from(allLogsMap.values());

          if (displayLogs.length === 0) {
            return (
              <div className="p-4 flex flex-col items-center gap-2 text-center text-slate-400 dark:text-slate-300 text-xs italic bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0"><Radio className="w-6 h-6" /></div><div dir="auto" className="w-full max-w-full whitespace-normal break-words [overflow-wrap:anywhere]">{t("safeZones.noEvents")}</div>
              </div>
            );
          }

          return (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {displayLogs.map((log) => (
                <div
                  key={log.id}
                  className={`p-3 rounded-2xl border text-xs flex items-center justify-between ${
                    log.event === "ENTRY"
                      ? "bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60"
                      : "bg-rose-50/50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60"
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-black uppercase ${
                        log.event === "ENTRY"
                          ? "bg-emerald-100 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-200"
                          : "bg-rose-100 dark:bg-rose-900/80 text-rose-800 dark:text-rose-200"
                      }`}
                    >
                      {log.event === "ENTRY" ? t("safeZones.entered") : t("safeZones.exited")}
                    </span>
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{log.zoneName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{log.details}</div>
                    </div>
                  </div>

                  <span dir="ltr" className="text-[11px] font-mono text-slate-400">{log.time}</span>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Safe Zones List Cards */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 px-1">
          <h3 className="font-black text-base text-slate-900 dark:text-white">
            {t("safeZones.configuredPerimeters", { count: safeZones.length })}
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t("safeZones.activeGeofences", { count: safeZones.filter((z) => z.isActive).length })}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {safeZones.length === 0 ? (
            <div className="col-span-full">
              <EmptyState 
                icon={<div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0"><MapPin className="w-6 h-6" /></div>}
                title={t("safeZones.emptyTitle")}
                description={t("safeZones.emptyDescription")}
                actionText={t("safeZones.createFirst")}
                onAction={openAddModal}
              />
            </div>
          ) : (
            safeZones.map((zone) => {
              const meta = getCategoryMeta(zone.category);

              return (
                <div
                  key={zone.id}
                  className={`bg-surface border rounded-3xl p-5 shadow-sm transition flex flex-col justify-between gap-2.5 ${
                    zone.isActive
                      ? "border-default hover:border-accent"
                      : "border-default opacity-60"
                  }`}
                >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center space-x-3">
                      <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800">
                        {meta.icon}
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                            <bdi>{zone.name ? zone.name.charAt(0).toUpperCase() + zone.name.slice(1) : ""}</bdi>
                          </h4>
                        </div>
                        {/* Zone category and geofence status chip on one row */}
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase border ${meta.bg}`}>
                            {t(`safeZones.categories.${zone.category}`, { defaultValue: zone.category })}
                          </span>
                          {telemetry.isGpsActive ? (
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase border ${
                                geofenceStatuses[zone.id]
                                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                  : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                              }`}
                            >
                              {geofenceStatuses[zone.id] ? t("safeZones.inside") : t("safeZones.outside")}
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase border bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700">
                              {t("safeZones.waitingGps")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => toggleSafeZoneActive(zone.id)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-extrabold border transition ${
                        zone.isActive
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {zone.isActive ? t("safeZones.active") : t("safeZones.paused")}
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                    📍 <bdi>{formatZoneAddress(zone.address)}</bdi>
                  </p>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{t("safeZones.radius")}: </span>
                    <strong dir="ltr" className="text-accent">{zone.radiusMeters}m</strong>
                  </div>

                  {/* Rules status tags */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                        zone.notifyOnEntry
                          ? "bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                      }`}
                    >
                      {zone.notifyOnEntry ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
                      {t("safeZones.alertOnEnter")}: {zone.notifyOnEntry ? t("safeZones.on") : t("safeZones.off")}
                    </span>

                    <span
                      className={`px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                        zone.notifyOnExit
                          ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                      }`}
                    >
                      {zone.notifyOnExit ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
                      {t("safeZones.alertOnExit")}: {zone.notifyOnExit ? t("safeZones.on") : t("safeZones.off")}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => openEditModal(zone)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold transition flex items-center gap-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>{t("common.edit")}</span>
                  </button>

                  <button
                    onClick={() => {
                      deleteSafeZone(zone.id);
                      syncSafeZonesWithFirestore();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-bold transition flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t("common.delete")}</span>
                  </button>
                </div>
              </div>
            );
          }))}
        </div>
      </div>

      {/* Add / Edit Safe Zone Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/40 dark:bg-slate-950/80 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-black text-slate-900 dark:text-white mb-1">
              {editingZone ? t("safeZones.editTitle") : t("safeZones.configureTitle")}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
              {t("safeZones.modalDescription")}
            </p>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("safeZones.locationNameLabel", { defaultValue: "Location Name" })}
                </label>
                <input
                  type="text"
                  dir="auto"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("safeZones.locationNamePlaceholder", { defaultValue: "e.g. Home, Office, School" })}
                  className="w-full px-3.5 py-2.5 text-start bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("safeZones.categoryLabel", { defaultValue: "Category" })}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SafeZone["category"])}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  >
                    <option value="Home">{t("safeZones.categories.Home")}</option>
                    <option value="School">{t("safeZones.categories.School")}</option>
                    <option value="Office">{t("safeZones.categories.Office")}</option>
                    <option value="Workplace">{t("safeZones.categories.Workplace")}</option>
                    <option value="Hospital">{t("safeZones.categories.Hospital")}</option>
                    <option value="Custom">{t("safeZones.categories.Custom")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("safeZones.addressLabel", { defaultValue: "Address / Area" })}
                  </label>
                  <input
                    type="text"
                    dir="auto"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={t("safeZones.addressPlaceholder", { defaultValue: "e.g. DHA Phase 6, Karachi" })}
                    className="w-full px-3.5 py-2.5 text-start bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Zone center: current location ({(editingZone ? editingZone.lat : (telemetry.currentLat || 24.8138)).toFixed(4)}, {(editingZone ? editingZone.lng : (telemetry.currentLng || 67.0664)).toFixed(4)})
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t("safeZones.radiusBoundary", { defaultValue: "Radius Boundary" })}
                  </label>
                  <span className="text-xs font-bold text-accent font-mono">
                    {radiusMeters}m
                  </span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="2000"
                  step="25"
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(Number(e.target.value))}
                  className="w-full accent-accent cursor-pointer"
                />
              </div>

              <div className="space-y-2 pt-1 text-xs">
                <label className="flex items-center space-x-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-accent focus:ring-accent"
                  />
                  <span className="font-semibold">{t("safeZones.activeStatus", { defaultValue: "Geofence Active" })}</span>
                </label>

                <label className="flex items-center space-x-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyOnEntry}
                    onChange={(e) => setNotifyOnEntry(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-accent focus:ring-accent"
                  />
                  <span className="font-semibold">{t("safeZones.alertOnEnter")}</span>
                </label>

                <label className="flex items-center space-x-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyOnExit}
                    onChange={(e) => setNotifyOnExit(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-accent focus:ring-accent"
                  />
                  <span className="font-semibold">{t("safeZones.alertOnExit")}</span>
                </label>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-2xl hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 text-xs font-extrabold text-on-accent bg-accent hover:bg-accent-hover rounded-2xl shadow-lg shadow-accent/30 transition"
                >
                  {t("safeZones.saveSync")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
