"use client";

import { useMemo } from "react";
import { useConnection } from "wagmi";
import { getDeployment } from "@/lib/contracts";
import { useMyReferees, useReferralStats } from "@/lib/hooks/useReferralAnalytics";
import { recordedReferees, referralPayoutRows, referralTotals } from "@/lib/referral/payouts";
import { defaultChain } from "@/lib/wagmi/config";

export function useReferralPayoutHistory() {
  const { address } = useConnection();
  const { referralCount, boundReferrer } = useReferralStats();
  const currentReferees = useMyReferees();

  return useMemo(() => {
    const deployment = getDeployment(defaultChain.id);
    const commissionHistory = referralPayoutRows(deployment, address, "commission");
    const boostHistory = referralPayoutRows(deployment, address, "boost");
    // Paid referees come from the records, so they stay listed even when the chain read fails.
    const referees = [
      ...new Set(
        [...recordedReferees(deployment, address), ...(currentReferees ?? [])].map((a) => a.toLowerCase())
      ),
    ].map((referee) => ({
      referee: referee as `0x${string}`,
      totals: referralTotals(referralPayoutRows(deployment, address, "commission", referee)),
    }));
    return {
      boundReferrer,
      commissionHistory,
      boostHistory,
      contributionHistory: referralPayoutRows(deployment, address, "contribution"),
      referees,
      commissionTotals: referralTotals(commissionHistory),
      boostTotals: referralTotals(boostHistory),
      isReferrer: referralCount > 0 || referees.length > 0,
      isReferee: !!boundReferrer || boostHistory.length > 0,
    };
  }, [address, boundReferrer, currentReferees, referralCount]);
}
