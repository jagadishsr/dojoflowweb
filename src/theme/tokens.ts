/**
 * DojoFLOW Web — Design Tokens
 * Part of the CYBEUS FLOW APPS family.
 * Centralized colour, elevation, and belt-rank token definitions aligned
 * with the DojoFLOW Android visual identity.
 */

export const DOJOFLOW_COLORS = {
  crimson: '#C9212B',
  crimsonDeep: '#971923',
  crimsonSubtle: '#FDF3F3',
  charcoal: '#20232B',
  charcoalElevated: '#2A2E38',
  charcoalMuted: '#4E5463',
  canvas: '#F7F6F3',
  surface: '#FFFFFF',
  surfaceSubtle: '#FBFBF9',
  borderHairline: '#E7E5E0',
  borderStrong: '#D6D3CC',
  inkPrimary: '#20232B',
  inkSecondary: '#555B6A',
  inkTertiary: '#7B8190',
  statusPositive: '#1F7A4D',
  statusWarning: '#B46312',
  statusAlert: '#C9212B',
} as const;

export const BELT_HEX_MAP: Record<string, { bar: string; border?: string }> = {
  White: { bar: '#F4F3EF', border: '#CFCBC2' },
  Yellow: { bar: '#D4A72C' },
  Orange: { bar: '#D97224' },
  Green: { bar: '#2B7A4B' },
  Blue: { bar: '#265D9C' },
  Purple: { bar: '#6B448C' },
  Brown: { bar: '#6E4731' },
  Black: { bar: '#20232B' },
};
