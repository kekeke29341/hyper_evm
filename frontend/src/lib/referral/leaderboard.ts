import { parseAbi, zeroAddress, type Address, type PublicClient } from "viem";
import { manualReferralCounts, type ManualReferral } from "@/lib/referral/manual";
import { shortenAddress } from "@/lib/utils";

/** Deployed at the same address on HyperEVM mainnet and testnet. */
const MULTICALL3 = "0xcA11bde05977b3631167028862bE2a173976CA11";

const registryAbi = parseAbi([
  "function getReferrer(address user) view returns (address)",
  "function referralCount(address referrer) view returns (uint256)",
]);

export type ReferralLeaderboardRow = { rank: number; address: string; referrals: number };

/**
 * Ranks referrers from contract state. RefereeBound logs are not usable here: public HyperEVM RPCs
 * cap eth_getLogs at 100-1000 blocks. Covers vault holders and whoever referred them.
 */
export async function fetchReferralLeaderboard(
  publicClient: PublicClient,
  registry: Address,
  holders: Address[],
  manual: ManualReferral[] = [],
  limit = 5
): Promise<ReferralLeaderboardRow[]> {
  const read = { address: registry, abi: registryAbi } as const;
  const options = { allowFailure: false, multicallAddress: MULTICALL3 } as const;

  const referees = [...new Set([...holders, ...manual.map((r) => r.referee)].map((a) => a.toLowerCase() as Address))];
  const referrers = await publicClient.multicall({
    ...options,
    contracts: referees.map((h) => ({ ...read, functionName: "getReferrer" as const, args: [h] as const })),
  });
  const bound = new Set(referees.filter((_, i) => referrers[i] !== zeroAddress));
  const manualCounts = manualReferralCounts(manual, (a) => bound.has(a.toLowerCase() as Address));
  const candidates = [...new Set([...holders, ...referrers, ...manual.map((r) => r.referrer)].map((a) => a.toLowerCase() as Address))].filter(
    (a) => a !== zeroAddress
  );
  const counts = await publicClient.multicall({
    ...options,
    contracts: candidates.map((a) => ({ ...read, functionName: "referralCount" as const, args: [a] as const })),
  });

  return candidates
    .map((address, i) => ({ address, referrals: Number(counts[i]) + (manualCounts.get(address) ?? 0) }))
    .filter((r) => r.referrals > 0)
    .sort((a, b) => b.referrals - a.referrals)
    .slice(0, limit)
    .map((r, i) => ({ rank: i + 1, address: shortenAddress(r.address), referrals: r.referrals }));
}
