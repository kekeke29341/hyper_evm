"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Vault, Wallet } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { tabPath } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { formatBalanceLabel } from "@/lib/tokens/nativeHype";

export function VaultPanel({
  hypeRaw,
  whypeRaw,
  usdcRaw,
  hasVault,
  vaultShares,
  vaultValueUsd,
  vaultKhype,
  vaultUsdc,
  isConnected,
  onDeposit,
  onWithdraw,
  withdrawing,
  defaultMode = "deposit",
}: {
  /** Native HYPE; undefined while loading or when the read failed. */
  hypeRaw: bigint | undefined;
  whypeRaw: bigint | undefined;
  usdcRaw: bigint | undefined;
  hasVault: boolean;
  vaultShares: string;
  vaultValueUsd: number;
  vaultKhype: number;
  vaultUsdc: number;
  isConnected: boolean;
  onDeposit: () => void;
  onWithdraw: (shares: string) => void;
  withdrawing: boolean;
  defaultMode?: "deposit" | "withdraw";
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"deposit" | "withdraw">(defaultMode);
  const [withdrawShares, setWithdrawShares] = useState("");
  const hasUserPosition = parseFloat(vaultShares) > 0;
  const hasNoWalletDepositBalance =
    isConnected && hasVault && hypeRaw === 0n && whypeRaw === 0n && usdcRaw === 0n;

  useEffect(() => {
    if (defaultMode === "withdraw" && hasUserPosition) {
      setMode("withdraw");
    }
  }, [defaultMode, hasUserPosition]);

  return (
    <div className="card-glass rounded-2xl p-4 border border-zinc-800">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white">{t("position.vaultBalance")}</h3>
        <span
          className={cn(
            "text-[10px] px-2 py-0.5 rounded-full border flex items-center gap-1",
            hasVault
              ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
              : "bg-zinc-800 text-zinc-500 border-zinc-700"
          )}
        >
          <Vault className="w-3 h-3" /> {hasVault ? t("position.vaultLive") : t("position.vaultUnavailable")}
        </span>
      </div>

      <div className="flex gap-1 mb-3">
        {(["deposit", "withdraw"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={cn(
              "flex-1 py-1.5 text-xs rounded-lg border transition-colors",
              mode === m
                ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-400"
                : "border-zinc-700 text-zinc-500"
            )}
          >
            {m === "deposit" ? t("position.deposit") : t("position.withdraw")}
          </button>
        ))}
      </div>

      <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-xs text-zinc-500 space-y-2">
        <div className="flex items-start gap-2 text-zinc-400">
          <Wallet className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {t("position.walletBalance")}:{" "}
            {t("position.walletBalancesBoth")
              .replace("{hype}", formatBalanceLabel(hypeRaw, 18))
              .replace("{whype}", formatBalanceLabel(whypeRaw, 18))
              .replace("{usdc}", formatBalanceLabel(usdcRaw, 6))}
          </span>
        </div>
        {hasNoWalletDepositBalance && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-amber-100">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <div className="space-y-1">
                <p>{t("position.networkBalanceHint")}</p>
                <Link href={tabPath("deposit")} className="inline-flex text-amber-200 underline underline-offset-2">
                  {t("position.openBridge")}
                </Link>
              </div>
            </div>
          </div>
        )}
        {!hasVault ? (
          <p>{t("position.vaultPhase3Hint")}</p>
        ) : hasUserPosition ? (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <p className="text-zinc-600">{t("position.vaultShares")}</p>
              <p className="text-white tabular-nums">{parseFloat(vaultShares).toFixed(4)}</p>
            </div>
            <div>
              <p className="text-zinc-600">{t("position.positionValue")}</p>
              <p className="text-cyan-400 tabular-nums">${vaultValueUsd.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-zinc-600">{t("position.hypeInVault")}</p>
              <p className="text-zinc-300 tabular-nums">{vaultKhype.toFixed(4)}</p>
            </div>
            <div>
              <p className="text-zinc-600">USDC</p>
              <p className="text-zinc-300 tabular-nums">{vaultUsdc.toFixed(2)}</p>
            </div>
          </div>
        ) : (
          <p className="text-zinc-400">{t("liquidity.noPositions")}</p>
        )}
      </div>

      {mode === "withdraw" && hasVault && hasUserPosition && (
        <div className="mt-3">
          <input
            type="text"
            inputMode="decimal"
            value={withdrawShares}
            onChange={(e) => setWithdrawShares(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder={t("position.sharesToWithdraw")}
            className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-sm outline-none focus:border-cyan-500/50"
          />
          <button
            type="button"
            onClick={() => setWithdrawShares(vaultShares)}
            className="mt-1 text-[10px] text-cyan-400 hover:text-cyan-300"
          >
            MAX
          </button>
        </div>
      )}

      <button
        type="button"
        disabled={
          !hasVault ||
          withdrawing ||
          (mode === "withdraw" && !hasUserPosition)
        }
        onClick={() => {
          if (mode === "deposit") onDeposit();
          else onWithdraw(withdrawShares || vaultShares);
        }}
        className={cn(
          "mt-3 w-full py-2.5 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2",
          hasVault && !(mode === "withdraw" && !hasUserPosition)
            ? "gradient-btn"
            : "border border-zinc-700 text-zinc-500 cursor-not-allowed"
        )}
      >
        {withdrawing && <Loader2 className="w-4 h-4 animate-spin" />}
        {mode === "deposit" ? t("position.createPosition") : t("position.withdraw")}
      </button>
    </div>
  );
}
