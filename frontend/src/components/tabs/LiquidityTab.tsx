"use client";

import { useEffect, useState } from "react";
import { Plus, Droplets } from "lucide-react";
import { useApp } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { POOLS } from "@/lib/constants";
import { VaultPanel } from "@/components/position/VaultPanel";
import { RebalanceHistoryPanel } from "@/components/position/RebalanceHistoryPanel";
import { ActivePositionPanel } from "@/components/position/ActivePositionPanel";
import { CreatePositionModal } from "@/components/position/CreatePositionModal";
import { appendRebalanceEvent, readRebalanceHistory, type RebalanceEvent } from "@/lib/liquidity/history";
import { managedRangeBounds, formatHypeSpotPrice } from "@/lib/liquidity/metrics";
import {
  useDeployment,
  useLpBalance,
  usePoolStats,
  useTokenBalance,
  useVaultBalance,
  useVaultStats,
  useVaultWithdraw,
  useZapLiquidity,
  useHarvestFees,
} from "@/lib/hooks/useDeFi";
import { useEffectiveChainId } from "@/lib/hooks/useEffectiveChainId";
import { useNativeHypeBalance } from "@/lib/hooks/useNativeHype";
import { useAlternateChainVaultBalance } from "@/lib/hooks/useAlternateChainVaultBalance";
import { usePoolApr } from "@/lib/hooks/usePoolApr";

