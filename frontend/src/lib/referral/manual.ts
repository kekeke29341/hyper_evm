import type { Address } from "viem";
import manual999 from "@/lib/contracts/deployments/manual-referrals-999.json";

export type ManualReferral = { referee: Address; referrer: Address };

/**
 * Referrals the operator registered for people who never signed bindReferrer
 * (scripts/manual-referral.mjs). An on-chain binding always takes precedence.
 */
export function manualReferrals(chainId: number): ManualReferral[] {
  return chainId === 999 ? (manual999 as ManualReferral[]) : [];
}

export function manualReferrerOf(list: ManualReferral[], referee: string | undefined): Address | undefined {
  return referee ? list.find((r) => r.referee.toLowerCase() === referee.toLowerCase())?.referrer : undefined;
}

/** referrer (lowercase) -> referees counted manually, skipping those already counted on-chain. */
export function manualReferralCounts(
  list: ManualReferral[],
  isBoundOnChain: (referee: Address) => boolean
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { referee, referrer } of list) {
    if (isBoundOnChain(referee)) continue;
    const key = referrer.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
