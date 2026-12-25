import { expect, it } from "vitest";
import { zeroAddress, type Address, type PublicClient } from "viem";
import { fetchReferees, fetchReferralLeaderboard } from "@/lib/referral/leaderboard";

const A = "0x1111111111111111111111111111111111111111" as Address;
const B = "0x2222222222222222222222222222222222222222" as Address;
const OUTSIDE = "0x3333333333333333333333333333333333333333" as Address;

it("ranks holders and non-holder referrers by on-chain count", async () => {
  const referrer: Record<string, Address> = { [A]: OUTSIDE, [B]: A };
  const count: Record<string, bigint> = { [A]: 1n, [OUTSIDE]: 3n };
  const client = {
    multicall: async ({ contracts }: { contracts: { functionName: string; args: [Address] }[] }) =>
      contracts.map((c) =>
        c.functionName === "getReferrer" ? referrer[c.args[0]] ?? zeroAddress : count[c.args[0]] ?? 0n
      ),
  } as unknown as PublicClient;
  const rows = await fetchReferralLeaderboard(client, A, [A, B]);
  expect(rows.map((r) => [r.rank, r.address.slice(0, 4), r.referrals])).toEqual([
    [1, "0x33", 3],
    [2, "0x11", 1],
  ]);
});

it("adds manual referrals, without double counting referees bound on-chain", async () => {
  const client = {
    multicall: async ({ contracts }: { contracts: { functionName: string; args: [Address] }[] }) =>
      contracts.map((c) =>
        c.functionName === "getReferrer" ? (c.args[0] === B ? A : zeroAddress) : c.args[0] === A ? 1n : 0n
      ),
  } as unknown as PublicClient;
  const manual = [
    { referee: B, referrer: A }, // B has since bound on-chain
    { referee: OUTSIDE, referrer: A },
  ];
  const rows = await fetchReferralLeaderboard(client, A, [A, B], manual);
  expect(rows.map((r) => r.referrals)).toEqual([2]);
});

it("lists my referees: on-chain binding wins over a manual entry", async () => {
  const client = {
    multicall: async ({ contracts }: { contracts: { args: [Address] }[] }) =>
      contracts.map((c) => (c.args[0] === B ? OUTSIDE : zeroAddress)),
  } as unknown as PublicClient;
  const manual = [
    { referee: B, referrer: A }, // B bound to OUTSIDE on-chain instead
    { referee: OUTSIDE, referrer: A },
  ];
  expect(await fetchReferees(client, A, [A, B], manual, A)).toEqual([OUTSIDE.toLowerCase()]);
});
