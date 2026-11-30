import React from 'react';

export const KaratePromoCard: React.FC = () => {
  return (
    <aside
      aria-label="Karate philosophy: Discipline Builds Character"
      className="relative h-full min-h-[248px] overflow-hidden rounded-2xl bg-[#191918] shadow-[0_8px_24px_rgba(24,20,16,0.14)]"
    >
      {/* Monochrome ink-wash karate master artwork */}
      <img
        src="/src/assets/images/dojoflow_karate_promo_1796017547217.jpg"
        alt="Karate master in white gi and black belt"
        className="h-full w-full object-cover object-center"
      />

      {/* Subtle left dark ink gradient for crisp typography legibility */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111110]/70 via-[#111110]/20 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#111110]/80 via-[#111110]/30 to-transparent"
        aria-hidden="true"
      />

      {/* Top-Left Vertical Japanese Kanji Calligraphy: 空手 (Karate) */}
      <div
        className="pointer-events-none absolute left-5 top-4 flex flex-col items-center select-none"
        aria-hidden="true"
      >
        <span className="font-display text-[44px] font-bold leading-[1.06] text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">
          空
        </span>
        <span className="font-display text-[44px] font-bold leading-[1.06] text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">
          手
        </span>
      </div>

      {/* Bottom-Left Motto */}
      <div className="absolute bottom-5 left-5 right-5 z-10">
        <p className="text-[18px] font-extrabold leading-[1.18] tracking-[-0.015em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
          Discipline
          <br />
          Builds
          <br />
          Character
        </p>
      </div>
    </aside>
  );
};
