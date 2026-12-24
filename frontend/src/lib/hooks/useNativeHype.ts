"use client";

import { useCallback, useState } from "react";
import { useBalance, useConnection, usePublicClient, useWriteContract } from "wagmi";
import { parseUnits, type Address } from "viem";

const WHYPE_DEPOSIT_ABI = [
  { name: "deposit", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
] as const;

/** Native HYPE (the gas coin wallets display). Separate from WHYPE, the ERC-20 the vaults accept. */
export function useNativeHypeBalance(chainId: number) {
  const { address } = useConnection();
  const { data, refetch } = useBalance({
    address,
    chainId,
    query: { enabled: !!address, refetchInterval: 15_000 },
  });
  return { raw: data?.value, refetch };
}

/** Wrap native HYPE into WHYPE 1:1. */
export function useWrapHype(whype: Address | undefined, chainId: number) {
  const { address } = useConnection();
  const publicClient = usePublicClient({ chainId });
  const { writeContractAsync } = useWriteContract();
  const [isPending, setIsPending] = useState(false);

  const wrap = useCallback(
    async (amountHype: string) => {
      if (!address || !publicClient || !whype) throw new Error("Wallet not connected");
      setIsPending(true);
      try {
        const hash = await writeContractAsync({
          address: whype,
          abi: WHYPE_DEPOSIT_ABI,
          functionName: "deposit",
          value: parseUnits(amountHype, 18),
          chainId,
        });
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") throw new Error("Wrap transaction reverted");
        return hash;
      } finally {
        setIsPending(false);
      }
    },
    [address, chainId, publicClient, whype, writeContractAsync]
  );

  return { wrap, isPending };
}
