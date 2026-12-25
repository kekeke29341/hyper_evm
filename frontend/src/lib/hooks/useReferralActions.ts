"use client";

import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useConnection, usePublicClient, useWriteContract } from "wagmi";
import type { Address } from "viem";
import { abis, getDeployment } from "@/lib/contracts";
import { useWallet } from "@/lib/hooks/useWallet";
import {
  PENDING_REFERRER_EVENT,
  captureReferralFromLocation,
  clearPendingReferrerAddress,
  loadPendingReferrerAddress,
} from "@/lib/referral/codeStorage";
import { defaultChain } from "@/lib/wagmi/config";

/** Referrer from a ?referrer= link that this browser has not activated yet. */
export function usePendingReferrer(): Address | null {
  const [pending, setPending] = useState<Address | null>(null);
  useEffect(() => {
    const sync = () => setPending(loadPendingReferrerAddress());
    window.addEventListener(PENDING_REFERRER_EVENT, sync);
    captureReferralFromLocation();
    sync();
    return () => window.removeEventListener(PENDING_REFERRER_EVENT, sync);
  }, []);
  return pending;
}

/** i18n key for a failed registry call; null when the user simply cancelled. */
export function referralErrorKey(error: unknown): string | null {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (/user rejected|user denied/i.test(text)) return null;
  if (text.includes("ALREADY_BOUND")) return "affiliate.errorAlreadyBound";
  if (text.includes("SELF_REFERRAL")) return "affiliate.errorSelf";
  if (text.includes("MUTUAL_REFERRAL")) return "affiliate.errorMutual";
  if (text.includes("INVALID_REFERRER")) return "affiliate.errorNotRegistered";
  if (text.includes("ALREADY_REGISTERED")) return "affiliate.errorAlreadyRegistered";
  if (/insufficient funds|exceeds the balance/i.test(text)) return "affiliate.errorNoGas";
  return "affiliate.errorGeneric";
}

/** Registry writes that resolve only once mined, so the UI never reports an unconfirmed referral. */
export function useReferralActions() {
  const chainId = defaultChain.id;
  const registry = getDeployment(chainId)?.referralRegistry;
  const { address } = useConnection();
  const { chainId: walletChainId, switchNetwork } = useWallet();
  const publicClient = usePublicClient({ chainId });
  const queryClient = useQueryClient();
  const { writeContractAsync } = useWriteContract();
  const [isPending, setIsPending] = useState(false);

  const send = useCallback(
    async (functionName: "bindReferrer" | "registerReferrer", args: Address[]) => {
      if (!registry || !publicClient || !address) throw new Error("Referral registry unavailable");
      setIsPending(true);
      try {
        const call = { address: registry, abi: abis.referral, functionName, args } as const;
        // Simulate first: wallets often hide the revert reason.
        await publicClient.simulateContract({ ...call, account: address });
        if (walletChainId !== chainId) await switchNetwork(chainId);
        const hash = await writeContractAsync({ ...call, chainId });
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") throw new Error("Transaction reverted");
        await queryClient.invalidateQueries({
          predicate: (q) => q.queryKey[0] === "readContract" || q.queryKey[0] === "referral-leaderboard",
        });
      } finally {
        setIsPending(false);
      }
    },
    [address, chainId, publicClient, queryClient, registry, switchNetwork, walletChainId, writeContractAsync]
  );

  return {
    isPending,
    registerReferrer: useCallback(() => send("registerReferrer", []), [send]),
    bindReferrer: useCallback(
      async (referrer: Address) => {
        await send("bindReferrer", [referrer]);
        clearPendingReferrerAddress();
      },
      [send]
    ),
  };
}
