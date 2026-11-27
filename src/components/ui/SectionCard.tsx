import React from 'react';

interface SectionCardProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  noPadding?: boolean;
}

/**
 * Single-elevation architectural washi sheet container.
 * Uses crisp 1px shoji-inspired hairlines, generous whitespace, and Shippori Mincho
 * headings without nested boxes or heavy SaaS drop shadows.
 */
export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
  noPadding = false,
}) => {
  return (
    <section
      className={`flex flex-col rounded-lg border border-[#E6E0D5] bg-[#FFFFFF] ${className}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDE8DE] px-6 py-5 sm:px-7">
        <div className="min-w-0">
          <h2 className="font-display text-[18px] font-bold leading-snug tracking-[-0.015em] text-[#171614]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-[13px] font-normal text-[#787268]">
              {subtitle}
            </p>
          )}
        </div>
        {action && (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {action}
          </div>
        )}
      </header>
      <div className={`${noPadding ? '' : 'p-6 sm:p-7'} ${bodyClassName}`}>
        {children}
      </div>
    </section>
  );
};
