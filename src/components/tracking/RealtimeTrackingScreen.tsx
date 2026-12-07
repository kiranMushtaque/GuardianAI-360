import React, { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  Navigation,
  Compass,
  Battery,
  BatteryCharging,
  Signal,
  Wifi,
  WifiOff,
  Clock,
  Gauge,
  ShieldAlert,
  Layers,
  RefreshCw,
  Locate,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
  Smartphone,
  Play,
  Square,
  Zap,
  Info,
  Key,
  MapPinOff,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { useTranslation } from "react-i18next";
import { formatLastSeen, reverseGeocodeCoordinates, formatUserName } from "../../utils/geo";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const tileProviders = {
  roadmap: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    subdomains: ["a", "b", "c"],
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
  },
  hybrid: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
  },
  terrain: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
    subdomains: ["a", "b", "c"],
  },
};

// Map Auto-Recenter Controller component
const MapRecenterController: React.FC<{ lat: number; lng: number; targetId?: string | null }> = ({
  lat,
  lng,
  targetId,
}) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.invalidateSize();
    if (!map.getBounds().contains([lat, lng])) {
      map.panTo([lat, lng]);
    }
  }, [map, lat, lng]);

  useEffect(() => {
    if (map) map.panTo([lat, lng]);
  }, [map, targetId]);

  useEffect(() => {
    if (!map) return;
    map.invalidateSize();
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);
    const handleResize = () => {
      map.invalidateSize();
    };
    window.addEventListener("resize", handleResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", handleResize);
    };
  }, [map]);

  return null;
};

