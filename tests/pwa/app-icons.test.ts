import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, inflateSync } from 'node:zlib';
import { encode } from 'jpeg-js';
import type { ResolvedConfig } from 'vite';
import { describe, expect, it } from 'vitest';
import {
  decodeLogo,
  encodePng,
  generateIcons,
  ICONS,
  padSquare,
  resizeArea,
  type Rgb,
} from '../../tools/pwa/app-icons';
import { appManifest, installPlugin, LOGO_PATH } from '../../tools/pwa/install-plugin';

/** A grey image whose pixel i has value values[i] in every channel. */
function grey(width: number, values: number[]): Rgb {
  return {
    width,
    height: values.length / width,
    data: Uint8Array.from(values.flatMap((v) => [v, v, v])),
  };
}

function jpeg(width: number, height: number): Uint8Array {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([(i * 40) % 256, 90, 200, 255], i * 4);
  return new Uint8Array(encode({ width, height, data }, 90).data);
}

interface Chunk {
  type: string;
  data: Buffer;
  crc: number;
}

function pngChunks(png: Uint8Array): Chunk[] {
  const bytes = Buffer.from(png);
  const chunks: Chunk[] = [];
  for (let at = 8; at < bytes.length;) {
    const length = bytes.readUInt32BE(at);
    chunks.push({
      type: bytes.toString('latin1', at + 4, at + 8),
      data: bytes.subarray(at + 8, at + 8 + length),
      crc: bytes.readUInt32BE(at + 8 + length),
    });
    at += length + 12;
  }
  return chunks;
}

describe('app icons', () => {
  it('resizeArea, padSquare and encodePng produce exact pixels and a valid PNG', () => {
    // 4x4 -> 2x2: each output pixel is the mean of its 2x2 block.
    const blocks = grey(4, [0, 10, 1, 1, 20, 30, 1, 1, 2, 2, 4, 4, 2, 2, 4, 5]);
    expect(Array.from(resizeArea(blocks, 2).data)).toEqual([15, 15, 15, 1, 1, 1, 2, 2, 2, 4, 4, 4]);

    // 3x3 -> 2x2: (0,0) weighs pixels (0,0), (1,0), (0,1), (1,1) by 1, 0.5, 0.5, 0.25 over 2.25.
    const three = grey(3, [90, 18, 0, 36, 9, 0, 0, 0, 0]);
    const expected = Math.floor((90 + 0.5 * 18 + 0.5 * 36 + 0.25 * 9) / 2.25 + 0.5);
    const resized = resizeArea(three, 2);
    expect(resized.width).toBe(2);
    expect(resized.height).toBe(2);
    expect(resized.data[0]).toBe(expected);
    expect(resized.data[0]).toBe(53);

    // Rounding is half up: the mean of 0, 0, 1, 2 is 0.75 -> 1, and of 0, 0, 0, 2 is 0.5 -> 1.
    expect(resizeArea(grey(2, [0, 0, 1, 2]), 1).data[0]).toBe(1);
    expect(resizeArea(grey(2, [0, 0, 0, 2]), 1).data[0]).toBe(1);
    expect(resizeArea(grey(2, [0, 0, 0, 1]), 1).data[0]).toBe(0);

    // Same size is the identity.
    const random = { width: 5, height: 5, data: Uint8Array.from({ length: 75 }, (_, i) => i * 3) };
    expect(resizeArea(random, 5)).toEqual(random);

    // 410 -> 512: content at offset 51, black border rows and columns 0-50 and 461-511.
    const content = { width: 410, height: 410, data: new Uint8Array(410 * 410 * 3).fill(200) };
    content.data.set([1, 2, 3], 0);
    const padded = padSquare(content, 512);
    const pixel = (x: number, y: number) =>
      Array.from(padded.data.subarray((y * 512 + x) * 3, (y * 512 + x) * 3 + 3));
    expect(padded.width).toBe(512);
    expect(pixel(51, 51)).toEqual([1, 2, 3]);
    expect(pixel(460, 460)).toEqual([200, 200, 200]);
    for (let i = 0; i < 512; i++) {
      for (const edge of [0, 50, 461, 511]) {
        expect(pixel(i, edge)).toEqual([0, 0, 0]);
        expect(pixel(edge, i)).toEqual([0, 0, 0]);
      }
    }
    expect(() => padSquare(content, 400)).toThrow();

    // PNG of a 2x1 image: red then green.
    const png = encodePng({ width: 2, height: 1, data: Uint8Array.from([255, 0, 0, 0, 255, 0]) });
    expect(Array.from(png.subarray(0, 8))).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const chunks = pngChunks(png);
    expect(chunks.map((chunk) => chunk.type)).toEqual(['IHDR', 'IDAT', 'IEND']);
    const [ihdr, idat] = chunks as [Chunk, Chunk, Chunk];
    expect(ihdr.data.readUInt32BE(0)).toBe(2);
    expect(ihdr.data.readUInt32BE(4)).toBe(1);
    expect(Array.from(ihdr.data.subarray(8))).toEqual([8, 2, 0, 0, 0]);
    for (const chunk of chunks) {
      expect(chunk.crc, chunk.type).toBe(
        crc32(Buffer.concat([Buffer.from(chunk.type, 'latin1'), chunk.data])),
      );
    }
    expect(Array.from(inflateSync(idat.data))).toEqual([0, 0xff, 0, 0, 0, 0xff, 0]);
    expect(encodePng(random)).toEqual(encodePng(random));

    // The decoder accepts only a readable, square JPEG.
    expect(decodeLogo(jpeg(4, 4), 'logo.jpg')).toMatchObject({ width: 4, height: 4 });
    expect(decodeLogo(jpeg(4, 4), 'logo.jpg').data).toHaveLength(4 * 4 * 3);
    expect(() => decodeLogo(jpeg(4, 2), 'wide.jpg')).toThrow('wide.jpg must be square, got 4x2');
    expect(() => decodeLogo(Uint8Array.from([1, 2, 3]), 'junk.jpg')).toThrow(
      'junk.jpg is not a readable JPEG',
    );
  });

  it('installPlugin reads only the TLH logo and emits the four icons and the manifest', () => {
    const root = mkdtempSync(join(tmpdir(), 'tlh-install-plugin-'));
    try {
      const run = () => {
        const plugin = installPlugin();
        const emitted = new Map<string, string | Uint8Array>();
        const context = {
          emitFile: (file: { fileName: string; source: string | Uint8Array }) => {
            emitted.set(file.fileName, file.source);
            return file.fileName;
          },
        };
        (plugin.configResolved as (config: ResolvedConfig) => void)({
          root,
          base: '/',
        } as ResolvedConfig);
        (plugin.generateBundle as unknown as (this: typeof context) => void).call(context);
        return emitted;
      };

      expect(run).toThrow(LOGO_PATH);

      mkdirSync(join(root, 'src/assets'), { recursive: true });
      const logo = jpeg(4, 4);
      writeFileSync(join(root, LOGO_PATH), logo);
      writeFileSync(join(root, 'src/assets/other.png'), encodePng(grey(1, [255])));

      const emitted = run();
      expect([...emitted.keys()].sort()).toEqual(
        [...ICONS.map((icon) => icon.file), 'manifest.webmanifest'].sort(),
      );
      for (const { file, bytes } of generateIcons(decodeLogo(logo, LOGO_PATH))) {
        expect(emitted.get(file), file).toEqual(bytes);
      }
      expect(JSON.parse(String(emitted.get('manifest.webmanifest')))).toEqual(appManifest());
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
