import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(
  __dirname,
  "../packages/shared/src/nigerian-banks.ts",
);

const res = await fetch(
  "https://api.paystack.co/bank?country=nigeria&perPage=200",
);
const json = await res.json();
const items = (json.data ?? [])
  .filter(
    (b) => b.active && b.supports_transfer !== false && b.name !== "Paystack-Titan",
  )
  .map((b) => ({ code: String(b.code), name: String(b.name) }))
  .sort((a, b) => a.name.localeCompare(b.name));

const unique = new Map();
for (const row of items) {
  if (!unique.has(row.code)) unique.set(row.code, row);
}
const list = [...unique.values()];

const lines = list
  .map((b) => `  { code: ${JSON.stringify(b.code)}, name: ${JSON.stringify(b.name)} },`)
  .join("\n");

const body = `/** Paystack Nigeria banks (active, transfer-enabled). Regenerate: node scripts/generate-nigerian-banks.mjs */
export type NigerianBank = { code: string; name: string };

export const NIGERIAN_BANKS: NigerianBank[] = [
${lines}
];

export function findNigerianBank(code: string): NigerianBank | undefined {
  return NIGERIAN_BANKS.find((bank) => bank.code === code);
}
`;

fs.writeFileSync(outPath, body);
console.log(`Wrote ${list.length} banks to ${outPath}`);