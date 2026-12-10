import { randomBytes } from 'node:crypto';

let lastMs = 0;
let sequence = 0;

/**
 * RFC 9562 UUIDv7: 48-bit Unix ms timestamp + version + 12-bit sequence +
 * variant + 62 random bits. Time-ordered, so B-tree inserts stay local.
 * Used where the app needs an id before the row exists (e.g. a run id that
 * credits are reserved against). Prisma models default to uuid(7) as well.
 */
export function uuidv7(now: number = Date.now()): string {
  if (now === lastMs) {
    sequence = (sequence + 1) & 0x0fff;
  } else {
    lastMs = now;
    sequence = randomBytes(2).readUInt16BE(0) & 0x07ff;
  }

  const bytes = randomBytes(16);
  bytes.writeUIntBE(now, 0, 6);
  bytes[6] = 0x70 | ((sequence >> 8) & 0x0f);
  bytes[7] = sequence & 0xff;
  bytes[8] = 0x80 | ((bytes[8] ?? 0) & 0x3f);

  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
