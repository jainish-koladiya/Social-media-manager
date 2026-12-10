import { randomBytes } from 'node:crypto';

/** "Obsio Solutions!" -> "obsio-solutions-k3f9q2". The suffix keeps slugs unique without a lookup. */
export function workspaceSlug(name: string, suffix: string = randomSuffix()): string {
  const base = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '')
    .slice(0, 60);
  return `${base || 'workspace'}-${suffix}`;
}

function randomSuffix(): string {
  return randomBytes(4).readUInt32BE(0).toString(36).padStart(6, '0').slice(-6);
}