export function LiquidityTab() {
  const { isConnected, showToast, openWalletModal } = useApp();
  const { t } = useI18n();
  const chainId = useEffectiveChainId();
  const deployment = useDeployment();
  const pool = usePoolStats();
  const hypeBal = useNativeHypeBalance(chainId);
  const khypeBal = useTokenBalance("kHYPE");
  const usdcBal = useTokenBalance("USDC");
  const { balance: lpBalance, hasPosition, refetch: refetchLp } = useLpBalance();
  const vaultStats = useVaultStats();
  const vaultBalance = useVaultBalance();
  const { alternate: alternateVault } = useAlternateChainVaultBalance();
  const { withdraw: withdrawVault, isPending: withdrawingVault, isSuccess: withdrawVaultSuccess } = useVaultWithdraw();
  const { zap, isPending: zapping } = useZapLiquidity();
  const {
    harvestFees,
    canHarvest,
    isPending: harvestingFees,
    isSuccess: harvestFeesSuccess,
  } = useHarvestFees();

  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<"create" | "add">("create");
  const [history, setHistory] = useState<RebalanceEvent[]>([]);

  const poolReserveKhype = pool.reserveKhype;
  const poolReserveUsdc = pool.reserveUsdc;
  const poolTotalSupply = pool.totalSupply;
  const priceLoading = pool.isPriceLoading;
  const priceReady = !priceLoading && pool.priceUsd > 0;
  const price = priceReady ? pool.priceUsd : 0;
  const priceLabel = formatHypeSpotPrice(pool.priceUsd, priceLoading, t("common.loading"));
  const livePoolApr = usePoolApr();
  const poolApr = livePoolApr.poolAprPercent;
  const useLiveVaultMetrics = chainId === 998 || chainId === 999;
  const displayTvl =
    useLiveVaultMetrics && vaultStats.totalAssetsUsdc > 0
      ? `$${Math.round(vaultStats.totalAssetsUsdc).toLocaleString()}`
      : pool.totalAssetsUsdc > 0
        ? `$${Math.round(pool.totalAssetsUsdc).toLocaleString()}`
        : "—";
  const displayVolume = livePoolApr.isLive ? livePoolApr.volume24hLabel : "—";
  const displayReferenceApr =
    useLiveVaultMetrics && !vaultStats.hasVault ? "—" : livePoolApr.poolAprLabel;

  useEffect(() => {
    setHistory(readRebalanceHistory());
  }, []);

  useEffect(() => {
    if (withdrawVaultSuccess) {
      showToast(t("position.withdrawSuccess"));
      vaultStats.refetch();
      vaultBalance.refetch();
      hypeBal.refetch();
      khypeBal.refetch();
      usdcBal.refetch();
    }
  }, [withdrawVaultSuccess, showToast, t, vaultStats, vaultBalance, hypeBal, khypeBal, usdcBal]);

  useEffect(() => {
    if (harvestFeesSuccess) {
      showToast(t("position.collectFeesSuccess"));
      vaultStats.refetch();
    }
  }, [harvestFeesSuccess, showToast, t, vaultStats]);

  const openCreate = (mode: "create" | "add") => {
    if (!isConnected) {
      openWalletModal();
      return;
    }
    if (!deployment) {
      showToast(t("liquidity.deployFirst"));
      return;
    }
    setCreateMode(mode);
    setCreateOpen(true);
  };

  const handleZap = async (source: "kHYPE" | "USDC", amount: string) => {
    const bounds = managedRangeBounds(price);
    try {
      await zap(source, amount);
      const next = appendRebalanceEvent({
        price: Math.round(price),
        lower: bounds.lower,
        upper: bounds.upper,
        rangePct: bounds.widthPct,
        action: createMode === "add" ? "add" : "deposit",
        amountUsd: parseFloat(amount),
      });
      setHistory(next);
      refetchLp();
      hypeBal.refetch();
      khypeBal.refetch();
      usdcBal.refetch();
      vaultStats.refetch();
      vaultBalance.refetch();
      showToast(t("position.createSuccess"));
    } catch {
      showToast(t("position.createFailed"));
    }
  };

  const handleCollectFees = async () => {
    if (!isConnected) {
      openWalletModal();
      return;
    }
    if (!canHarvest) {
      showToast(t("position.collectFeesUserHint"));
      return;
    }
    try {
      await harvestFees();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("NOT_KEEPER")) {
        showToast(t("position.collectFeesNotKeeper"));
      } else if (msg.toLowerCase().includes("user rejected")) {
        return;
      } else {
        showToast(t("position.collectFeesFailed"));
      }
    }
  };

  const handleVaultWithdraw = async (shares: string) => {
    if (!shares || parseFloat(shares) <= 0) return;
    try {
      await withdrawVault(shares);
    } catch {
      showToast(t("position.withdrawFailed"));
    }
  };

  const hasAnyPosition = hasPosition || vaultBalance.hasVaultPosition;
  const displayLpBalance = vaultBalance.hasVaultPosition
    ? parseFloat(vaultBalance.shares)
    : parseFloat(lpBalance);

  const poolOverview = (
    <div className="space-y-2">
      {POOLS.map((poolItem) => (
        <div
          key={poolItem.id}
          className="p-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5"
        >
          <p className="font-medium text-white text-sm">
            {poolItem.pair} <span className="text-zinc-500">{poolItem.feeTier}</span>
          </p>
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px]">
            <div>
              <p className="text-zinc-500">{t("position.apy")}</p>
              <p className="text-emerald-400 font-semibold">{displayReferenceApr}</p>
              <p className="text-zinc-600">
                {t("position.netApy")} {livePoolApr.netAprLabel}
              </p>
            </div>
            <div>
              <p className="text-zinc-500">{t("position.tvl")}</p>
              <p className="text-zinc-300">{displayTvl}</p>
            </div>
            <div>
              <p className="text-zinc-500">{t("position.volume24h")}</p>
              <p className="text-zinc-300">{displayVolume}</p>
            </div>
          </div>
          <p className="mt-2 text-[10px] text-zinc-500 tabular-nums">
            {t("position.currentPrice")}: {priceLabel} USDC/HYPE
          </p>
        </div>
      ))}
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
        <div>
          <h2 className="text-lg font-semibold text-white">{t("position.title")}</h2>
          <p className="text-xs text-zinc-500 mt-1">{t("position.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => openCreate("create")}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl gradient-btn text-sm font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" /> {t("position.createPosition")}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-4">
          <VaultPanel
            hypeRaw={hypeBal.raw}
            whypeRaw={khypeBal.raw}
            usdcRaw={usdcBal.raw}
            hasVault={vaultStats.hasVault}
            vaultShares={vaultBalance.shares}
            vaultValueUsd={vaultBalance.valueUsd}
            vaultKhype={vaultBalance.khype}
            vaultUsdc={vaultBalance.usdc}
            isConnected={isConnected}
            onDeposit={() => openCreate("create")}
            onWithdraw={handleVaultWithdraw}
            withdrawing={withdrawingVault}
            defaultMode={vaultBalance.hasVaultPosition ? "withdraw" : "deposit"}
          />
          <RebalanceHistoryPanel events={history} className="hidden sm:block" />
          <details className="card-glass rounded-2xl border border-zinc-800 sm:hidden open:pb-4">
            <summary className="p-4 cursor-pointer text-sm font-semibold text-white list-none">
              {t("position.rebalanceHistory")}
            </summary>
            <RebalanceHistoryPanel events={history} bare className="px-4 pb-4 pt-0" />
          </details>
        </div>

        <div className="space-y-4">
          <div className="card-glass rounded-2xl p-4 border border-zinc-800">
            <h3 className="text-sm font-semibold text-white mb-3">{t("position.myLiquidity")}</h3>
            {!hasAnyPosition ? (
              <div className="p-6 rounded-xl border border-dashed border-zinc-700 text-center">
                <Droplets className="w-8 h-8 mx-auto text-zinc-600 mb-2" />
                <p className="text-sm text-zinc-500">
                  {vaultBalance.isLoading
                    ? t("common.loading")
                    : !isConnected
                      ? t("liquidity.connectToView")
                      : alternateVault
                        ? t("network.mainnetFundsBody")
                            .replace("{value}", alternateVault.valueUsd.toFixed(2))
                            .replace("{chain}", "HyperEVM (999)")
                        : t("liquidity.noPositionsOnNetwork")}
                </p>
              </div>
            ) : (
              <ActivePositionPanel
                lpBalance={displayLpBalance}
                totalSupply={poolTotalSupply}
                reserveKhype={poolReserveKhype}
                reserveUsdc={poolReserveUsdc}
                spotPriceUsd={pool.priceUsd}
                spotPriceLoading={priceLoading}
                poolApr={poolApr}
                hypePct={pool.hypePct}
                usdcPct={pool.usdcPct}
                idleKhype={pool.idleKhype}
                compositionIsLive={pool.compositionIsLive}
                onAdd={() => openCreate("add")}
                onCollectFees={handleCollectFees}
                onClose={() =>
                  vaultBalance.hasVaultPosition
                    ? handleVaultWithdraw(vaultBalance.shares)
                    : showToast(t("liquidity.noPositions"))
                }
                adding={false}
                canHarvest={canHarvest}
                collecting={harvestingFees}
                closing={withdrawingVault}
              />
            )}
          </div>
        </div>

        <details className="card-glass rounded-2xl border border-zinc-800 lg:hidden open:pb-4">
          <summary className="p-4 cursor-pointer text-sm font-semibold text-white list-none flex items-center justify-between">
            {t("position.poolOverviewToggle")}
            <span className="text-zinc-500 text-xs">{t("position.poolOverview")}</span>
          </summary>
          <div className="px-4 pb-1">{poolOverview}</div>
        </details>

        <div className="hidden lg:block card-glass rounded-2xl p-4 border border-zinc-800">
          <h3 className="text-sm font-semibold text-white mb-3">{t("position.poolOverview")}</h3>
          {poolOverview}
        </div>
      </div>

      <CreatePositionModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        priceUsd={pool.priceUsd}
        priceLoading={priceLoading}
        onConfirmZap={handleZap}
        isPending={zapping}
        mode={createMode}
      />
    </div>
  );
}
