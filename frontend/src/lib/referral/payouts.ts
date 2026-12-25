import { formatUnits } from "viem";
import type { Deployment } from "@/lib/contracts";

export type ReferralPayoutRow = { t: number; amount: number; symbol: string; txHash: string };

/** Commission recorded by the daily distribution: only what was really paid, for every device. */
export function referralPayoutRows(
  deployment: Deployment | null,
  address: string | undefined,
  role: "referrer" | "referee"
): ReferralPayoutRow[] {
  if (!deployment || !address) return [];
  const key = address.toLowerCase();
  const sources = [
    { history: deployment.cashdropDistributionHistory, decimals: 6, symbol: "USDC" },
    ...(deployment.pools ?? []).map((p) => ({
      history: p.cashdrop?.cashdropDistributionHistory,
      decimals: p.quoteDecimals,
      symbol: p.quoteSymbol ?? "WHYPE",
    })),
  ];
  return sources
    .flatMap(({ history, decimals, symbol }) =>
      (history ?? []).map((dist) => ({
        t: Date.parse(dist.executedAt),
        amount: parseFloat(
          formatUnits(
            (dist.referrals ?? [])
              .filter((r) => r[role].toLowerCase() === key)
              .reduce((sum, r) => sum + BigInt(r.amount), 0n),
            decimals
          )
        ),
        symbol,
        txHash: dist.txHash,
      }))
    )
    .filter((r) => r.amount > 0)
    .sort((x, y) => y.t - x.t);
}
