import React, { useState } from "react";
import ReactDOM from "react-dom";
import { HelpCircle, X } from "lucide-react";
import { useTranslation } from "react-i18next";

interface HelpIconProps {
  title: string;
  content: string;
}

export const HelpIcon: React.FC<HelpIconProps> = ({ title, content }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-text-muted hover:text-accent transition"
        title={t("common.help")}
      >
        <HelpCircle className="w-5 h-5" />
      </button>

      {isOpen &&
        ReactDOM.createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-primary/40 backdrop-blur-sm animate-in fade-in"
            onClick={() => setIsOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="bg-surface border border-default rounded-3xl p-6 shadow-2xl max-w-sm w-full max-h-[calc(100dvh-2rem)] overflow-y-auto relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setIsOpen(false)}
                className="absolute top-4 right-4 p-1 text-text-muted hover:text-primary"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-bold text-primary mb-2 pe-8">{title}</h3>
              <p className="text-xs text-text-muted leading-relaxed">{content}</p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
