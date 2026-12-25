import { describe, expect, it } from "vitest";
import type { Deployment } from "@/lib/contracts";
import { referralPayoutRows } from "@/lib/referral/payouts";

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
    expect(referralPayoutRows(deployment, A.toLowerCase(), "referrer")).toEqual([
      { t: Date.parse("2026-12-03T00:00:00Z"), amount: 0.01, symbol: "WHYPE", txHash: "0xtx3" },
      { t: Date.parse("2026-12-02T00:00:00Z"), amount: 2, symbol: "USDC", txHash: "0xtx2" },
    ]);
  });
  it("shows a referee only their own contribution", () => {
    expect(referralPayoutRows(deployment, C, "referee").map((r) => r.amount)).toEqual([0.5]);
    expect(referralPayoutRows(deployment, C, "referrer")).toEqual([]);
    expect(referralPayoutRows(null, C, "referee")).toEqual([]);
  });
});
