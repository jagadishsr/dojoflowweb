import React from 'react';

interface DojoFlowLogoProps {
  variant?: 'dark' | 'light';
  showWebQualifier?: boolean;
}

export const DojoFlowLogo: React.FC<DojoFlowLogoProps> = ({
  variant = 'dark',
  showWebQualifier = false,
}) => {
  const isDarkSurface = variant === 'dark';

  return (
    <div className="flex items-center gap-3 select-none">
      {/* Architectural Hanko-inspired geometric emblem */}
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#C9212B]"
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Traditional torii-inspired top beam and flowing martial movement arc */}
          <path
            d="M4 6.5H20"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M6.5 10.5H17.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeOpacity="0.88"
          />
          <path
            d="M8.5 10.5V18.5"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M15.5 10.5V14.2C15.5 16.5 13.7 18.2 11.4 18.5"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="min-w-0 leading-none">
        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span
            className={`text-[17px] font-bold tracking-[-0.02em] ${
              isDarkSurface ? 'text-white' : 'text-[#20232B]'
            }`}
          >
            Dojo<span className="font-extrabold text-[#C9212B]">FLOW</span>
          </span>
          {showWebQualifier && (
            <span
              className={`text-[11px] font-semibold tracking-[0.04em] ${
                isDarkSurface ? 'text-white/55' : 'text-[#7B8190]'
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
