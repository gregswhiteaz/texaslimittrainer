import type { Page } from '@playwright/test';

export interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ChannelStats {
  mean: number;
  /** Population standard deviation. */
  sd: number;
  /** Largest |value − base| over the pixels. */
  maxDiff: number;
}

/** RGBA bytes of a `clip` screenshot at one pixel per CSS px, decoded on an in-page canvas (A-4). */
export async function clipPixels(page: Page, clip: Clip): Promise<number[]> {
  const png = await page.screenshot({ clip, scale: 'css', animations: 'disabled' });
  return page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No 2D canvas context');
      context.drawImage(image, 0, 0);
      return [...context.getImageData(0, 0, canvas.width, canvas.height).data];
    },
    `data:image/png;base64,${png.toString('base64')}`,
  );
}

/** Mean, SD and max deviation from `base` of each RGB channel. */
export function channelStats(
  pixels: readonly number[],
  base: readonly [number, number, number],
): [ChannelStats, ChannelStats, ChannelStats] {
  const count = pixels.length / 4;
  const stats = base.map((b, c) => {
    let sum = 0;
    let squares = 0;
    let maxDiff = 0;
    for (let i = c; i < pixels.length; i += 4) {
      const v = pixels[i] ?? 0;
      sum += v;
      squares += v * v;
      maxDiff = Math.max(maxDiff, Math.abs(v - b));
    }
    const mean = sum / count;
    return { mean, sd: Math.sqrt(Math.max(0, squares / count - mean * mean)), maxDiff };
  });
  return stats as [ChannelStats, ChannelStats, ChannelStats];
}
