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
 * Single-elevation structural surface card aligned with DojoFLOW's restrained visual language.
 * Uses crisp 1px warm hairline borders without nested card layers or heavy drop shadows.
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
      className={`flex flex-col rounded-xl border border-[#E7E5E0] bg-[#FFFFFF] ${className}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE6] px-6 py-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#20232B]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-[12.5px] font-medium text-[#7B8190]">
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </header>
      <div className={`${noPadding ? '' : 'p-6'} ${bodyClassName}`}>{children}</div>
    </section>
  );
};
