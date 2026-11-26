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
      className="inline-flex items-center rounded-lg border border-[#E7E5E0] bg-[#F7F6F3] p-0.5"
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
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
              isActive
                ? 'bg-[#FFFFFF] text-[#20232B] shadow-[0_1px_2px_rgba(32,35,43,0.06)]'
                : 'text-[#555B6A] hover:text-[#20232B]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
