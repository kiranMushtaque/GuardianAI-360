import React from "react";
import { Shield, ArrowLeft } from "lucide-react";
import { useApp } from "../../context/AppState";
import { useTranslation } from "react-i18next";

interface PrivacyPolicyScreenProps {
  hideBackButton?: boolean;
}

export const PrivacyPolicyScreen: React.FC<PrivacyPolicyScreenProps> = ({ hideBackButton = false }) => {
  const { t } = useTranslation();
  const { setCurrentTab } = useApp();

  return (
    <div className="space-y-6 pb-32 text-slate-300">
      {!hideBackButton && (
        <button 
          onClick={() => setCurrentTab("dashboard")}
          className="flex items-center gap-2 text-accent text-xs font-bold mb-4 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("privacy.backToDashboard")}
        </button>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-surface-hover text-accent rounded-2xl">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-primary">{t("privacy.title")}</h1>
        </div>

        <div className="space-y-6 text-xs leading-relaxed">
          <section>
            <h2 className="font-bold text-primary mb-2">{t("privacy.sections.collectionTitle")}</h2>
            <p>{t("privacy.sections.collection")}</p>
          </section>

          <section>
            <h2 className="font-bold text-primary mb-2">{t("privacy.sections.purposeTitle")}</h2>
            <p>{t("privacy.sections.purpose")}</p>
          </section>

          <section>
            <h2 className="font-bold text-primary mb-2">{t("privacy.sections.storageTitle")}</h2>
            <p>{t("privacy.sections.storage")}</p>
          </section>

          <section>
            <h2 className="font-bold text-primary mb-2">{t("privacy.sections.thirdPartiesTitle")}</h2>
            <p>{t("privacy.sections.thirdParties")}</p>
          </section>

          <section>
            <h2 className="font-bold text-primary mb-2">{t("privacy.sections.retentionTitle")}</h2>
            <p>{t("privacy.sections.retention")}</p>
          </section>

          <section>
            <h2 className="font-bold text-primary mb-2">{t("privacy.sections.minorsTitle")}</h2>
            <p>{t("privacy.sections.minors")}</p>
          </section>
        </div>

        <p className="text-[10px] text-slate-500 mt-8">{t("privacy.lastUpdated")}</p>
      </div>
    </div>
  );
};