export const RealtimeTrackingScreen: React.FC = () => {
  const { t } = useTranslation();
  const {
    userProfile,
    telemetry,
    updateTelemetry,
    refreshAddress,
    safeZones,
    addAlert,
    settings,
    updateSettings,
    linkedMembers,
    activeMonitoredMemberId,
    setActiveMonitoredMemberId,
    simulateMemberMovement,
    pingMemberLocation,
    setCurrentTab,
  } = useApp();

  const [mapType, setMapType] = useState<"roadmap" | "satellite" | "hybrid" | "terrain">("roadmap");
  const [zoomLevel, setZoomLevel] = useState<number>(15);
  const [isFollowingUser, setIsFollowingUser] = useState<boolean>(true);
  const [isLiveGpsStreaming, setIsLiveGpsStreaming] = useState<boolean>(false);
  const [isSimulationRunning, setIsSimulationRunning] = useState<boolean>(false);
  const [isResolvingAddress, setIsResolvingAddress] = useState<boolean>(false);
  const [copiedCoords, setCopiedCoords] = useState<boolean>(false);

  const watchIdRef = useRef<number | null>(null);
  const simulationIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Active target calculation (Self vs Linked Family Member)
  const activeMonitoredMember = linkedMembers.find((m) => m.id === activeMonitoredMemberId);
  const isTrackingLinkedMember = Boolean(activeMonitoredMember);

  const [linkedAddressCache, setLinkedAddressCache] = useState<Record<string, string>>({});
  const [linkedResolvedAddress, setLinkedResolvedAddress] = useState<string>("");

  useEffect(() => {
    if (!isTrackingLinkedMember || !activeMonitoredMember?.telemetry) {
      setLinkedResolvedAddress("");
      return;
    }
    const tel = activeMonitoredMember.telemetry;
    const lat = tel.currentLat;
    const lng = tel.currentLng;
    if (lat === undefined || lng === undefined || (lat === 0 && lng === 0)) {
      setLinkedResolvedAddress(t("tracking.addressUnavailable"));
      return;
    }
    const cacheKey = `${lat.toFixed(3)}_${lng.toFixed(3)}`;
    if (linkedAddressCache[cacheKey]) {
      setLinkedResolvedAddress(linkedAddressCache[cacheKey]);
      return;
    }

    reverseGeocodeCoordinates(lat, lng).then((res) => {
      const addr = res
        ? res.currentAddress
        : t("tracking.addressUnavailableCoords", { lat: lat.toFixed(4), lng: lng.toFixed(4) });
      if (res) setLinkedAddressCache((prev) => ({ ...prev, [cacheKey]: addr }));
      setLinkedResolvedAddress(addr);
    }).catch(() => {
      setLinkedResolvedAddress(t("tracking.addressUnavailableCoords", { lat: lat.toFixed(4), lng: lng.toFixed(4) }));
    });
  }, [isTrackingLinkedMember, activeMonitoredMember?.telemetry?.currentLat, activeMonitoredMember?.telemetry?.currentLng, linkedAddressCache, t]);

  const targetLastSeen = activeMonitoredMember?.telemetry?.lastSeen || activeMonitoredMember?.lastSeen;
  const targetBatt = activeMonitoredMember?.telemetry?.batteryLevel;
  const targetFormatted = formatLastSeen(targetLastSeen, targetBatt, (key, count) => t(key, count === undefined ? undefined : { count }));

  const displayLat = isTrackingLinkedMember
    ? (activeMonitoredMember?.telemetry?.currentLat ?? 0)
    : telemetry.currentLat;

  const displayLng = isTrackingLinkedMember
    ? (activeMonitoredMember?.telemetry?.currentLng ?? 0)
    : telemetry.currentLng;

  const hasTargetCoords = isTrackingLinkedMember
    ? typeof activeMonitoredMember?.telemetry?.currentLat === "number" &&
      typeof activeMonitoredMember?.telemetry?.currentLng === "number" &&
      !(activeMonitoredMember.telemetry.currentLat === 0 && activeMonitoredMember.telemetry.currentLng === 0)
    : true;
  const mapLat = hasTargetCoords ? displayLat : telemetry.currentLat;
  const mapLng = hasTargetCoords ? displayLng : telemetry.currentLng;

  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const displaySpeed = isTrackingLinkedMember
    ? (activeMonitoredMember?.telemetry?.speedKmH && activeMonitoredMember.telemetry.speedKmH > 0 ? activeMonitoredMember.telemetry.speedKmH : "--")
    : telemetry.speedKmH;

  const displayBattery = isTrackingLinkedMember
    ? (targetBatt !== undefined && targetBatt !== null && targetBatt > 0 ? `${targetBatt}%${!targetFormatted.isLive ? ` (${t("tracking.lastKnown")})` : ""}` : "--")
    : `${telemetry.batteryLevel}%`;

  const rawDisplayAddress = isTrackingLinkedMember
    ? (linkedResolvedAddress || activeMonitoredMember?.telemetry?.currentAddress || activeMonitoredMember?.telemetry?.lastLocationName || (activeMonitoredMember?.telemetry?.currentLat !== undefined ? t("tracking.addressUnavailableCoords", { lat: activeMonitoredMember.telemetry.currentLat.toFixed(4), lng: activeMonitoredMember.telemetry.currentLng.toFixed(4) }) : t("tracking.addressUnavailable")))
    : telemetry.currentAddress;
  const displayAddress = rawDisplayAddress === "Waiting for GPS signal"
    ? t("tracking.waitingForGps")
    : rawDisplayAddress;

  const hasFix = Number.isFinite(mapLat) && Number.isFinite(mapLng) && !(mapLat === 0 && mapLng === 0);

  const displayLatVal = !hasFix
    ? "—"
    : isTrackingLinkedMember
    ? (activeMonitoredMember?.telemetry?.currentLat !== undefined ? `${activeMonitoredMember.telemetry.currentLat.toFixed(6)}° N${!targetFormatted.isLive ? ` (${t("tracking.lastKnown")})` : ""}` : "--")
    : `${telemetry.currentLat.toFixed(6)}° N`;

  const displayLngVal = !hasFix
    ? "—"
    : isTrackingLinkedMember
    ? (activeMonitoredMember?.telemetry?.currentLng !== undefined ? `${activeMonitoredMember.telemetry.currentLng.toFixed(6)}° E${!targetFormatted.isLive ? ` (${t("tracking.lastKnown")})` : ""}` : "--")
    : `${telemetry.currentLng.toFixed(6)}° E`;

  const displayLastPing = isTrackingLinkedMember
    ? (targetLastSeen ? (targetFormatted.isLive ? t("dashboard.liveSync") : targetFormatted.ageStr) : "--")
    : telemetry.lastUpdatedTimestamp === "Never"
      ? t("tracking.never")
      : telemetry.lastUpdatedTimestamp;

  const activeZoneObj = safeZones.find(z => z.isActive);
  const displaySafeZone = isTrackingLinkedMember
    ? (activeMonitoredMember?.activeSafeZoneName && activeMonitoredMember.activeSafeZoneName !== "None" && activeMonitoredMember.activeSafeZoneName !== "Safe Perimeter" ? activeMonitoredMember.activeSafeZoneName.charAt(0).toUpperCase() + activeMonitoredMember.activeSafeZoneName.slice(1) : (safeZones.length === 0 ? t("dashboard.noSafeZones") : "--"))
    : (activeZoneObj?.name ? activeZoneObj.name.charAt(0).toUpperCase() + activeZoneObj.name.slice(1) : (safeZones.length === 0 ? t("dashboard.noSafeZones") : "--"));

  const displayLocationName = isTrackingLinkedMember
    ? (activeMonitoredMember?.telemetry?.lastLocationName || formatUserName(activeMonitoredMember?.name))
    : telemetry.lastLocationName;

  const translateRelationship = (rel?: string | null): string => {
    if (!rel) return "";
    const direct = t(`contacts.relationships.${rel.trim().toLowerCase()}`, { defaultValue: "" });
    if (direct) return direct;
    return rel
      .split("/")
      .map((part) => {
        const trimmed = part.trim();
        return t(`contacts.relationships.${trimmed.toLowerCase()}`, { defaultValue: trimmed });
      })
      .join(" / ");
  };

  const displayName = isTrackingLinkedMember
    ? `${formatUserName(activeMonitoredMember?.name)} (${activeMonitoredMember?.relationship ? translateRelationship(activeMonitoredMember.relationship) : activeMonitoredMember?.role ? t(`auth.roles.${activeMonitoredMember.role === "Family Member" ? "familyMember" : activeMonitoredMember.role.toLowerCase()}`, { defaultValue: activeMonitoredMember.role }) : undefined})`
    : t("tracking.myDeviceName", { name: formatUserName(userProfile.name) });

  const displayRole = isTrackingLinkedMember
    ? (translateRelationship(activeMonitoredMember?.relationship || activeMonitoredMember?.role) || t("tracking.familyMember"))
    : userProfile.role;

  const isEmergencyActiveOnTarget = isTrackingLinkedMember
    ? Boolean(activeMonitoredMember?.isEmergencyActive)
    : false;

  const renderPermissionBadge = (status?: string) => {
    const val = (status || "").toLowerCase();
    if (val === "denied") {
      return (
        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
          {t("dashboard.denied")}
        </span>
      );
    }
    if (val === "prompt") {
      return (
        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
          {t("dashboard.prompt")}
        </span>
      );
    }
    if (val === "granted") {
      return (
        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
          {t("dashboard.granted")}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
        {status || "N/A"}
      </span>
    );
  };

  // Address lookup helper (OpenStreetMap Nominatim via AppState)
  const resolveCurrentAddress = async (lat: number, lng: number) => {
    setIsResolvingAddress(true);
    try {
      await refreshAddress(lat, lng);
    } catch (err) {
      console.warn("Manual address refresh failed:", err);
    } finally {
      setIsResolvingAddress(false);
    }
  };

  // Browser Geolocation integration
  useEffect(() => {
    // Network status managed globally in AppState.tsx

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (simulationIntervalRef.current) {
        clearInterval(simulationIntervalRef.current);
      }
    };
  }, []);

  // Toggle Live Browser GPS Streaming
  const toggleLiveGps = () => {
    if (isLiveGpsStreaming) {
      setIsLiveGpsStreaming(false);
      return;
    }

    if (!navigator.geolocation) {
      alert("Browser Geolocation is not supported in this browser.");
      return;
    }

    if (isSimulationRunning) stopSimulation();
    setIsLiveGpsStreaming(true);

    if (telemetry.locationPermissionForeground === "granted") {
      resolveCurrentAddress(telemetry.currentLat, telemetry.currentLng);
    }
  };

  // Start / Stop Movement Simulation (For testing telemetry, speed, geofencing)
  const startSimulation = () => {
    setIsSimulationRunning(true);
    if (isLiveGpsStreaming) toggleLiveGps();

    let step = 0;
    // Route steps from Home to University
    const route = [
      { lat: 24.8138, lng: 67.0664, speed: 0, addr: "Leaving Home Residence (DHA Phase 6)" },
      { lat: 24.8211, lng: 67.0580, speed: 28.5, addr: "Main Khayaban-e-Ittehad Boulevard" },
      { lat: 24.8350, lng: 67.0420, speed: 42.0, addr: "Connecting Shahrah-e-Faisal Highway" },
      { lat: 24.8480, lng: 67.0310, speed: 35.2, addr: "Approaching Civil Lines Intersection" },
      { lat: 24.8532, lng: 67.0261, speed: 3.5, addr: "Arriving at Tech Campus (Governor House)" },
    ];

    simulationIntervalRef.current = setInterval(() => {
      const currentPoint = route[step % route.length];
      step++;

      updateTelemetry({
        currentLat: currentPoint.lat,
        currentLng: currentPoint.lng,
        speedKmH: currentPoint.speed,
        headingDegrees: (step * 45) % 360,
        currentAddress: currentPoint.addr,
        lastLocationName: currentPoint.addr.split("(")[0],
        lastUpdatedTimestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      });

      // Check for geofence exit simulation
      if (step === 2) {
        addAlert({
          title: t("tracking.safeZoneExitTitle"),
          description: t("tracking.safeZoneExitDescription", { name: userProfile.name, zone: t("tracking.demoSafeZoneName") }),
          severity: "INFO",
          locationName: currentPoint.addr,
          lat: currentPoint.lat,
          lng: currentPoint.lng,
          isResolved: false,
          type: "GEOFENCE_EXIT",
        });
      }
    }, 4000);
  };

  const stopSimulation = () => {
    if (simulationIntervalRef.current) {
      clearInterval(simulationIntervalRef.current);
      simulationIntervalRef.current = null;
    }
    setIsSimulationRunning(false);
  };

  const copyCoordinates = () => {
    if (isTrackingLinkedMember && !hasTargetCoords) return;
    navigator.clipboard.writeText(`${displayLat}, ${displayLng}`);
    setCopiedCoords(true);
    setTimeout(() => setCopiedCoords(false), 2000);
  };

  return (
    <div className="space-y-6 pb-32">
      {/* Target Device / Family Member Switcher Ribbon */}
      <div className="bg-surface-hover border border-default p-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-lg text-primary">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-extrabold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-accent" />
            <span>{t("dashboard.selectTrackingTarget")}:</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          {/* Self Device Button */}
          <button
            onClick={() => setActiveMonitoredMemberId(null)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition flex flex-wrap items-center gap-1.5 max-w-full min-w-0 ${
              activeMonitoredMemberId === null
                ? "bg-accent text-on-accent shadow-md shadow-accent/40 border border-accent/40"
                : "bg-primary text-text-muted hover:text-primary border border-default"
            }`}
          >
            <Locate className="w-3.5 h-3.5" />
            <span>{t("tracking.myDevice", { role: t(`auth.roles.${userProfile.role.toLowerCase()}`, { defaultValue: userProfile.role }) })}</span>
          </button>

          {/* Linked Family Members Buttons */}
          {linkedMembers.map((m) => {
            const lastSeenVal = m.telemetry?.lastSeen || m.lastSeen;
            const battVal = m.telemetry?.batteryLevel;
            const formatted = formatLastSeen(lastSeenVal, battVal, (key, count) => t(key, count === undefined ? undefined : { count }));
            return (
              <button
                key={m.id}
                onClick={() => setActiveMonitoredMemberId(m.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition flex flex-wrap items-center gap-1.5 max-w-full min-w-0 ${
                  activeMonitoredMemberId === m.id
                    ? m.isEmergencyActive
                      ? "bg-emergency text-on-accent shadow-md shadow-emergency/40 border border-emergency/40 animate-pulse"
                      : "bg-accent text-on-accent shadow-md shadow-accent/40 border border-accent/40"
                    : "bg-surface text-primary border border-default hover:border-accent/40 shadow-sm"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${m.isEmergencyActive ? "bg-red-300 animate-ping" : formatted.isLive ? "bg-emerald-500" : "bg-slate-500"}`}
                ></span>
                <span className="text-primary font-bold">
                  <span dir="auto" style={{ unicodeBidi: "isolate" }}>
                    {formatUserName(m.name)} ({m.relationship ? translateRelationship(m.relationship) : t(`auth.roles.${m.role.toLowerCase()}`, { defaultValue: m.role })})
                  </span>
                </span>
                <span className="text-[11px] text-primary font-mono font-bold whitespace-nowrap" dir="auto">
                  (<span dir="ltr">{formatted.displayBattery}</span>)
                </span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase whitespace-nowrap ${formatted.isLive ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800" : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700"}`}
                >
                  {formatted.label}
                </span>
              </button>
            );
          })}

          {/* Quick Pair Link */}
          <button
            onClick={() => setCurrentTab("profile")}
            className="!px-3 !py-2 !min-h-0 rounded-xl text-xs font-bold text-accent hover:text-accent bg-surface border border-default hover:border-accent/40 transition flex items-center gap-1"
            title={t("tracking.pairFamilyMember")}
          >
            <Key className="w-3.5 h-3.5" />
            <span>{t("dashboard.pairCode")}</span>
          </button>
        </div>
      </div>

      {/* Top Header Card */}
      <div className="bg-surface rounded-3xl p-6 text-primary border border-default shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 translate-x-6 -translate-y-6 w-40 h-40 bg-accent/10 rounded-full blur-2xl"></div>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase flex items-center gap-1 ${
                  isEmergencyActiveOnTarget
                    ? "bg-red-500/30 text-red-300 border border-red-500 animate-pulse"
                    : "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${isEmergencyActiveOnTarget ? "bg-red-400 animate-ping" : "bg-teal-500 animate-ping"}`}
                ></span>
                {isEmergencyActiveOnTarget
                  ? t("tracking.sosEmergencyActive")
                  : isTrackingLinkedMember
                    ? t("dashboard.linkedGuardianFeed")
                    : t("tracking.precisionGpsActive")}
              </span>
              <span className="text-xs text-slate-300">
                {t("tracking.targetLabel")}: <strong>{displayName}</strong>
              </span>
            </div>
            <h1 className="text-2xl font-black tracking-tight mt-1">
              {isTrackingLinkedMember
                ? `${t("dashboard.liveGuardianTracking")} — ${formatUserName(activeMonitoredMember?.name)}`
                : t("dashboard.locationDeviceTelemetry")}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {t("tracking.description", { name: displayName })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isTrackingLinkedMember ? (
              <button
                onClick={toggleLiveGps}
                className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-2 shadow-lg transition transform hover:scale-105 active:scale-95 ${
                  isLiveGpsStreaming
                    ? "bg-accent text-on-accent shadow-accent/30"
                    : "bg-accent hover:bg-accent-hover text-on-accent shadow-accent/30"
                }`}
              >
                <Locate
                  className={`w-4 h-4 ${isLiveGpsStreaming ? "animate-spin" : ""}`}
                />
                <span>
                  {isLiveGpsStreaming
                    ? t("dashboard.browserGpsActive")
                    : t("dashboard.streamBrowserGps")}
                </span>
              </button>
            ) : null}

            {import.meta.env.DEV &&
              (!isSimulationRunning ? (
                <button
                  onClick={() => {
                    if (isTrackingLinkedMember && activeMonitoredMember) {
                      simulateMemberMovement(activeMonitoredMember.id);
                    } else {
                      startSimulation();
                    }
                  }}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-2xl text-xs font-bold flex items-center gap-2 transition"
                >
                  <Play className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span>
                    {isTrackingLinkedMember
                      ? t("dashboard.simulateChildMotion")
                      : t("dashboard.simulateMotion")}
                  </span>
                </button>
              ) : (
                <button
                  onClick={stopSimulation}
                  className="px-4 py-2.5 bg-emergency hover:bg-emergency-hover text-on-accent rounded-2xl text-xs font-bold flex items-center gap-2 transition"
                >
                  <Square className="w-3.5 h-3.5 fill-white" />
                  <span>{t("tracking.stopSimulation")}</span>
                </button>
              ))}
          </div>
        </div>

        {/* Stale Data Notice Banner for Linked Member */}
        {isTrackingLinkedMember && !targetFormatted.isLive && (
          <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 rounded-2xl text-xs font-bold flex items-center justify-between">
            <span>{t("tracking.offlineLastSeen")} <span dir="ltr">{targetFormatted.ageStr}</span></span>
          </div>
        )}

        {/* Live Quick Metrics Strip */}
        <div className="mt-6 pt-4 border-t border-default grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-surface p-3 rounded-2xl border border-default flex flex-col items-start gap-2 min-w-0">
            <div className="p-2 rounded-xl bg-accent/20 text-accent">
              <Gauge className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-muted uppercase font-bold min-w-0">
                {t("dashboard.speedometer")}
              </div>
              <div className="whitespace-nowrap text-base font-bold text-primary min-w-0 text-start">
                <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{displaySpeed}</span> km/h
              </div>
            </div>
          </div>

          <div className="bg-surface p-3 rounded-2xl border border-default flex flex-col items-start gap-2 min-w-0">
            <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400">
              <Battery className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-muted uppercase font-bold min-w-0">
                {t("dashboard.deviceBattery")}
              </div>
              <div className="whitespace-nowrap text-base font-bold text-primary min-w-0 text-start">
                <span dir="ltr" style={{ unicodeBidi: "isolate" }}>
                  {isTrackingLinkedMember
                    ? (targetBatt !== undefined && targetBatt !== null && targetBatt > 0 ? `${targetBatt}%` : "--")
                    : `${telemetry.batteryLevel}%`}
                </span>
                {isTrackingLinkedMember && targetBatt !== undefined && targetBatt !== null && targetBatt > 0 && !targetFormatted.isLive ? (
                  <span className="block text-[11px] opacity-70" dir="auto">({t("tracking.lastKnown")})</span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="bg-surface p-3 rounded-2xl border border-default flex flex-col items-start gap-2 min-w-0">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-muted uppercase font-bold min-w-0">
                {t("dashboard.lastPing")}
              </div>
              <div className="whitespace-nowrap text-base font-bold text-accent min-w-0 text-start">
                <span dir="ltr" style={{ unicodeBidi: "isolate" }}>{displayLastPing}</span>
              </div>
            </div>
          </div>

          <div className="bg-surface p-3 rounded-2xl border border-default flex flex-col items-start gap-2 min-w-0">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-muted uppercase font-bold min-w-0">
                {t("dashboard.safeZoneStatus")}
              </div>
              <div className="break-words text-base font-bold text-primary min-w-0 text-start">
                {displaySafeZone}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main OpenStreetMap Interactive Container */}
      <div className="bg-surface !p-0 border border-default rounded-3xl overflow-hidden shadow-lg">
        <div className="p-4 border-b border-default flex flex-col gap-3 bg-surface-hover">
          {/* Title Row with Recenter Button at End */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0">
                <Navigation className="w-5 h-5 animate-pulse" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                  <h2 className="font-black text-sm text-primary">
                    {t("tracking.liveLocationTracking")}
                  </h2>
                  <span className="self-start px-2.5 py-1 rounded-full text-[11px] font-bold bg-surface-hover border border-default text-accent">
                    {displayName}
                  </span>
                </div>
                <p className="text-xs text-muted mt-0.5 break-words">{displayAddress === t("tracking.waitingForGps") ? displayAddress : t("tracking.centeredOn", { address: displayAddress })}</p>
              </div>
            </div>

            <button
              onClick={() => setIsFollowingUser(!isFollowingUser)}
              className={`p-2 rounded-xl border shrink-0 transition ${
                isFollowingUser
                  ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 text-emerald-600 dark:text-emerald-300 font-bold"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
              title={t("tracking.lockAutoRecenter")}
            >
              <Locate className="w-4 h-4" />
            </button>
          </div>

          {/* Map Type Buttons: full-width 4-column grid below title block */}
          <div className="w-full bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-4 gap-1">
            {(["roadmap", "satellite", "hybrid", "terrain"] as const).map(
              (mapTypeKey) => (
                <button
                  key={mapTypeKey}
                  onClick={() => setMapType(mapTypeKey)}
                  className={`!px-1 !py-1.5 !min-h-0 rounded-lg text-[11px] font-bold capitalize transition text-center whitespace-nowrap ${
                    mapType === mapTypeKey
                      ? "bg-accent text-on-accent shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  {t(`dashboard.map.${mapTypeKey}`, { defaultValue: mapTypeKey })}
                </button>
              ),
            )}
          </div>
        </div>

        {/* Google Map / Leaflet Container */}
        {isTrackingLinkedMember && !hasTargetCoords && (
          <div className="p-3 bg-amber-500/10 border-b border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold text-center">
            {t("tracking.locationNotAvailable")}
          </div>
        )}
        {hasFix ? (
        <div className="relative h-[480px] w-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
          <MapContainer
            center={[mapLat, mapLng]}
            zoom={zoomLevel}
            scrollWheelZoom={true}
            className="w-full h-full"
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              url={tileProviders[mapType].url}
              attribution={tileProviders[mapType].attribution}
              subdomains={(tileProviders[mapType] as any).subdomains}
            />

            {isFollowingUser && (
              <MapRecenterController lat={mapLat} lng={mapLng} targetId={activeMonitoredMemberId} />
            )}

            {/* Main Target Marker (Self or Selected Child) */}
            {hasTargetCoords && (
              <Marker position={[displayLat, displayLng]}>
                <Popup>
                  <div className="text-sm font-bold">{displayName}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {displayAddress}
                  </div>
                  <div className="text-[11px] text-accent font-semibold mt-1">
                    {t("tracking.speed")}: {displaySpeed} km/h • {t("tracking.battery")}:{" "}
                    {typeof displayBattery === "number"
                      ? `${displayBattery}%`
                      : displayBattery}
                  </div>
                </Popup>
              </Marker>
            )}

            {/* If tracking a child, also render user's own device position */}
            {isTrackingLinkedMember && (
              <Marker position={[telemetry.currentLat, telemetry.currentLng]}>
                <Popup>
                  <div className="text-sm font-bold">
                    {t("tracking.yourDevice", { name: formatUserName(userProfile.name) })}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {telemetry.currentAddress}
                  </div>
                </Popup>
              </Marker>
            )}

            {/* Safe Zones Markers */}
            {safeZones.map((zone) => (
              <Marker key={zone.id} position={[zone.lat, zone.lng]}>
                <Popup>
                  <div className="font-bold">{zone.name ? zone.name.charAt(0).toUpperCase() + zone.name.slice(1) : ""}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {zone.isActive
                      ? t("dashboard.activeSafeZone")
                      : t("dashboard.inactiveZone")}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
        ) : (
          <div className="relative h-[480px] w-full bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="p-4 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
              <MapPinOff className="w-8 h-8" />
            </div>
            <p className="text-sm font-bold text-primary">{t("sos.locationUnavailable")}</p>
            <p className="text-xs text-muted max-w-xs">{t("tracking.locationUnavailableHint")}</p>
          </div>
        )}
      </div>

      {/* Detail Cards Grid: Address Resolution & Geofencing + Permissions + Telemetry Diagnostic */}
      <div
        className={`grid grid-cols-1 ${!isTrackingLinkedMember ? "lg:grid-cols-2" : "grid-cols-1"} gap-6`}
      >
        {/* Current Address Resolution & Reverse Geocoding Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-primary">
                  {t("dashboard.resolvedAddressGeocoding")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("dashboard.reverseGpsAddressLookup")}
                </p>
              </div>
            </div>

            {!isTrackingLinkedMember && (
              <button
                onClick={() =>
                  resolveCurrentAddress(
                    telemetry.currentLat,
                    telemetry.currentLng,
                  )
                }
                disabled={isResolvingAddress}
                className="p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950 rounded-xl transition flex items-center gap-1 text-xs font-bold"
                title={t("tracking.reresolveAddress")}
              >
                <RefreshCw
                  className={`w-4 h-4 ${isResolvingAddress ? "animate-spin text-indigo-600" : ""}`}
                />
                <span>{t("dashboard.refresh")}</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <div className="text-[11px] font-extrabold uppercase text-slate-400 tracking-wider">
                {t("dashboard.currentStreetAddress")}
              </div>
              <div className="text-sm font-black text-primary mt-1 gps-address-text whitespace-normal [overflow-wrap:anywhere] break-words text-start">
                <span style={{ unicodeBidi: "isolate" }} className="gps-address-value">{displayAddress}</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isTrackingLinkedMember
                  ? translateRelationship(activeMonitoredMember?.relationship) || t("tracking.familyMember")
                  : telemetry.cityState}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs min-w-0">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/40 min-w-0 overflow-hidden">
                <div className="text-[11px] font-extrabold uppercase text-slate-400">
                  {t("tracking.latitude")}
                </div>
                <div
                  dir="ltr"
                  style={{ unicodeBidi: "isolate" }}
                  className="font-mono font-bold text-primary mt-0.5 text-start min-w-0 max-w-full overflow-hidden [overflow-wrap:anywhere] !whitespace-normal !break-words"
                >
                  <span dir="ltr" style={{ unicodeBidi: "isolate" }} className="!whitespace-normal !break-words">{displayLatVal}</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/40 min-w-0 overflow-hidden">
                <div className="text-[11px] font-extrabold uppercase text-slate-400">
                  {t("tracking.longitude")}
                </div>
                <div
                  dir="ltr"
                  style={{ unicodeBidi: "isolate" }}
                  className="font-mono font-bold text-slate-900 dark:text-white mt-0.5 text-start min-w-0 max-w-full overflow-hidden [overflow-wrap:anywhere] !whitespace-normal !break-words"
                >
                  <span dir="ltr" style={{ unicodeBidi: "isolate" }} className="!whitespace-normal !break-words">{displayLngVal}</span>
                </div>
              </div>
            </div>

            <button
              onClick={copyCoordinates}
              disabled={!hasFix}
              className={`w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-2 transition ${!hasFix ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {copiedCoords ? (
                <>
                  <Check className="w-4 h-4 text-emerald-500" />
                  <span className="text-emerald-600 font-bold">
                    {t("tracking.coordinatesCopied")}
                  </span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-accent" />
                  <span>{t("tracking.copyCoordinates")}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Location Permissions & Background Tracker Card (Hidden for Linked Members) */}
        {!isTrackingLinkedMember && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-primary">
                    {t("dashboard.locationPermissionHandling")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("dashboard.foregroundBackgroundAccessManager")}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                {t("dashboard.activeMonitoring")}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              {/* Foreground Permission Status */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                <div>
                  <div className="font-bold text-primary flex items-center gap-1.5">
                    {t("dashboard.foregroundLocationAccess")}
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </div>
                  <p className="text-[11px] text-muted">
                    {t("dashboard.foregroundLocationDescription")}
                  </p>
                </div>
                {renderPermissionBadge(telemetry.locationPermissionForeground)}
              </div>

              {/* Background Permission Status */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                <div>
                  <div className="font-bold text-primary flex items-center gap-1.5">
                    {t("dashboard.backgroundLocationAccess")}
                    <Zap className="w-4 h-4 text-amber-500" />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t("dashboard.backgroundLocationDescription")}
                  </p>
                </div>

                {renderPermissionBadge(telemetry.locationPermissionBackground)}
              </div>

              <div className="p-3 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/50 text-[11px] text-indigo-900 dark:text-indigo-200 flex items-start space-x-2 min-w-0 info-box">
                <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <span className="min-w-0 whitespace-normal break-words">
                  <strong>{t("dashboard.privacyPolicySafeguard")}:</strong>{" "}
                  {t("dashboard.privacyPolicySafeguardDescription")}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Battery Status & Network Status Detailed Monitors (Hidden for Linked Members) */}
      {!isTrackingLinkedMember && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Battery Health & Power Monitor Card */}
          <div className="bg-surface border border-default rounded-3xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  {telemetry.isCharging ? (
                    <BatteryCharging className="w-5 h-5" />
                  ) : (
                    <Battery className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    {t("dashboard.batteryStatusPowerMonitor")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("dashboard.hardwareSensorDiagnosis")}
                  </p>
                </div>
              </div>

              <span className="text-xs font-black text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800">
                {telemetry.batteryLevel}% {t("dashboard.charge")}
              </span>
            </div>

            <div className="space-y-4">
              {/* Battery Level Progress Bar */}
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  <span>{t("dashboard.chargeCapacity")}</span>
                  <span>
                    {telemetry.isCharging
                      ? t("dashboard.chargingActive")
                      : t("dashboard.dischargingOnBattery")}
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      telemetry.batteryLevel < 20
                        ? "bg-rose-500"
                        : telemetry.batteryLevel < 50
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    }`}
                    style={{ width: `${telemetry.batteryLevel}%` }}
                  ></div>
                </div>
              </div>

              {/* Simulated Battery Controls */}
              {import.meta.env.DEV && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    {t("dashboard.testLowBatteryAlert")}:
                  </span>
                  <button
                    onClick={() => {
                      updateTelemetry({ batteryLevel: 15 });
                      addAlert({
                        title: t("tracking.lowBatteryTitle", { percent: 15 }),
                        description: t("tracking.lowBatteryDescription"),
                        severity: "WARNING",
                        locationName: telemetry.lastLocationName,
                        isResolved: false,
                        type: "LOW_BATTERY",
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-bold hover:bg-rose-100 dark:hover:bg-rose-900 transition"
                  >
                    {t("dashboard.setBatteryTo15")}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Network Status & Signal Strength Monitor Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-surface-hover text-accent">
                  {!isOnline ? (
                    <WifiOff className="w-5 h-5 text-rose-500" />
                  ) : (
                    <Wifi className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    {t("dashboard.networkConnectivitySignal")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("dashboard.dataPipelineTelemetry")}
                  </p>
                </div>
              </div>

              <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-2.5 py-1 rounded-full border border-indigo-200 dark:border-indigo-800">
                {isOnline ? t("common.online") : t("common.offline")}
              </span>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 text-xs text-center">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/40">
                  <span className="text-[11px] uppercase font-extrabold text-slate-400">
                    {t("tracking.connection")}
                  </span>
                  <div className="font-black text-slate-900 dark:text-white mt-1">
                    {isOnline ? t("common.online") : t("common.offline")}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs">
                <span className="text-primary font-bold">
                  {t("dashboard.networkStatusListener")}:
                </span>
                <span className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                  <span className={`w-2 h-2 rounded-full ${isOnline ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`}></span>
                  {isOnline ? t("common.online") : t("common.offline")}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
