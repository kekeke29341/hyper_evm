"use client";

import { useQuery } from "@tanstack/react-query";
import type { Abi, Address } from "viem";
import { useConnection, usePublicClient, useReadContract, useReadContracts } from "wagmi";
import { abis, getDeployment, type Deployment } from "@/lib/contracts";
import { defaultChain } from "@/lib/wagmi/config";
import {
  fetchReferees,
  fetchReferralLeaderboard,
  type ReferralLeaderboardRow,
} from "@/lib/referral/leaderboard";
import { manualReferralCounts, manualReferrals, manualReferrerOf } from "@/lib/referral/manual";

export function useReferralStats() {
  const { address } = useConnection();
  const chainId = defaultChain.id;
  const deployment = getDeployment(chainId);

  const manual = manualReferrals(chainId);
  const registry = deployment?.referralRegistry;
  const readsEnabled = !!address && !!registry;

  const { data: referralCount } = useReadContract({
    chainId,
    address: registry,
    abi: abis.referral,
    functionName: "referralCount",
    args: address ? [address] : undefined,
    query: { enabled: readsEnabled, refetchInterval: 15_000 },
  });

  const { data: isRegistered } = useReadContract({
    chainId,
    address: registry,
    abi: abis.referral,
    functionName: "isRegisteredReferrer",
    args: address ? [address] : undefined,
    query: { enabled: readsEnabled, refetchInterval: 15_000 },
  });

  const { data: boundReferrer } = useReadContract({
    chainId,
    address: registry,
    abi: abis.referral,
    functionName: "getReferrer",
    args: address ? [address] : undefined,
    query: { enabled: readsEnabled, refetchInterval: 15_000 },
  });

  const zeroAddr = "0x0000000000000000000000000000000000000000";

  const registered = isRegistered === true;

  const boundReferrerAddress =
    boundReferrer !== undefined &&
    (boundReferrer as string).toLowerCase() !== zeroAddr
      ? (boundReferrer as `0x${string}`)
      : (manualReferrerOf(manual, address) ?? null);

  // Manual entries where I am the referrer: skip referees who meanwhile bound themselves on-chain.
  const myManual = manual.filter((r) => r.referrer.toLowerCase() === address?.toLowerCase());
  const { data: manualBindings } = useReadContracts({
    contracts: myManual.map((r) => ({
      chainId,
      address: registry,
      abi: abis.referral as Abi,
      functionName: "getReferrer",
      args: [r.referee],
    })),
    query: { enabled: readsEnabled && myManual.length > 0, refetchInterval: 15_000 },
  });
  const manualCount = manualBindings
    ? (manualReferralCounts(myManual, (referee) => {
        const result = manualBindings[myManual.findIndex((r) => r.referee === referee)]?.result;
        return result !== undefined && (result as string).toLowerCase() !== zeroAddr;
      }).get(address?.toLowerCase() ?? "") ?? 0)
    : 0;

  return {
    referralCount: (referralCount !== undefined ? Number(referralCount) : 0) + manualCount,
    registered,
    /** False while loading or when the read failed: do not present the count as 0. */
    isCountKnown: referralCount !== undefined && (myManual.length === 0 || manualBindings !== undefined),
    hasRefereeBoost: boundReferrerAddress !== null,
    isBindingKnown: boundReferrer !== undefined,
    boundReferrer: boundReferrerAddress,
    hasDeployment: !!deployment,
    hasReferralRegistry: !!registry,
  };
}

function allHolders(deployment: Deployment): Address[] {
  const holders = [deployment, ...(deployment.pools ?? []).map((p) => p.cashdrop)].flatMap(
    (d) => d?.vaultShareHolders ?? []
  );
  return [...new Set(holders.map((h) => h.address))];
}

/** Wallets the connected wallet referred. Undefined while loading or when the read failed. */
export function useMyReferees() {
  const { address } = useConnection();
  const chainId = defaultChain.id;
  const deployment = getDeployment(chainId);
  const publicClient = usePublicClient({ chainId });
  return useQuery({
    queryKey: ["my-referees", chainId, address],
    queryFn: () =>
      fetchReferees(publicClient!, deployment!.referralRegistry!, allHolders(deployment!), manualReferrals(chainId), address!),
    enabled: !!publicClient && !!deployment?.referralRegistry && !!address,
    refetchInterval: 30_000,
    staleTime: 15_000,
  }).data;
}

export function useReferralLeaderboard(limit = 5) {
  const chainId = defaultChain.id;
  const deployment = getDeployment(chainId);
  const publicClient = usePublicClient({ chainId });

  return useQuery<ReferralLeaderboardRow[]>({
    queryKey: ["referral-leaderboard", chainId, deployment?.referralRegistry, limit],
    queryFn: async () => {
      if (!publicClient || !deployment?.referralRegistry) return [];
      return fetchReferralLeaderboard(
        publicClient,
        deployment.referralRegistry,
        allHolders(deployment),
        manualReferrals(chainId),
        limit
      );
    },
    enabled: !!publicClient && !!deployment?.referralRegistry,
    refetchInterval: 30_000,
    staleTime: 15_000,
    retry: 1,
  });
}
