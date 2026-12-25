import { formatUnits } from "viem";
import type { Deployment, ReferralRecord } from "@/lib/contracts";

export type ReferralPayoutRow = { t: number; amount: number; symbol: string; txHash: string };
export type ReferralTotal = { amount: number; symbol: string };

/** Referral rewards recorded when they were paid, incl. make-up transfers for the time before that. */
function referralSources(deployment: Deployment) {
  return [
    {
      history: [
        ...(deployment.cashdropDistributionHistory ?? []),
        ...(deployment.cashdropManualPayouts ?? []),
      ],
      decimals: 6,
      symbol: "USDC",
    },
    ...(deployment.pools ?? []).map((p) => ({
      history: p.cashdrop?.cashdropDistributionHistory ?? [],
      decimals: p.quoteDecimals,
      symbol: p.quoteSymbol ?? "WHYPE",
    })),
  ];
}

function rows(deployment: Deployment, value: (r: ReferralRecord) => string | undefined): ReferralPayoutRow[] {
  return referralSources(deployment)
    .flatMap(({ history, decimals, symbol }) =>
      history.map((dist) => ({
        t: Date.parse(dist.executedAt),
        amount: parseFloat(
          formatUnits((dist.referrals ?? []).reduce((sum, r) => sum + BigInt(value(r) ?? 0), 0n), decimals)
        ),
        symbol,
        txHash: dist.txHash,
      }))
    )
    .filter((r) => r.amount > 0)
    .sort((x, y) => y.t - x.t);
}

/**
 * - `commission`: what the wallet earned as a referrer (optionally from one referee only)
 * - `boost`: the +5% the wallet received as a referee
 * - `contribution`: what the wallet's referrer earned from it
 */
export function referralPayoutRows(
  deployment: Deployment | null,
  address: string | undefined,
  kind: "commission" | "boost" | "contribution",
  referee?: string
): ReferralPayoutRow[] {
  if (!deployment || !address) return [];
  const is = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return rows(deployment, (r) => {
    if (kind === "commission") return is(r.referrer, address) && (!referee || is(r.referee, referee)) ? r.amount : undefined;
    if (!is(r.referee, address)) return undefined;
    return kind === "boost" ? r.bonus : r.amount;
  });
}

/** Sum per token. Always contains USDC, so "nothing yet" shows as 0 USDC. */
export function referralTotals(list: ReferralPayoutRow[]): ReferralTotal[] {
  const totals = new Map([["USDC", 0]]);
  for (const r of list) totals.set(r.symbol, (totals.get(r.symbol) ?? 0) + r.amount);
  return [...totals].map(([symbol, amount]) => ({ symbol, amount }));
}

export function formatReferralAmount(n: number): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

export function formatReferralTotals(totals: ReferralTotal[]): string {
  return totals.map((x) => `${formatReferralAmount(x.amount)} ${x.symbol}`).join(" + ");
}

/** Referees with a recorded commission for this referrer. */
export function recordedReferees(deployment: Deployment | null, referrer: string | undefined): string[] {
  if (!deployment || !referrer) return [];
  return referralSources(deployment)
    .flatMap(({ history }) => history.flatMap((d) => d.referrals ?? []))
    .filter((r) => r.referrer.toLowerCase() === referrer.toLowerCase())
    .map((r) => r.referee);
}
