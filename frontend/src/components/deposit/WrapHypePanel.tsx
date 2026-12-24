"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { formatUnits, type Address } from "viem";
import { useApp } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { useNativeHypeBalance, useWrapHype } from "@/lib/hooks/useNativeHype";
import { formatBalanceLabel, maxWrappableHype, parseAmount } from "@/lib/tokens/nativeHype";

/** Shows the wallet's native HYPE and converts it to the WHYPE that vault deposits need. */
export function WrapHypePanel({
  whype,
  chainId,
  onWrapped,
}: {
  whype: Address | undefined;
  chainId: number;
  onWrapped: () => void;
}) {
  const { t } = useI18n();
  const { showToast } = useApp();
  const native = useNativeHypeBalance(chainId);
  const { wrap, isPending } = useWrapHype(whype, chainId);
  const [amount, setAmount] = useState("");

  const max = maxWrappableHype(native.raw);
  const amountRaw = parseAmount(amount, 18);
  const canWrap = amountRaw > 0n && amountRaw <= max && !isPending;

  const handleWrap = async () => {
    try {
      await wrap(amount);
      setAmount("");
      showToast(t("position.wrapSuccess"));
    } catch {
      showToast(t("position.wrapFailed"));
    } finally {
      native.refetch();
      onWrapped();
    }
  };

  return (
    <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-100">
      <p className="font-medium">
        {t("position.nativeHypeBalance")}: {formatBalanceLabel(native.raw, 18)} HYPE
      </p>
      {native.raw !== undefined && native.raw > 0n && (
        <p className="mt-1 text-[11px] text-amber-100/80">
          {max > 0n ? t("position.wrapHint") : t("position.wrapGasOnly")}
        </p>
      )}
      {max > 0n && (
        <div className="flex gap-2 mt-2">
          <input
            type="text"
            inputMode="decimal"
            aria-label={t("position.wrapAmount")}
            placeholder="0.0"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-white"
          />
          <button
            type="button"
            onClick={() => setAmount(formatUnits(max, 18))}
            className="px-2 text-[10px] text-amber-200"
          >
            {t("position.wrapMax")}
          </button>
          <button
            type="button"
            disabled={!canWrap}
            onClick={handleWrap}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 font-semibold disabled:opacity-40"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t("position.wrapAction")}
          </button>
        </div>
      )}
    </div>
  );
}
