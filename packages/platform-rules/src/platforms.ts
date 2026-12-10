export const PLATFORMS = ['linkedin', 'instagram', 'x', 'facebook', 'threads', 'reddit'] as const;

export type Platform = (typeof PLATFORMS)[number];

export function isPlatform(value: unknown): value is Platform {
  return typeof value === 'string' && (PLATFORMS as readonly string[]).includes(value);
}

export type AspectRatio = '1:1' | '4:5' | '1.91:1' | '16:9' | '4:3' | '9:16';

/** Width divided by height, e.g. `4:5` -> 0.8 */
export function aspectRatioValue(ratio: AspectRatio): number {
  const [w, h] = ratio.split(':').map(Number);
  if (!w || !h) throw new Error(`Invalid aspect ratio: ${ratio}`);
  return w / h;
}
