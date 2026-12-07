import React from "react";
import { AlertCircle } from "lucide-react";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ 
  icon = <AlertCircle className="w-10 h-10 text-slate-300" />, 
  title, 
  description, 
  actionText, 
  onAction 
}) => (
  <div className="flex flex-col items-center justify-center p-8 text-center bg-surface border border-default rounded-3xl">
    <div className="mb-4">{icon}</div>
    <h3 className="text-base font-bold text-primary mb-1">{title}</h3>
    <p className="text-xs text-text-muted mb-6 max-w-sm">{description}</p>
    {actionText && onAction && (
      <button
        onClick={onAction}
        className="px-4 py-2 bg-accent hover:bg-accent-hover text-on-accent text-xs font-bold rounded-xl transition"
      >
        {actionText}
      </button>
    )}
  </div>
);
