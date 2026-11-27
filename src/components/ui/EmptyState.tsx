import React from 'react';
import { EnsoMark } from './EnsoMark';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Calm Zen empty state with restrained Ensō ink mark, generous breathing room,
 * and clear recovery action.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <EnsoMark
        className="h-12 w-12 opacity-30"
        strokeColor="#787268"
        accentColor="#B92922"
        showAccentDot
      />
      <p className="mt-4 font-display text-[17px] font-bold text-[#171614]">
        {title}
      </p>
      <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-[#787268]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex h-10 items-center justify-center rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#171614] hover:border-[#171614] hover:bg-[#FAF8F4] transition-colors cursor-pointer whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
