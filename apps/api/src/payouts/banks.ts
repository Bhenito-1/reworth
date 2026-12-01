import {
  findNigerianBank,
  NIGERIAN_BANKS,
  type NigerianBank,
} from '@reworth/shared';

export type { NigerianBank };
export { NIGERIAN_BANKS };

export function findBank(code: string): NigerianBank | undefined {
  return findNigerianBank(code);
}