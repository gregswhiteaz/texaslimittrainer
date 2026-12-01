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

/** TASK-4.7 (D-2): avatar badge fills by seat (index = seat − 1) and the badge text colour. */
export const SEAT_BADGE_FILLS: readonly string[] = [
  '#7FB3F5',
  '#F2A65A',
  '#8FD694',
  '#E58FD0',
  '#F5D76E',
  '#6ED3CF',
  '#B9A3F5',
  '#F28B82',
  '#C5E17A',
  '#9EC1D9',
];
export const SEAT_BADGE_TEXT = '#14171C';

export function seatBadgeFill(seat: number): string {
  const fill = Number.isInteger(seat) ? SEAT_BADGE_FILLS[seat - 1] : undefined;
  if (fill === undefined) throw new RangeError('Seat must be a whole number from 1 to 10');
  return fill;
}
