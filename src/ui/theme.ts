import type { ChipColour } from '../table/chips';

/** REQ-067.4 brand palette; styles.css copies felt and rail (kept in sync by a test). */
export const BRAND = {
  felt: '#2F6B4F',
  rail: '#24543E',
  chipRed: '#D7262E',
  chipNavy: '#1F3A6E',
  chipSilver: '#C9CED6',
} as const;

export const CHIP_ART: Record<ChipColour, { readonly fill: string; readonly edge: string }> = {
  red: { fill: BRAND.chipRed, edge: BRAND.chipSilver },
  navy: { fill: BRAND.chipNavy, edge: BRAND.chipSilver },
  silver: { fill: BRAND.chipSilver, edge: BRAND.chipNavy },
};
