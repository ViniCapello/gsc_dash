import type { Id } from './types';

export function novoId(prefixo: string): Id {
  return `${prefixo}_${globalThis.crypto.randomUUID()}`;
}
