import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

/**
 * Architectural segmented filter control.
 * Warm washi trough with crisp ivory active tab and Sumi ink focus.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-md border border-[#E6E0D5] bg-[#F4F1EA] p-1"
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.value)}
            className={`whitespace-nowrap shrink-0 rounded-[4px] px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
              isActive
                ? 'bg-[#FFFFFF] text-[#171614] shadow-[0_1px_2px_rgba(23,22,20,0.08)]'
                : 'text-[#534F49] hover:text-[#171614]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
