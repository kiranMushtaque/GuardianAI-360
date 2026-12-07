import React from "react";
import { X, Shield } from "lucide-react";
import { useApp } from "../../context/AppState";
import { PrivacyPolicyScreen } from "../legal/PrivacyPolicyScreen";

export const PrivacyModal: React.FC = () => {
  const { isPrivacyModalOpen, setIsPrivacyModalOpen } = useApp();

  if (!isPrivacyModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-lg animate-in fade-in">
      <div className="relative w-full max-w-lg bg-surface border border-default rounded-3xl shadow-2xl overflow-hidden p-6 text-primary max-h-[80vh] overflow-y-auto">
        
        {/* Close Button */}
        <button
          onClick={() => setIsPrivacyModalOpen(false)}
          className="absolute top-4 right-4 p-2 text-muted hover:text-primary bg-surface-hover rounded-full transition"
        >
          <X className="w-5 h-5" />
        </button>

        <PrivacyPolicyScreen hideBackButton={true} />
      </div>
    </div>
  );
};
