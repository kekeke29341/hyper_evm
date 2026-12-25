"use client";

import { useEffect } from "react";
import { Gift, Loader2 } from "lucide-react";
import { useConnection, useReadContract } from "wagmi";
import { abis, getDeployment } from "@/lib/contracts";
import { useReferralStats } from "@/lib/hooks/useReferralAnalytics";
import { referralErrorKey, usePendingReferrer, useReferralActions } from "@/lib/hooks/useReferralActions";
import { useI18n } from "@/lib/i18n";
import { clearPendingReferrerAddress } from "@/lib/referral/codeStorage";
import { useApp } from "@/lib/store";
import { cn, shortenAddress } from "@/lib/utils";
import { defaultChain } from "@/lib/wagmi/config";

/**
 * A referral only counts after the invited wallet signs bindReferrer, so ask for it wherever an
 * invited visitor lands, not just on the affiliate page.
 */
export function ReferralInviteBanner({ className }: { className?: string }) {
  const { t } = useI18n();
  const { isConnected, openWalletModal, showToast } = useApp();
  const { address } = useConnection();
  const pending = usePendingReferrer();
  const { hasRefereeBoost, isBindingKnown } = useReferralStats();
  const { bindReferrer, isPending } = useReferralActions();
  const registry = getDeployment(defaultChain.id)?.referralRegistry;

  const { data: referrerRegistered } = useReadContract({
    chainId: defaultChain.id,
    address: registry,
    abi: abis.referral,
    functionName: "isRegisteredReferrer",
    args: pending ? [pending] : undefined,
    query: { enabled: !!pending && !!registry, refetchInterval: 15_000 },
  });

  // Already referred (possibly by someone else): the binding is permanent, nothing left to ask.
  useEffect(() => {
    if (pending && hasRefereeBoost) clearPendingReferrerAddress();
  }, [pending, hasRefereeBoost]);

  const isSelf = !!pending && address?.toLowerCase() === pending.toLowerCase();
  if (!pending || !registry || isSelf || hasRefereeBoost || (isConnected && !isBindingKnown)) return null;

  const activate = async () => {
    if (!isConnected) {
      openWalletModal();
      return;
    }
    try {
      await bindReferrer(pending);
      showToast(t("affiliate.applySuccess"));
    } catch (error) {
      const key = referralErrorKey(error);
      if (key) showToast(t(key));
    }
  };

  return (
    <div
      role="region"
      aria-label={t("affiliate.inviteTitle")}
      className={cn(
        "p-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-xs text-cyan-100 flex flex-col sm:flex-row sm:items-center gap-3",
        className
      )}
    >
      <div className="flex items-start gap-2 flex-1 min-w-0">
        <Gift className="w-4 h-4 shrink-0 mt-0.5 text-cyan-300" />
        <div>
          <p className="font-medium text-white">
            {t("affiliate.inviteTitle")} <span className="font-mono">{shortenAddress(pending)}</span>
          </p>
          <p className="mt-0.5 leading-relaxed">
            {referrerRegistered === false ? t("affiliate.inviteReferrerInactive") : t("affiliate.inviteBody")}
          </p>
        </div>
      </div>
      {referrerRegistered !== false && (
        <button
          type="button"
          onClick={activate}
          disabled={isPending}
          className="px-4 py-2.5 rounded-xl gradient-btn text-sm font-semibold shrink-0 min-h-[44px] disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
          {isConnected ? t("affiliate.inviteActivate") : t("affiliate.inviteConnect")}
        </button>
      )}
    </div>
  );
}
