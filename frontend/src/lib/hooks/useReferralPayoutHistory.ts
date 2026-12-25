"use client";

import { useMemo } from "react";
import { useConnection } from "wagmi";
import { getDeployment } from "@/lib/contracts";
import { useReferralStats } from "@/lib/hooks/useReferralAnalytics";
import { referralPayoutRows } from "@/lib/referral/payouts";
import { defaultChain } from "@/lib/wagmi/config";

export function useReferralPayoutHistory() {
  const { address } = useConnection();
  const { referralCount, boundReferrer } = useReferralStats();

  return useMemo(() => {
    const deployment = getDeployment(defaultChain.id);
    const referrerHistory = referralPayoutRows(deployment, address, "referrer");
    const referrerContributionHistory = referralPayoutRows(deployment, address, "referee");
    return {
      boundReferrer,
      referrerHistory,
      referrerContributionHistory,
      totalCommissionUsdc: referrerHistory
        .filter((r) => r.symbol === "USDC")
        .reduce((sum, r) => sum + r.amount, 0),
      hasReferrerHistory: referralCount > 0 || referrerHistory.length > 0,
      hasContributionHistory: !!boundReferrer,
    };
  }, [address, boundReferrer, referralCount]);
}
