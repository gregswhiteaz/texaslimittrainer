// WCAG 2.x contrast ratio (TASK-4.7 A-6), shared by Vitest and Playwright tests.

/** The 0-255 channels of a `#RRGGBB` or `rgb(r, g, b)` / `rgba(r, g, b, a)` colour string. */
function channels(colour: string): [number, number, number] {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(colour);
  const parts = hex?.slice(1).map((h) => parseInt(h, 16)) ?? rgb?.slice(1).map(Number);
  if (parts === undefined) throw new Error(`Unsupported colour ${colour}`);
  return parts as [number, number, number];
}

function luminance(colour: string): number {
  const [r, g, b] = channels(colour).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** (Lmax + 0.05) / (Lmin + 0.05) for two opaque colours. */
export function contrastRatio(a: string, b: string): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
