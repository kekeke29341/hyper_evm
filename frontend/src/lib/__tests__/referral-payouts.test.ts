import { describe, expect, it } from "vitest";
import type { Deployment } from "@/lib/contracts";
import { recordedReferees, referralPayoutRows, referralTotals } from "@/lib/referral/payouts";

const A = "0x1111111111111111111111111111111111111111";
const B = "0x2222222222222222222222222222222222222222";
const C = "0x3333333333333333333333333333333333333333";
const dist = (day: number, referrals?: unknown[]) => ({
  distributionId: `0x${day}`,
  txHash: `0xtx${day}`,
  executedAt: `2026-12-0${day}T00:00:00.000Z`,
  entries: [{ address: A, amount: "999" }],
  referrals,
});
const deployment = {
  cashdropDistributionHistory: [
    dist(1),
    dist(2, [
      { referee: B, referrer: A, amount: "1500000" },
      { referee: C, referrer: A, amount: "500000" },
    ]),
  ],
  cashdropManualPayouts: [
    { txHash: "0xm1", executedAt: "2026-12-04T00:00:00.000Z", entries: [], referrals: [{ referee: B, referrer: A, amount: "250000" }] },
    { txHash: "0xm2", executedAt: "2026-12-04T00:01:00.000Z", entries: [], referrals: [{ referee: B, referrer: A, amount: "0", bonus: "80000" }] },
  ],
  pools: [
    {
      quoteDecimals: 18,
      quoteSymbol: "WHYPE",
      cashdrop: { cashdropDistributionHistory: [dist(3, [{ referee: B, referrer: A, amount: "10000000000000000" }])] },
    },
  ],
} as unknown as Deployment;

describe("referralPayoutRows", () => {
  it("lists only distributions that recorded a commission, newest first", () => {
    expect(referralPayoutRows(deployment, A.toLowerCase(), "commission")).toEqual([
      { t: Date.parse("2026-12-04T00:00:00Z"), amount: 0.25, symbol: "USDC", txHash: "0xm1" },
      { t: Date.parse("2026-12-03T00:00:00Z"), amount: 0.01, symbol: "WHYPE", txHash: "0xtx3" },
      { t: Date.parse("2026-12-02T00:00:00Z"), amount: 2, symbol: "USDC", txHash: "0xtx2" },
    ]);
  });
  it("shows a referee only their own contribution", () => {
    expect(referralPayoutRows(deployment, C, "contribution").map((r) => r.amount)).toEqual([0.5]);
    expect(referralPayoutRows(deployment, C, "commission")).toEqual([]);
    expect(referralPayoutRows(null, C, "contribution")).toEqual([]);
  });
  it("shows the referee's own boost and per-referee totals", () => {
    expect(referralPayoutRows(deployment, B, "boost").map((r) => [r.amount, r.txHash])).toEqual([[0.08, "0xm2"]]);
    expect(referralPayoutRows(deployment, A, "boost")).toEqual([]);
    expect(new Set(recordedReferees(deployment, A.toLowerCase()))).toEqual(new Set([B, C]));
    expect(referralTotals(referralPayoutRows(deployment, A, "commission", B))).toEqual([
      { symbol: "USDC", amount: 1.75 },
      { symbol: "WHYPE", amount: 0.01 },
    ]);
    expect(referralTotals([])).toEqual([{ symbol: "USDC", amount: 0 }]);
  });
});
