import { decode } from 'jpeg-js';
import { crc32, deflateSync } from 'node:zlib';

/** An RGB image: 3 bytes per pixel, row-major, `data.length === width * height * 3`. */
export interface Rgb {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface AppIcon {
  file: string;
  /** Width and height of the PNG. */
  size: number;
  /** Width and height of the logo inside it, centred on black (A-3). */
  content: number;
  purpose: 'any' | 'maskable' | 'apple';
}

/** The generated install icons (TASK-13.12 A-2, A-3). */
export const ICONS: readonly AppIcon[] = [
  { file: 'icons/icon-192.png', size: 192, content: 192, purpose: 'any' },
  { file: 'icons/icon-512.png', size: 512, content: 512, purpose: 'any' },
  { file: 'icons/icon-maskable-512.png', size: 512, content: 410, purpose: 'maskable' },
  { file: 'icons/apple-touch-icon-180.png', size: 180, content: 180, purpose: 'apple' },
];

/** Decodes a square JPEG to RGB; errors name `path`. */
export function decodeLogo(bytes: Uint8Array, path: string): Rgb {
  let image: { width: number; height: number; data: Uint8Array };
  try {
    image = decode(bytes, { useTArray: true, formatAsRGBA: false });
  } catch {
    throw new Error(`${path} is not a readable JPEG`);
  }
  if (image.width !== image.height) {
    throw new Error(`${path} must be square, got ${image.width}x${image.height}`);
  }
  return { width: image.width, height: image.height, data: image.data };
}

/** For each output index, the source indices under its footprint and how much of each it covers. */
function axisWeights(from: number, to: number): { index: number; weight: number }[][] {
  const scale = from / to;
  return Array.from({ length: to }, (_, out) => {
    const start = out * scale;
    const end = (out + 1) * scale;
    const weights: { index: number; weight: number }[] = [];
    for (let index = Math.floor(start); index < Math.min(from, Math.ceil(end)); index++) {
      const weight = Math.min(end, index + 1) - Math.max(start, index);
      if (weight > 0) weights.push({ index, weight });
    }
    return weights;
  });
}

/** Square area-average (box filter) resize of a square image, rounded half up (A-4). */
export function resizeArea(src: Rgb, size: number): Rgb {
  const weights = axisWeights(src.width, size);
  const area = (src.width / size) ** 2;
  const data = new Uint8Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (const row of weights[y] ?? []) {
        for (const col of weights[x] ?? []) {
          const w = row.weight * col.weight;
          const at = (row.index * src.width + col.index) * 3;
          for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + w * (src.data[at + c] ?? 0);
        }
      }
      for (let c = 0; c < 3; c++) {
        data[(y * size + x) * 3 + c] = Math.floor((sum[c] ?? 0) / area + 0.5);
      }
    }
  }
  return { width: size, height: size, data };
}

/** `content` centred on a `size` x `size` black square. */
export function padSquare(content: Rgb, size: number): Rgb {
  if (content.width > size) {
    throw new Error(`cannot pad a ${content.width} px image into ${size} px`);
  }
  const offset = Math.floor((size - content.width) / 2);
  const data = new Uint8Array(size * size * 3);
  for (let y = 0; y < content.height; y++) {
    const from = y * content.width * 3;
    data.set(
      content.data.subarray(from, from + content.width * 3),
      ((y + offset) * size + offset) * 3,
    );
  }
  return { width: size, height: size, data };
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeAndData = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const chunk = Buffer.alloc(typeAndData.length + 8);
  chunk.writeUInt32BE(data.length, 0);
  typeAndData.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(typeAndData), typeAndData.length + 4);
  return chunk;
}

/** A deterministic 8-bit RGB PNG with one IDAT and filter type 0 on every row. */
export function encodePng(img: Rgb): Uint8Array {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(img.width, 0);
  header.writeUInt32BE(img.height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const stride = img.width * 3;
  const rows = Buffer.alloc(img.height * (stride + 1));
  for (let y = 0; y < img.height; y++) {
    rows.set(img.data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  return new Uint8Array(
    Buffer.concat([
      Buffer.from(PNG_SIGNATURE),
      pngChunk('IHDR', header),
      pngChunk('IDAT', deflateSync(rows, { level: 9 })),
      pngChunk('IEND', new Uint8Array(0)),
    ]),
  );
}

/** Every `ICONS` entry as PNG bytes, made from `logo` by resizing and padding only. */
export function generateIcons(logo: Rgb): { file: string; bytes: Uint8Array }[] {
  return ICONS.map(({ file, size, content }) => ({
    file,
    bytes: encodePng(padSquare(resizeArea(logo, content), size)),
  }));
}
