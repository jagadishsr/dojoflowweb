import React from 'react';
import { BELT_HEX_MAP } from '../../theme/tokens';

interface BeltIndicatorProps {
  beltColor: string;
  rankLabel: string;
}

/**
 * Unboxed karate obi (belt) rank indicator using crisp woven proportions
 * and refined typography without pill clutter.
 */
export const BeltIndicator: React.FC<BeltIndicatorProps> = ({
  beltColor,
  rankLabel,
}) => {
  const palette = BELT_HEX_MAP[beltColor] ?? { bar: '#171614' };

  return (
    <span className="inline-flex items-center gap-2.5 text-[13.5px] font-medium text-[#171614]">
      <span
        aria-hidden="true"
        className="inline-block h-[5px] w-5 shrink-0 rounded-[1px]"
        style={{
          backgroundColor: palette.bar,
          boxShadow: palette.border
            ? `inset 0 0 0 1px ${palette.border}`
            : undefined,
        }}
      />
      <span>{rankLabel}</span>
    </span>
  );
};
