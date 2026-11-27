/**
 * DojoFLOW Web — Universal Design System Tokens & Reusable Control Styles
 * Concept: Japanese Zen × Traditional Karate × Contemporary Precision
 *
 * Palette Discipline (60-30-10):
 * - 60% Washi Paper (#F4F1EA) & Pure Ivory Sheet (#FFFFFF)
 * - 30% Sumi Charcoal (#171614), Warm Stone (#534F49 / #787268), Hinoki Wood (#C8B598)
 * - 10% Japanese Vermilion Shu-iro (#B92922) & Deep Indigo Ai-iro (#1E3251)
 */

export const DOJOFLOW_COLORS = {
  // Primary Japanese Vermilion (Shu-iro)
  vermilion: '#B92922',
  vermilionDeep: '#911E19',
  vermilionSubtle: '#FBF1EF',
  vermilionBorder: '#EBC4BF',

  // Deep Indigo (Ai-iro)
  indigo: '#1E3251',
  indigoDeep: '#15243B',
  indigoSubtle: '#EEF2F7',

  // Sumi Charcoal / Ink Black
  sumi: '#171614',
  sumiElevated: '#23211E',
  sumiSoft: '#2E2B27',

  // Warm Ivory / Washi Paper & Hinoki Wood Neutrals
  washi: '#F4F1EA',
  washiSoft: '#FAF8F4',
  surface: '#FFFFFF',
  surfaceSubtle: '#FAF8F4',
  hinoki: '#C8B598',
  hinokiSubtle: '#F2ECE1',
  borderHairline: '#E6E0D5',
  borderStrong: '#CFC7B8',

  // Typography Ink Hierarchy
  inkPrimary: '#171614',
  inkSecondary: '#534F49',
  inkTertiary: '#787268',

  // Semantic Status Tokens (always paired with explicit text labels)
  statusPositive: '#1F6B48',
  statusPositiveSubtle: '#EDF6F1',
  statusWarning: '#A55A10',
  statusWarningSubtle: '#FDF6EB',
  statusAlert: '#B92922',

  // Backward-compatible token aliases
  crimson: '#B92922',
  crimsonDeep: '#911E19',
  crimsonSubtle: '#FBF1EF',
  charcoal: '#171614',
  charcoalElevated: '#23211E',
  charcoalMuted: '#534F49',
  canvas: '#F4F1EA',
} as const;

export const DOJOFLOW_TYPOGRAPHY = {
  displayFamily: '"Shippori Mincho", Georgia, serif',
  sansFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  monoFamily: '"IBM Plex Mono", ui-monospace, monospace',
} as const;

/**
 * Shared Form Control & Button Class Tokens
 * Imported across all modules, slide-over drawers, and confirmation modals
 * so every workflow adheres strictly to the universal DojoFLOW design system.
 */
export const FORM_INPUT_CLASS =
  'mt-1.5 h-10 w-full rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 text-[14px] text-[#171614] placeholder:text-[#8E877D] focus:border-[#171614] focus:outline-none disabled:bg-[#F4F1EA] disabled:text-[#787268]';

export const FORM_INPUT_ERROR_CLASS =
  'mt-1.5 h-10 w-full rounded-md border border-[#B92922] bg-[#FFFFFF] px-3.5 text-[14px] text-[#171614] placeholder:text-[#8E877D] focus:border-[#911E19] focus:outline-none disabled:bg-[#F4F1EA]';

export const FORM_TEXTAREA_CLASS =
  'mt-1.5 w-full rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 py-2.5 text-[14px] leading-relaxed text-[#171614] placeholder:text-[#8E877D] focus:border-[#171614] focus:outline-none disabled:bg-[#F4F1EA] disabled:text-[#787268]';

export const FORM_TEXTAREA_ERROR_CLASS =
  'mt-1.5 w-full rounded-md border border-[#B92922] bg-[#FFFFFF] px-3.5 py-2.5 text-[14px] leading-relaxed text-[#171614] placeholder:text-[#8E877D] focus:border-[#911E19] focus:outline-none disabled:bg-[#F4F1EA]';

export const FORM_LABEL_CLASS =
  'block text-[13px] font-semibold text-[#534F49]';

export const FORM_SECTION_HEADING_CLASS =
  'font-display text-[15px] font-bold tracking-[-0.01em] text-[#171614]';

export const FORM_CHIP_ACTIVE_CLASS =
  'border-[#B92922] bg-[#FBF1EF] text-[#911E19] font-semibold';

export const FORM_CHIP_IDLE_CLASS =
  'border-[#E6E0D5] bg-[#FFFFFF] text-[#534F49] hover:border-[#171614] hover:text-[#171614]';

export const BTN_PRIMARY_CLASS =
  'inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#B92922] px-4 text-[13.5px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0';

export const BTN_SUMI_CLASS =
  'inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#171614] px-4 text-[13.5px] font-semibold text-white hover:bg-[#2E2B27] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0';

export const BTN_SECONDARY_CLASS =
  'inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13.5px] font-semibold text-[#171614] hover:border-[#171614] hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0';

/**
 * Traditional karate obi (belt) color palette — tuned for calm natural saturation
 * against warm washi ivory and sumi ink surfaces.
 */
export const BELT_HEX_MAP: Record<string, { bar: string; border?: string }> = {
  White: { bar: '#F4F1EA', border: '#C8B598' },
  Yellow: { bar: '#C99B26' },
  Orange: { bar: '#C8641E' },
  Green: { bar: '#1F6B48' },
  Blue: { bar: '#1E4E8C' },
  Purple: { bar: '#5E3B7B' },
  Brown: { bar: '#643F29' },
  Black: { bar: '#171614' },
};
