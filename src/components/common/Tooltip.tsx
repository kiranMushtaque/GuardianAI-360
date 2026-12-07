import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface TooltipProps {
  text: string;
  onDismiss: () => void;
  children: React.ReactNode;
}

export const Tooltip: React.FC<TooltipProps> = ({ text, onDismiss, children }) => {
  const [isVisible, setIsVisible] = useState(true);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const dismiss = () => {
      setIsVisible(false);
      onDismissRef.current();
    };

    const timeoutId = window.setTimeout(dismiss, 5500);
    document.addEventListener("pointerdown", dismiss);

    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, []);

  if (!isVisible) return <>{children}</>;

  return (
    <div className="relative inline-block">
      {children}
      <div className="absolute z-[60] bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-surface text-primary text-xs rounded-xl shadow-xl border border-default animate-in fade-in zoom-in">
        <button
          onClick={() => {
            setIsVisible(false);
            onDismiss();
          }}
          className="absolute -top-1 -right-1 p-0.5 bg-surface-hover rounded-full text-primary"
        >
          <X className="w-3 h-3" />
        </button>
        {text}
        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-primary border-b border-r border-default rotate-45" />
      </div>
    </div>
  );
};
