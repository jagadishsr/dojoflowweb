import React from 'react';

interface EnsoMarkProps {
  className?: string;
  strokeColor?: string;
  accentColor?: string;
  showAccentDot?: boolean;
}

/**
 * Restrained hand-crafted Ensō (circular zen brushwork) SVG motif.
 * Designed as an organic open sumi stroke with natural pressure taper—used
 * sparingly as an architectural focal accent on the Login canvas, Dashboard
 * welcome header, Auth loading screen, and Empty States.
 */
export const EnsoMark: React.FC<EnsoMarkProps> = ({
  className = 'h-16 w-16',
  strokeColor = '#171614',
  accentColor = '#B92922',
  showAccentDot = false,
}) => {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Primary organic tapered brushstroke arc */}
      <path
        d="M89.5 28.8C81.2 19.8 68.7 15.2 55.2 16.5C32.4 18.7 15.5 38.8 16.9 62.1C18.3 85.8 38.4 103.8 62.2 103.2C83.1 102.7 100.3 87.6 103.2 67.3C104.7 56.8 102.3 46.2 97.1 38.2"
        stroke={strokeColor}
        strokeWidth="6.4"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
      {/* Subtle dry-brush inner fiber texture stroke */}
      <path
        d="M84.4 25.4C75.5 19.3 63.8 17.2 52.3 19.8C32.8 24.1 19.8 42.9 21.8 63.3C23.7 82.8 40.5 98.4 60.4 98.7C77.8 98.9 93.4 87.2 98.1 70.6"
        stroke={strokeColor}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeOpacity="0.34"
        strokeDasharray="18 5 34 4 24 6"
      />
      {/* Optional quiet hanko vermilion anchor seal */}
      {showAccentDot && (
        <rect
          x="87"
          y="78"
          width="8.5"
          height="8.5"
          rx="1.5"
          fill={accentColor}
          fillOpacity="0.92"
        />
      )}
    </svg>
  );
};
