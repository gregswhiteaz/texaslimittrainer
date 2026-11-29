import type { SessionConfig } from './session';

/** Cash games print dollars (`$1,240`); a sit-and-go prints plain chips (`1,500`). */
export type AmountUnit = 'dollars' | 'chips';

/** A whole number with comma thousands separators, independent of the machine or browser locale (A-1). */
export function groupDigits(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+$)/g, ',');
}

export function dollars(n: number): string {
  return `$${groupDigits(n)}`;
}

export function chips(n: number): string {
  return groupDigits(n);
}

export function amountText(n: number, unit: AmountUnit): string {
  return unit === 'chips' ? chips(n) : dollars(n);
}

/** Chips for a sit-and-go, dollars otherwise (D-2). */
export function amountUnit(config: SessionConfig): AmountUnit {
  return config.gameType === 'sit-and-go' ? 'chips' : 'dollars';
}
