import React from 'react';

interface DojoFlowLogoProps {
  variant?: 'dark' | 'light';
  showWebQualifier?: boolean;
}

/**
 * DojoFLOW Architectural Hanko Seal & Wordmark.
 * Combines a traditional vermilion hanko-proportioned seal emblem with
 * Shippori Mincho editorial typography and crisp geometric precision.
 */
export const DojoFlowLogo: React.FC<DojoFlowLogoProps> = ({
  variant = 'dark',
  showWebQualifier = false,
}) => {
  const isDarkSurface = variant === 'dark';

  return (
    <div className="flex items-center gap-3 select-none">
      {/* Vermilion Hanko Seal Mark */}
      <div
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-[#B92922] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)]"
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Traditional torii top beam & flowing martial line */}
          <path
            d="M3.75 6.5H20.25"
            stroke="#FAF8F4"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M6.5 10.5H17.5"
            stroke="#FAF8F4"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeOpacity="0.86"
          />
          <path
            d="M8.5 10.5V18.5"
            stroke="#FAF8F4"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M15.5 10.5V14.2C15.5 16.5 13.7 18.2 11.4 18.5"
            stroke="#FAF8F4"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="min-w-0 leading-none">
        <div className="flex items-baseline gap-2 whitespace-nowrap">
          <span
            className={`font-display text-[19px] font-bold tracking-[-0.02em] ${
              isDarkSurface ? 'text-[#FAF8F4]' : 'text-[#171614]'
            }`}
          >
            Dojo
            <span className="font-sans text-[15.5px] font-bold tracking-[0.04em] text-[#B92922]">
              FLOW
            </span>
          </span>
          {showWebQualifier && (
            <span
              className={`text-[11px] font-medium tracking-[0.06em] ${
                isDarkSurface ? 'text-[#C8B598]/70' : 'text-[#787268]'
              }`}
            >
              Web
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
