import { formatUnits, parseUnits } from "viem";

/** Native HYPE kept back when wrapping, so the wallet can still pay gas for approve + deposit. */
export const HYPE_GAS_RESERVE = parseUnits("0.005", 18);

export function maxWrappableHype(nativeRaw: bigint | undefined): bigint {
  return nativeRaw !== undefined && nativeRaw > HYPE_GAS_RESERVE ? nativeRaw - HYPE_GAS_RESERVE : 0n;
}

/** parseUnits that returns 0n for partial input such as "", "." or "1.2.3". */
export function parseAmount(amount: string, decimals: number): bigint {
  return /^(\d+\.?\d*|\.\d+)$/.test(amount) ? parseUnits(amount, decimals) : 0n;
}

/** Balance label: rounds down to 6 decimals; "—" while unknown, so a failed read never looks like zero. */
export function formatBalanceLabel(raw: bigint | undefined, decimals: number): string {
  if (raw === undefined) return "—";
  if (raw === 0n) return "0";
  const [int, frac = ""] = formatUnits(raw, decimals).split(".");
  const cut = frac.slice(0, 6).replace(/0+$/, "");
  if (int === "0" && !cut) return "<0.000001";
  return cut ? `${int}.${cut}` : int;
}
