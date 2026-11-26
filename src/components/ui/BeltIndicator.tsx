import React from 'react';
import { BELT_HEX_MAP } from '../../theme/tokens';

interface BeltIndicatorProps {
  beltColor: string;
  rankLabel: string;
}

/**
 * Unboxed belt-rank display using a restrained horizontal obi bar and clean typography.
 */
export const BeltIndicator: React.FC<BeltIndicatorProps> = ({ beltColor, rankLabel }) => {
  const palette = BELT_HEX_MAP[beltColor] ?? { bar: '#20232B' };

  return (
    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#20232B]">
      <span
        aria-hidden="true"
        className="inline-block h-[4px] w-4 shrink-0 rounded-[1px]"
        style={{
          backgroundColor: palette.bar,
          boxShadow: palette.border ? `inset 0 0 0 1px ${palette.border}` : undefined,
        }}
      />
      <span>{rankLabel}</span>
    </span>
  );
};
