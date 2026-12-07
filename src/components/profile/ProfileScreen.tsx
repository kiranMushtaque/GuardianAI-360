import { normalizePhone } from "../../utils/phone";
import React, { useState } from "react";
import {
  User,
  ShieldCheck,
  QrCode,
  Heart,
  Key,
  Users,
  Edit3,
  CheckCircle2,
  Lock,
  Copy,
  Settings,
  Plus,
  Radio,
  Battery,
  Navigation,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Play,
  Check,
  ShieldAlert,
  ArrowRight,
  UserX,
  Eye,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { SettingsScreen } from "../settings/SettingsScreen";
import { LinkedFamilyMember } from "../../types";
import { EmptyState } from "../common/EmptyState";
import { formatLastSeen, formatUserName } from "../../utils/geo";
import { useTranslation } from "react-i18next";
import { authedFetch } from "../../utils/authedFetch";

export const ProfileScreen: React.FC = () => {
  const { t } = useTranslation();
  const {
    userProfile,
    updateProfile,
    setCurrentTab,
    linkedWatchingUids,
    linkedWatchingProfiles,
    watchers,
    refreshWatchers,
    linkFamilyMember,
    unlinkMember,
    simulateMemberMovement,
    pingMemberLocation,
    verifyPairingCodeExists,
  } = useApp();

  const [activeTab, setActiveTab] = useState<"profile" | "settings">("profile");
  const [isEditing, setIsEditing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Guardian link form states (new one-directional: I am watching someone)
  const [linkInput, setLinkInput] = useState("");
  const [isLinkLoading, setIsLinkLoading] = useState(false);
  const [linkSuccessMsg, setLinkSuccessMsg] = useState<string | null>(null);
  const [linkErrorMsg, setLinkErrorMsg] = useState<string | null>(null);

  // Profile Form states
  const [name, setName] = useState(userProfile.name);
  const [phone, setPhone] = useState(userProfile.phone);
  const [phoneError, setPhoneError] = useState("");
  const [fallbackCode, setFallbackCode] = useState<string | null>(null);

  // Auto-verify pairing code on mount
  React.useEffect(() => {
    try {
      if (userProfile.id && userProfile.name && userProfile.pairingCode) {
        verifyPairingCodeExists(
          userProfile.id,
          userProfile.name,
          userProfile.pairingCode,
        );
      }
    } catch (e) {
      console.error("Error running verifyPairingCodeExists on mount:", e);
    }
  }, [
    userProfile.id,
    userProfile.name,
    userProfile.pairingCode,
    verifyPairingCodeExists,
  ]);

  // Fallback pairing code generation if API does not resolve within 3 seconds
  React.useEffect(() => {
    const hasValidCode = Boolean(
      userProfile.pairingCode &&
      userProfile.pairingCode.toUpperCase() !== "GA360-DEFAULT",
    );
    if (!hasValidCode) {
      const timer = setTimeout(() => {
        const randomDigits = Math.floor(1000 + Math.random() * 9000);
        const code = `GA360-${randomDigits}`;
        setFallbackCode(code);
        updateProfile({ pairingCode: code });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [userProfile.pairingCode, updateProfile]);

  const activePairingCode =
    userProfile.pairingCode &&
    userProfile.pairingCode.toUpperCase() !== "GA360-DEFAULT"
      ? userProfile.pairingCode
      : fallbackCode;

  const isCodeGenerating = !activePairingCode;

  // Split the code so the fixed prefix can be shown muted and the unique part strong.
  const codeDashIndex = activePairingCode ? activePairingCode.indexOf("-") : -1;
  const codePrefix =
    activePairingCode && codeDashIndex >= 0
      ? activePairingCode.slice(0, codeDashIndex + 1)
      : "";
  const codeUnique = activePairingCode
    ? codeDashIndex >= 0
      ? activePairingCode.slice(codeDashIndex + 1)
      : activePairingCode
    : "";

  const handleCopyCode = () => {
    if (isCodeGenerating || !activePairingCode) return;
    try {
      if (userProfile.id && userProfile.name) {
        verifyPairingCodeExists(
          userProfile.id,
          userProfile.name,
          activePairingCode,
        );
      }
      navigator.clipboard.writeText(activePairingCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (e) {
      console.error("Error running verifyPairingCodeExists on copy:", e);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone) {
      setPhoneError(t("authErrors.invalidPhone", { defaultValue: "Enter a valid mobile number, for example 03XX XXXXXXX (11 digits)." }));
      return;
    }
    setPhoneError("");
    updateProfile({ name, phone: cleanPhone });
    setIsEditing(false);
  };

  /** Guardian Link — one-directional: I enter the Child's code to watch them */
  const handleLinkFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInput.trim()) return;

    setIsLinkLoading(true);
    setLinkErrorMsg(null);
    setLinkSuccessMsg(null);

    const result = await linkFamilyMember(linkInput);
    setIsLinkLoading(false);

    if (result.success) {
      setLinkSuccessMsg(result.message);
      setLinkInput("");
      setTimeout(() => setLinkSuccessMsg(null), 6000);
    } else {
      setLinkErrorMsg(result.message);
      setTimeout(() => setLinkErrorMsg(null), 5000);
    }
  };

  const handleTrackMember = (member: LinkedFamilyMember) => {
    setCurrentTab("tracking");
  };

  return (
    <div className="space-y-6 pb-32">
      {/* Sub-navigation Tabs */}
      <div className="flex bg-surface border border-default p-1.5 rounded-2xl max-w-sm mx-auto shadow-md">
        <button
          onClick={() => setActiveTab("profile")}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 ${
            activeTab === "profile"
              ? "bg-accent/10 text-accent shadow-sm border border-accent/40"
              : "text-slate-500 hover:text-primary"
          }`}
        >
          <User className="w-4 h-4 text-accent" />
          <span>{t("profile.userProfile")}</span>
        </button>

        <button
          onClick={() => setActiveTab("settings")}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 ${
            activeTab === "settings"
              ? "bg-accent/10 text-accent shadow-sm border border-accent/40"
              : "text-slate-500 hover:text-primary"
          }`}
        >
          <Settings className="w-4 h-4 text-accent" />
          <span>{t("profile.appSettings")}</span>
        </button>
      </div>

      {activeTab === "settings" ? (
        <SettingsScreen />
      ) : (
        /* PROFILE CONTENT */
        <div className="space-y-6">
          {/* User Card */}
          <div className="bg-surface border border-default rounded-3xl p-6 shadow-sm relative overflow-hidden text-primary">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <div className="w-16 h-16 rounded-2xl bg-accent flex items-center justify-center font-black text-2xl text-on-accent shadow-lg shadow-accent/30">
                  {userProfile.name.charAt(0)}
                </div>

                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-xl font-extrabold text-primary">
                      {formatUserName(userProfile.name)}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-surface-hover text-accent border border-accent/40">
                      {t(
                        `auth.roles.${userProfile.role === "Family Member" ? "familyMember" : userProfile.role.toLowerCase()}`,
                        { defaultValue: userProfile.role },
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-0.5">
                    <span dir="ltr">{userProfile.email}</span>
                  </p>
                  <p className="text-xs font-mono text-slate-600 mt-0.5">
                    <span dir="ltr">{userProfile.phone}</span>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsEditing(!isEditing)}
                className="px-4 py-2 text-xs font-bold text-accent bg-accent/10 hover:bg-accent/20 border border-accent/30 rounded-xl transition flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-accent" />
                <span>
                  {isEditing
                    ? t("profile.cancelEdit")
                    : t("profile.editProfile")}
                </span>
              </button>
            </div>

            {/* Edit Profile Form */}
            {isEditing && (
              <form
                onSubmit={handleSaveProfile}
                className="mt-6 pt-6 border-t border-default space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-text-muted mb-1">
                      {t("profile.fullName")}
                    </label>
                    <input
                      type="text"
                      dir="auto"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-start bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-text-muted mb-1">
                      {t("profile.phoneNumber")}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => { setPhone(e.target.value); setPhoneError(""); }}
                      className="w-full px-3.5 py-2.5 text-left bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-accent"
                    />
                    {phoneError && (
                      <p dir="auto" className="text-[11px] text-red-600 dark:text-red-400 mt-1">{phoneError}</p>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-bold text-on-accent bg-accent hover:bg-accent-hover rounded-xl shadow transition"
                >
                  {t("profile.saveChanges")}
                </button>
              </form>
            )}
          </div>

          {/* ── GUARDIAN ACCOUNT LINKING CARD (one-directional: Parent watches Child) ── */}
          <div className="bg-surface border border-emerald-500/30 rounded-3xl p-6 shadow-sm text-primary relative overflow-hidden">
            {/* Header */}
            <div className="flex items-center space-x-3 mb-1">
              <div className="p-2.5 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-primary tracking-tight">
                  {t("profile.linkFamilyMember")}
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  {t("profile.linkDescription")}
                </p>
                <p className="text-[11px] text-text-muted/80 mt-1 italic">
                  {t("profile.linkNote")}
                </p>
              </div>
            </div>

            {/* Success / Error feedback */}
            {linkSuccessMsg && (
              <div className="mt-4 p-3.5 rounded-xl bg-emerald-950/70 border border-emerald-600/60 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{linkSuccessMsg}</span>
              </div>
            )}
            {linkErrorMsg && (
              <div className="mt-4 p-3.5 rounded-xl bg-red-950/70 border border-red-600/60 text-red-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{linkErrorMsg}</span>
              </div>
            )}

            {/* Input form */}
            <form
              onSubmit={handleLinkFamilyMember}
              className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-end"
            >
              <div className="flex-1 min-w-0">
                <label className="block text-[11px] font-bold text-primary mb-1 uppercase tracking-wider">
                  {t("profile.theirPairingCode")}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  placeholder={t("profile.pairingPlaceholder")}
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value.toUpperCase())}
                  className="w-full px-4 py-3 text-left bg-surface border border-default rounded-xl text-sm font-mono font-bold text-primary focus:outline-none focus:border-accent uppercase tracking-wider placeholder:normal-case placeholder:font-sans placeholder-text-muted"
                />
              </div>
              <button
                type="submit"
                disabled={isLinkLoading || !linkInput.trim()}
                className="px-5 py-3 text-xs font-bold text-on-accent bg-accent hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-lg shadow-accent/40 transition flex items-center justify-center gap-2 whitespace-nowrap w-full sm:w-auto"
              >
                {isLinkLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />{" "}
                    {t("profile.linking")}
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />{" "}
                    {t("profile.linkAccount")}
                  </>
                )}
              </button>
            </form>

            {/* Watching list */}
            {linkedWatchingUids.length > 0 ? (
              <div className="mt-5 pt-4 border-t border-emerald-500/20">
                <p className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 animate-pulse" />
                  {t("profile.currentlyWatching", {
                    count: linkedWatchingUids.length,
                  })}
                </p>
                <div className="space-y-2">
                  {linkedWatchingProfiles.length > 0
                    ? linkedWatchingProfiles.map((profile) => {
                        const lastSeenVal = profile.lastTelemetry?.lastSeen;
                        const battVal = profile.lastTelemetry?.batteryLevel;
                        const formatted = formatLastSeen(
                          lastSeenVal,
                          battVal,
                          (key, count) =>
                            t(key, count === undefined ? undefined : { count }),
                        );
                        return (
                          <div
                            key={profile.id}
                            className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-emerald-500/20 rounded-xl px-4 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-emerald-900/60 border border-emerald-500/40 flex items-center justify-center text-emerald-300 text-xs font-bold">
                                {profile.name?.charAt(0) || "?"}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-on-surface">
                                  {formatUserName(profile.name)}
                                </p>
                                <p className="text-[11px] text-muted">
                                  {t(
                                    `auth.roles.${profile.role === "Family Member" ? "familyMember" : profile.role.toLowerCase()}`,
                                    { defaultValue: profile.role },
                                  )}{" "}
                                  · {t("dashboard.battery")}:{" "}
                                  <bdi dir="auto" className="whitespace-nowrap">
                                    {formatted.displayBattery}
                                  </bdi>
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${formatted.isLive ? "bg-emerald-900/60 text-emerald-300 border-emerald-600/30" : "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700"}`}
                              >
                                {formatted.label}
                              </span>
                              <button
                                onClick={() =>
                                  unlinkMember(profile.id, "iWatch")
                                }
                                className="p-1.5 rounded-full bg-surface-hover text-muted hover:text-emergency hover:bg-muted transition"
                                title={t("profile.unlinkMember")}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    : linkedWatchingUids.map((uid) => (
                        <div
                          key={uid}
                          className="flex items-center gap-3 bg-surface border border-emerald-500/20 rounded-xl px-4 py-3"
                        >
                          <div className="w-8 h-8 rounded-full bg-emerald-900/60 border border-emerald-500/40 flex items-center justify-center text-emerald-300 text-xs font-bold">
                            ?
                          </div>
                          <div>
                            <p className="text-xs font-bold text-on-surface font-mono">
                              {uid.substring(0, 16)}…
                            </p>
                            <p className="text-[11px] text-muted">
                              {t("profile.profileLoading")}
                            </p>
                          </div>
                        </div>
                      ))}
                </div>
              </div>
            ) : (
              <div className="mt-5">
                <EmptyState
                  icon={<UserX className="w-10 h-10 text-emerald-500/30" />}
                  title={t("profile.noMembers")}
                  description={t("profile.noMembersDescription")}
                />
              </div>
            )}

            <p className="mt-4 text-[10px] text-muted flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              {t("profile.oneDirectional")}
            </p>
          </div>

          {/* ── WHO CAN SEE MY LOCATION & SOS ALERTS (Watchers) ── */}
          <div className="bg-surface border border-indigo-500/30 rounded-3xl p-6 shadow-sm text-primary relative overflow-hidden">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-primary tracking-tight">
                  {t("profile.whoCanSeeMyLocation")}
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  {t("profile.watchersDescription")}
                </p>
              </div>
            </div>

            {watchers.length > 0 ? (
              <div className="space-y-2">
                {watchers.map((watcher) => (
                  <div
                    key={watcher.uid}
                    className="flex items-center justify-between bg-surface border border-indigo-500/20 rounded-xl px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-900/60 border border-indigo-500/40 flex items-center justify-center text-indigo-300 text-xs font-bold">
                        {watcher.name ? watcher.name.charAt(0) : "F"}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-on-surface">
                          {watcher.name
                            ? formatUserName(watcher.name)
                            : t("tracking.familyMember")}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        if (window.confirm(t("profile.removeWatcherConfirm"))) {
                          const res = await unlinkMember(
                            watcher.uid,
                            "watchesMe",
                          );
                          if (res.success) {
                            // Handled by unlinkMember
                          }
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-red-950/40 border border-red-500/30 text-red-400 hover:bg-red-900/60 text-xs font-bold transition flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t("profile.removeWatcher")}</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center text-center gap-2 py-3">
                <div className="w-14 h-14 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-500 dark:text-indigo-300 flex items-center justify-center">
                  <Eye className="w-6 h-6" />
                </div>
                <div className="text-xs text-text-muted italic">
                  {t("profile.noWatchers")}
                </div>
              </div>
            )}
          </div>

          {/* Device Pairing Code Card */}
          <div className="bg-surface border border-default rounded-3xl p-6 shadow-sm flex flex-col text-primary">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="p-2 rounded-xl bg-surface-hover text-accent border border-default">
                  <Key className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-on-surface">
                  {t("profile.devicePairingCode")}
                </h3>
                <Lock
                  className="w-3.5 h-3.5 text-emerald-500 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <p className="text-xs text-muted">
                {t("profile.pairingDescription")}
              </p>

              <div className="my-4 p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between gap-3 overflow-hidden">
                <span className="text-lg sm:text-2xl font-mono font-black tracking-widest min-w-0 break-all">
                  {isCodeGenerating ? (
                    <span className="text-muted">
                      {t("profile.generatingCode")}
                    </span>
                  ) : (
                    <span dir="ltr">
                      <span className="text-emerald-700/60 dark:text-emerald-300/50">
                        {codePrefix}
                      </span>
                      <span className="text-primary">{codeUnique}</span>
                    </span>
                  )}
                </span>

                <button
                  onClick={handleCopyCode}
                  disabled={isCodeGenerating}
                  className={`shrink-0 px-3 py-1.5 text-xs font-semibold rounded-lg bg-surface-hover dark:bg-slate-700 hover:bg-surface dark:hover:bg-slate-600 border border-default dark:border-slate-600 text-muted dark:text-slate-100 hover:text-on-surface transition flex items-center gap-1.5 ${isCodeGenerating ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  {copiedCode ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400">
                        {t("profile.copied")}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-accent" />
                      <span>{t("profile.copy")}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="text-[11px] flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span className="min-w-0 break-words">
                {t("profile.pairingSecurity")}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
