import React from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom martial arts iconography matching the DojoFLOW reference visual language.
 */

export const StudentsGroupIcon: React.FC<IconProps> = ({
  className = 'h-10 w-10 text-[#B9211D]',
}) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Center leader */}
    <circle cx="24" cy="14" r="5.5" fill="currentColor" />
    <path
      d="M14.5 34.5C14.5 28.4 18.6 24 24 24C29.4 24 33.5 28.4 33.5 34.5V37H14.5V34.5Z"
      fill="currentColor"
    />
    {/* Left student */}
    <circle cx="12" cy="18" r="4" fill="currentColor" opacity="0.88" />
    <path
      d="M5 35C5 30.5 7.9 27 12 27C13.6 27 15 27.6 16.1 28.5C14.1 30.2 13 32.5 13 35.5V37H5V35Z"
      fill="currentColor"
      opacity="0.88"
    />
    {/* Right student */}
    <circle cx="36" cy="18" r="4" fill="currentColor" opacity="0.88" />
    <path
      d="M43 35C43 30.5 40.1 27 36 27C34.4 27 33 27.6 31.9 28.5C33.9 30.2 35 32.5 35 35.5V37H43V35Z"
      fill="currentColor"
      opacity="0.88"
    />
  </svg>
);

export const KarateGiIcon: React.FC<IconProps> = ({
  className = 'h-10 w-10 text-[#B9211D]',
}) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Outer gi jacket silhouette */}
    <path
      d="M16 9L9 14L6 27.5L12.5 29L15 20.5V39H33V20.5L35.5 29L42 27.5L39 14L32 9L24 19L16 9Z"
      fill="currentColor"
    />
    {/* Crisp lapel V-fold cutout */}
    <path
      d="M17.5 10L24 21.5L30.5 10"
      stroke="#FAF8F4"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Obi belt & knot */}
    <rect x="14" y="27.5" width="20" height="3.2" rx="1" fill="#FAF8F4" />
    <path
      d="M24 29L20.5 38M24 29L27.5 38"
      stroke="#FAF8F4"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);

export const CalendarGridIcon: React.FC<IconProps> = ({
  className = 'h-10 w-10 text-[#B9211D]',
}) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="8"
      y="12"
      width="32"
      height="28"
      rx="5"
      stroke="currentColor"
      strokeWidth="3.2"
    />
    <path d="M8 20H40" stroke="currentColor" strokeWidth="3.2" />
    <path
      d="M16 8V15M32 8V15"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <rect x="14" y="25" width="4.5" height="4.5" rx="1" fill="currentColor" />
    <rect x="21.75" y="25" width="4.5" height="4.5" rx="1" fill="currentColor" />
    <rect x="29.5" y="25" width="4.5" height="4.5" rx="1" fill="currentColor" />
    <rect x="14" y="32" width="4.5" height="4.5" rx="1" fill="currentColor" />
    <rect x="21.75" y="32" width="4.5" height="4.5" rx="1" fill="currentColor" />
    <rect x="29.5" y="32" width="4.5" height="4.5" rx="1" fill="currentColor" />
  </svg>
);

export const BlackBeltIcon: React.FC<IconProps> = ({
  className = 'h-10 w-10 text-[#B9211D]',
}) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Horizontal belt strap */}
    <rect x="5" y="14.5" width="38" height="7" rx="3" fill="currentColor" />
    {/* Center knot */}
    <rect
      x="19.5"
      y="13"
      width="9"
      height="10"
      rx="2.5"
      fill="currentColor"
      stroke="#FAF8F4"
      strokeWidth="1.6"
    />
    {/* Hanging belt ends */}
    <path
      d="M21 22.5L13 36.5L18.5 38.5L24 27L29.5 38.5L35 36.5L27 22.5H21Z"
      fill="currentColor"
    />
  </svg>
);

/**
 * Compact outline/solid belt glyph for sidebar and event badges.
 */
export const BeltMiniIcon: React.FC<IconProps> = ({
  className = 'h-[18px] w-[18px]',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M3 8.5H21V12H3V8.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <rect
      x="9.5"
      y="7.5"
      width="5"
      height="5.5"
      rx="1"
      fill="currentColor"
    />
    <path
      d="M10.5 13L7 19.5M13.5 13L17 19.5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Signature vermilion calligraphy brush-stroke swish anchoring the bottom-left
 * corner of each KPI card, reproducing the approved dashboard reference.
 */
export const KpiBrushSwish: React.FC = () => (
  <svg
    viewBox="0 0 220 18"
    fill="none"
    preserveAspectRatio="none"
    xmlns="http://www.w3.org/2000/svg"
    className="pointer-events-none absolute bottom-0 left-0 h-[11px] w-[78%]"
    aria-hidden="true"
  >
    <path
      d="M0 10C18 11.5 42 13.8 78 15.2C118 16.7 166 17.4 218 17.8H0V10Z"
      fill="#B9211D"
    />
    <path
      d="M0 7.5C22 10.2 50 12.6 88 14.3C124 15.9 162 16.9 206 17.4H0V7.5Z"
      fill="#8E1512"
      fillOpacity="0.45"
    />
  </svg>
);
