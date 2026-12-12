import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { formatUnits, parseUnits } from "ethers";
import { useAppContext } from "../AppContext";
import { zeroAddress } from "../constants";
import { networkRegistry } from "../constants/chain.constants";
import { getERC20Registry } from "../constants/token-data";
import { copyToClipboard } from "../utils/copyToClipboard";
import { getFriendlyErrorMessage } from "../utils/errors";
import { SOLANA_NATIVE_ADDRESS } from "../utils/solana-wallet";
import { getERC20Token } from "../utils/tokens.utils";
import {
  TransferAddressPayout,
  TransferAddressRefund,
  TransferPayment,
  closeTransferAddressWithApiKey,
  fetchTransferPayments,
} from "../utils/transferAddress";
import {
  TransferQuoteMode,
  TransferQuoteResult,
  createTransferQuote,
  getAddressTokenBalance,
  networkOfChain,
  payTransferAddress,
} from "../utils/transferQuote";
import { SLIPPAGE_OPTIONS } from "./TransferAddressPage";

const MODES: TransferQuoteMode[] = ["send-exact", "receive-exact"];
const SAVED_QUOTES_KEY = "hinkal-demo-transfer-quotes";
const STATUS_POLL_MS = 15_000;
const CUSTOM_TOKEN = "custom";
const COMMON_SYMBOLS = ["USDC", "USDT", "EURC", "USDC.e", "USDT0", "pathUSD", "WETH", "WBTC", "DAI"];

// Local test chains (hardhat, Solana localnet) are left out.
const CHAIN_OPTIONS = Object.values(networkRegistry).filter(({ chainId }) => chainId !== 31337 && chainId !== 102);

const isNativeToken = (address: string) => address === zeroAddress || address === SOLANA_NATIVE_ADDRESS;

const commonTokens = (chainId: number) =>
  (getERC20Registry(chainId) ?? [])
    .filter(({ erc20TokenAddress, symbol }) => isNativeToken(erc20TokenAddress) || COMMON_SYMBOLS.includes(symbol))
    .sort((a, b) => Number(isNativeToken(b.erc20TokenAddress)) - Number(isNativeToken(a.erc20TokenAddress)));

const defaultToken = (chainId: number) => {
  const tokens = commonTokens(chainId);
  return (tokens.find(({ symbol }) => symbol === "USDC") ?? tokens[0])?.erc20TokenAddress ?? "";
};

const inputClass =
  "bg-hinkal-blue-900 h-10 w-full rounded-lg mb-2 pl-2 outline-none placeholder:text-[13.5px] text-[13.5px] text-white";
const buttonClass =
  "w-full rounded-lg h-10 mb-2 text-sm font-semibold outline-none bg-hinkal-blue-900 text-white disabled:text-hinkal-gray-200 disabled:cursor-not-allowed";
const primaryButtonClass =
  "w-full rounded-lg h-10 mb-2 text-sm font-semibold outline-none bg-primary text-white hover:bg-hinkal-purple-200 disabled:bg-hinkal-blue-900 disabled:text-hinkal-gray-200 disabled:cursor-not-allowed";
const sectionClass = "px-[5%] mt-2 mb-4 text-[13px] text-hinkal-gray-100";
const titleClass = "text-white text-[14px] font-[300] mb-1";

const TEST_PLAN: { name: string; how: string; expect: string }[] = [
  { name: "Preview", how: "Preview, any mode", expect: "Amounts and fees, no transferAddress" },
  { name: "send-exact, exact", how: "Create, pay Exact", expect: "paid-out, receives receiveAmount" },
  { name: "Below minimum", how: "Pay Half once", expect: "waiting · below-minimum" },
  { name: "Top up", how: "Pay Half again", expect: "Both payments paid-out in one payout" },
  {
    name: "Excess",
    how: "Quote 1+ USDC, pay Exact +10% (a smaller excess goes to the fee)",
    expect: "payout with excessAmount; a few min later excessRefundTxHashes and a Refunds row with the amount",
  },
  { name: "Wrong token", how: "Custom pay with another token", expect: "waiting · origin-mismatch, refunded after expiry" },
  {
    name: "Expiry refund",
    how: "Create with 5 min expiry, pay Half, wait",
    expect: "refunded after expiresAt; one Refunds row: amount after fee, 1 payment",
  },
  {
    name: "Grouped refund",
    how: "Create with 5 min expiry, pay a small amount twice, wait",
    expect: "both payments refunded with one refund tx; ONE Refunds row with the total, 2 payments",
  },
  {
    name: "Swap vs bridge time",
    how: "Preview same-chain swap, then a bridge",
    expect: "swap durationSeconds lower than the bridge's",
  },
  { name: "Status lasts", how: "Refresh an expired address", expect: "status still returned" },
  { name: "Close early", how: "Close now, then pay Exact", expect: "Not paid out; shows in stuck balances" },
  { name: "receive-exact", how: "Create, pay Exact", expect: "Recipient gets amount; any extra refunded as excess" },
  {
    name: "Bridge",
    how: "Destination on another chain",
    expect: "delivering, then paid-out with payoutTxHash and payoutAmount on the destination chain",
  },
  { name: "Bad input", how: "amount 0, past expiry, bad refundTo", expect: "400 with the documented error" },
];

type SavedQuote = TransferQuoteResult & { transferAddress: string; expiresAt: number };

const loadSavedQuotes = (): SavedQuote[] => {
  try {
    return JSON.parse(localStorage.getItem(SAVED_QUOTES_KEY) ?? "[]") as SavedQuote[];
  } catch {
    return [];
  }
};

const tokenFormatter = (tokenAddress: string, chainId: number) => {
  const token = getERC20Token(tokenAddress, chainId);
  return (amount?: string) => {
    if (amount === undefined) return "-";
    return token ? `${formatUnits(amount, token.decimals)} ${token.symbol}` : `${amount} (raw)`;
  };
};

const formatTime = (unixSeconds: number) => new Date(unixSeconds * 1000).toLocaleString();

const TokenSelect = ({
  chainId,
  value,
  onChange,
  label,
}: {
  chainId: number;
  value: string;
  onChange: (address: string) => void;
  label: string;
}) => {
  const tokens = useMemo(() => commonTokens(chainId), [chainId]);
  const [custom, setCustom] = useState(false);
  const isCustom = custom || !tokens.some(({ erc20TokenAddress }) => erc20TokenAddress === value);
  return (
    <>
      <select
        className={inputClass}
        value={isCustom ? CUSTOM_TOKEN : value}
        onChange={(e) => {
          setCustom(e.target.value === CUSTOM_TOKEN);
          onChange(e.target.value === CUSTOM_TOKEN ? "" : e.target.value);
        }}
      >
        {tokens.map(({ erc20TokenAddress, symbol }) => (
          <option key={erc20TokenAddress} value={erc20TokenAddress}>
            {label}: {symbol}
          </option>
        ))}
        <option value={CUSTOM_TOKEN}>{label}: custom address…</option>
      </select>
      {isCustom && (
        <input
          className={inputClass}
          placeholder={`${label} token address`}
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
        />
      )}
    </>
  );
};

export const TransferQuotePage = () => {
  const { walletAddress, chainId, isSolana, isTron } = useAppContext();
  const [mode, setMode] = useState<TransferQuoteMode>("send-exact");
  const [originChain, setOriginChain] = useState<number | undefined>(
    chainId && networkRegistry[chainId] ? chainId : undefined,
  );
  const [originTokenAddress, setOriginTokenAddress] = useState("");
  // "" means same chain and token as the origin: a plain withdraw, no bridge.
  const [destinationChainId, setDestinationChainId] = useState("");
  const [destinationTokenAddress, setDestinationTokenAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [refundTo, setRefundTo] = useState("");
  const [slippagePercentage, setSlippagePercentage] = useState("");
  const [expiryMinutes, setExpiryMinutes] = useState("");
  const [isQuoting, setIsQuoting] = useState(false);
  const [lastResult, setLastResult] = useState<TransferQuoteResult | undefined>();
  const [savedQuotes, setSavedQuotes] = useState<SavedQuote[]>(loadSavedQuotes);
  const [activeQuoteId, setActiveQuoteId] = useState<string | undefined>(() => loadSavedQuotes()[0]?.quoteId);
  const [vaultBalance, setVaultBalance] = useState<bigint | undefined>();
  const [isPaying, setIsPaying] = useState(false);
  const [customAmount, setCustomAmount] = useState("");
  const [customToken, setCustomToken] = useState("");
  const [payments, setPayments] = useState<TransferPayment[] | undefined>();
  const [payouts, setPayouts] = useState<TransferAddressPayout[]>([]);
  const [refunds, setRefunds] = useState<TransferAddressRefund[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (chainId && networkRegistry[chainId] && !originChain) setOriginChain(chainId);
  }, [chainId, originChain]);

  useEffect(() => {
    if (originChain) setOriginTokenAddress(defaultToken(originChain));
  }, [originChain]);

  useEffect(() => {
    if (destinationChainId) setDestinationTokenAddress(defaultToken(Number(destinationChainId)));
  }, [destinationChainId]);

  useEffect(() => {
    if (walletAddress && !refundTo) setRefundTo(walletAddress);
  }, [walletAddress, refundTo]);

  useEffect(() => {
    localStorage.setItem(SAVED_QUOTES_KEY, JSON.stringify(savedQuotes));
  }, [savedQuotes]);

  const destChain = destinationChainId ? Number(destinationChainId) : originChain ?? 0;
  const destToken = destinationChainId ? destinationTokenAddress : originTokenAddress;

  // receive-exact prices the amount in the destination token; send-exact in the origin token.
  const amountToken =
    mode === "receive-exact" ? getERC20Token(destToken, destChain) : getERC20Token(originTokenAddress, originChain ?? 0);

  const buildRequest = (preview: boolean) => {
    const rawAmount = amountToken ? parseUnits(amount.trim(), amountToken.decimals).toString() : amount.trim();
    return {
      preview,
      mode,
      originChainId: originChain ?? 0,
      originTokenAddress: originTokenAddress.trim(),
      destinationChainId: destChain,
      destinationTokenAddress: destToken.trim(),
      amount: rawAmount,
      recipientAddress: recipientAddress.trim(),
      refundTo: refundTo.trim(),
      ...(slippagePercentage && { slippagePercentage }),
      ...(!preview &&
        expiryMinutes && { expiresAt: Math.floor(Date.now() / 1000) + Math.round(Number(expiryMinutes) * 60) }),
    };
  };

  const canQuote =
    !!originChain &&
    !!originTokenAddress.trim() &&
    !!destToken.trim() &&
    !!amount.trim() &&
    !!recipientAddress.trim() &&
    !!refundTo.trim() &&
    !isQuoting;

  const handleQuote = async (preview: boolean) => {
    try {
      setIsQuoting(true);
      const result = await createTransferQuote(buildRequest(preview));
      setLastResult(result);
      const { transferAddress, expiresAt } = result.quote;
      if (!preview && transferAddress && expiresAt) {
        setSavedQuotes((quotes) => [{ ...result, transferAddress, expiresAt }, ...quotes]);
        setActiveQuoteId(result.quoteId);
        setPayments(undefined);
        toast.success("Quote address created");
      }
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, "Transfer quote failed"));
    } finally {
      setIsQuoting(false);
    }
  };

  const active = savedQuotes.find(({ quoteId }) => quoteId === activeQuoteId);
  const activeNetwork = active ? networkOfChain(active.request.originChainId) : undefined;

  const refreshVaultBalance = useCallback(async () => {
    if (!active || activeNetwork !== "evm") return;
    try {
      setVaultBalance(
        await getAddressTokenBalance(
          active.request.originChainId,
          active.request.originTokenAddress,
          active.transferAddress,
        ),
      );
    } catch {
      setVaultBalance(undefined);
    }
  }, [active, activeNetwork]);

  const refreshPayments = useCallback(async () => {
    if (!active || !activeNetwork) return;
    try {
      const status = await fetchTransferPayments(activeNetwork, active.transferAddress);
      setPayments(status.payments);
      setPayouts(status.payouts);
      setRefunds(status.refunds);
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, "Fetch status failed"));
    }
  }, [active, activeNetwork]);

  useEffect(() => {
    setVaultBalance(undefined);
    setPayments(undefined);
    void refreshVaultBalance();
    void refreshPayments();
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => {
      void refreshVaultBalance();
      void refreshPayments();
    }, STATUS_POLL_MS);
    return () => clearInterval(timer);
  }, [refreshVaultBalance, refreshPayments, autoRefresh]);

  const payPresets = useMemo(() => {
    if (!active) return [];
    const send = BigInt(active.quote.sendAmount);
    const plusTen = send + send / 10n;
    return [
      { label: "Exact", amount: send },
      { label: "Half (twice = top up)", amount: send / 2n },
      { label: "Exact +10% (excess)", amount: plusTen },
    ];
  }, [active]);

  const pay = async (tokenAddress: string, rawAmount: bigint) => {
    if (!active) return;
    try {
      setIsPaying(true);
      const txHash = await payTransferAddress(
        active.request.originChainId,
        tokenAddress,
        active.transferAddress,
        rawAmount,
      );
      toast.success(`Paid: ${txHash}`);
      void refreshVaultBalance();
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, "Payment failed"));
    } finally {
      setIsPaying(false);
    }
  };

  const payCustom = () => {
    if (!active) return;
    const tokenAddress = customToken.trim() || active.request.originTokenAddress;
    const token = getERC20Token(tokenAddress, active.request.originChainId);
    const rawAmount = token ? parseUnits(customAmount.trim(), token.decimals) : BigInt(customAmount.trim());
    void pay(tokenAddress, rawAmount);
  };

  const handleCloseNow = async () => {
    if (!active || !activeNetwork) return;
    try {
      setIsClosing(true);
      const expiresAt = await closeTransferAddressWithApiKey(activeNetwork, active.transferAddress);
      setSavedQuotes((quotes) =>
        quotes.map((quote) => (quote.quoteId === active.quoteId ? { ...quote, expiresAt } : quote)),
      );
      toast.success(`Closed, expires ${formatTime(expiresAt)}`);
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, "Close failed"));
    } finally {
      setIsClosing(false);
    }
  };

  const canPayFromWallet = !!walletAddress && !isSolana && !isTron && activeNetwork === "evm";
  const resultOrigin = lastResult ? tokenFormatter(lastResult.request.originTokenAddress, lastResult.request.originChainId) : undefined;
  const resultDest = lastResult
    ? tokenFormatter(lastResult.request.destinationTokenAddress, lastResult.request.destinationChainId)
    : undefined;
  const activeOrigin = active ? tokenFormatter(active.request.originTokenAddress, active.request.originChainId) : undefined;

  return (
    <div className="text-white">
      <div className={sectionClass}>
        <p className={titleClass}>1. Quote (API key, POST /partner/transfer-quote)</p>
        <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as TransferQuoteMode)}>
          {MODES.map((option) => (
            <option key={option} value={option}>
              Mode: {option}
            </option>
          ))}
        </select>
        <select
          className={inputClass}
          value={originChain ?? ""}
          onChange={(e) => setOriginChain(e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">Origin chain: pick one</option>
          {CHAIN_OPTIONS.map(({ chainId: id, name }) => (
            <option key={id} value={id}>
              Origin chain: {name} ({id})
            </option>
          ))}
        </select>
        {originChain && (
          <TokenSelect chainId={originChain} value={originTokenAddress} onChange={setOriginTokenAddress} label="Send" />
        )}
        <select
          className={inputClass}
          value={destinationChainId}
          onChange={(e) => setDestinationChainId(e.target.value)}
        >
          <option value="">Destination: same chain and token (no bridge)</option>
          {CHAIN_OPTIONS.map(({ chainId: id, name }) => (
            <option key={id} value={id}>
              Destination: {name} ({id})
            </option>
          ))}
        </select>
        {destinationChainId && (
          <TokenSelect
            chainId={Number(destinationChainId)}
            value={destinationTokenAddress}
            onChange={setDestinationTokenAddress}
            label="Receive"
          />
        )}
        <input
          className={inputClass}
          placeholder={
            `${mode === "receive-exact" ? "Amount the recipient receives" : "Amount the payer sends"}` +
            (amountToken ? ` (${amountToken.symbol})` : " (raw units: token not in registry)")
          }
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <input
          className={inputClass}
          placeholder="Recipient (on the destination chain)"
          value={recipientAddress}
          onChange={(e) => setRecipientAddress(e.target.value)}
        />
        <input
          className={inputClass}
          placeholder="Refund to (on the origin network)"
          value={refundTo}
          onChange={(e) => setRefundTo(e.target.value)}
        />
        <select className={inputClass} value={slippagePercentage} onChange={(e) => setSlippagePercentage(e.target.value)}>
          <option value="">Slippage: route default</option>
          {SLIPPAGE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              Slippage: {option}%
            </option>
          ))}
        </select>
        <input
          className={inputClass}
          placeholder="Expiry in minutes (default 30; 5–30)"
          value={expiryMinutes}
          onChange={(e) => setExpiryMinutes(e.target.value)}
        />
        <div className="flex gap-x-2">
          <button type="button" className={buttonClass} disabled={!canQuote} onClick={() => void handleQuote(true)}>
            {isQuoting ? "…" : "Preview"}
          </button>
          <button type="button" className={primaryButtonClass} disabled={!canQuote} onClick={() => void handleQuote(false)}>
            {isQuoting ? "…" : "Create address"}
          </button>
        </div>
        {lastResult && resultOrigin && resultDest && (
          <div className="rounded-lg p-2 bg-hinkal-blue-900 break-all">
            <p className="text-white">
              {lastResult.request.preview ? "Preview" : "Created"} · {lastResult.request.mode} · quote {lastResult.quoteId}
            </p>
            <p>send {resultOrigin(lastResult.quote.sendAmount)}</p>
            <p>receive {resultDest(lastResult.quote.receiveAmount)}</p>
            <p>
              fee {resultOrigin(lastResult.quote.fee)} · refund fee {resultOrigin(lastResult.quote.refundFee)}
            </p>
            <p>
              ~{lastResult.quote.durationSeconds}s · accepted chains {lastResult.quote.acceptedChainIds.join(", ")} ·
              slippage {lastResult.request.slippagePercentage ?? "-"}%
            </p>
            {lastResult.quote.transferAddress && <p className="text-white">address {lastResult.quote.transferAddress}</p>}
            <details className="mt-1">
              <summary className="cursor-pointer">Raw response</summary>
              <pre className="whitespace-pre-wrap text-[11px]">{JSON.stringify(lastResult, null, 2)}</pre>
            </details>
          </div>
        )}
      </div>

      <div className={sectionClass}>
        <div className="flex justify-between">
          <p className={titleClass}>2. Quote addresses (saved in this browser)</p>
          {savedQuotes.length > 0 && (
            <button
              type="button"
              className="text-white"
              onClick={() => {
                setSavedQuotes([]);
                setActiveQuoteId(undefined);
              }}
            >
              Clear
            </button>
          )}
        </div>
        {!savedQuotes.length && <p>None yet: press Create address.</p>}
        {savedQuotes.map((saved) => (
          <button
            type="button"
            key={saved.quoteId}
            onClick={() => setActiveQuoteId(saved.quoteId)}
            className={`w-full text-left break-all rounded-lg p-2 mb-1 bg-hinkal-blue-900 ${
              saved.quoteId === activeQuoteId ? "text-white border border-primary" : ""
            }`}
          >
            {saved.request.mode} · chain {saved.request.originChainId} → {saved.request.destinationChainId} ·{" "}
            {saved.transferAddress} · {saved.expiresAt * 1000 < Date.now() ? "expired" : `until ${formatTime(saved.expiresAt)}`}
          </button>
        ))}
      </div>

      {active && activeOrigin && (
        <div className={sectionClass}>
          <p className={titleClass}>3. Pay the address</p>
          <button
            type="button"
            className="text-white text-left break-all"
            onClick={() => {
              copyToClipboard(active.transferAddress);
              toast.success("Copied");
            }}
          >
            {active.transferAddress}
          </button>
          <p>
            Expects {activeOrigin(active.quote.sendAmount)} on chain{" "}
            {active.request.originChainId}
          </p>
          <p>
            Balance at the address: {vaultBalance === undefined ? "-" : activeOrigin(vaultBalance.toString())}{" "}
            <button type="button" className="text-white underline" onClick={() => void refreshVaultBalance()}>
              refresh
            </button>
          </p>
          {!canPayFromWallet && (
            <p className="text-yellow-400">Connect an EVM wallet to pay from here, or send manually from your wallet.</p>
          )}
          {canPayFromWallet && chainId !== active.request.originChainId && (
            <p className="text-yellow-400">Switch the wallet to chain {active.request.originChainId} first.</p>
          )}
          <div className="grid grid-cols-2 gap-x-2 mt-2">
            {payPresets.map(({ label, amount: presetAmount }) => (
              <button
                type="button"
                key={label}
                className={buttonClass}
                disabled={!canPayFromWallet || isPaying}
                onClick={() => void pay(active.request.originTokenAddress, presetAmount)}
                title={activeOrigin(presetAmount.toString())}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            className={inputClass}
            placeholder="Custom amount (token units, or raw if the token is not in the registry)"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
          />
          <input
            className={inputClass}
            placeholder="Custom token (empty = quote's origin token; another token tests origin-mismatch)"
            value={customToken}
            onChange={(e) => setCustomToken(e.target.value)}
          />
          <button
            type="button"
            className={buttonClass}
            disabled={!canPayFromWallet || isPaying || !customAmount.trim()}
            onClick={payCustom}
          >
            {isPaying ? "Paying…" : "Pay custom"}
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={isClosing}
            onClick={() => void handleCloseNow()}
          >
            {isClosing ? "Closing…" : "Close address now"}
          </button>
        </div>
      )}

      {active && (
        <div className={sectionClass}>
          <div className="flex justify-between">
            <p className={titleClass}>4. Status (GET /partner/transfer-address/status)</p>
            <label className="flex items-center gap-x-1">
              <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
              every {STATUS_POLL_MS / 1000}s
            </label>
          </div>
          <button type="button" className={buttonClass} onClick={() => void refreshPayments()}>
            Refresh status
          </button>
          {payments && !payments.length && <p>No payments yet. The keeper polls about once a minute.</p>}
          {payments?.map((payment) => {
            const format = tokenFormatter(payment.tokenAddress, payment.chainId);
            return (
              <div
                key={`${payment.chainId}:${payment.payerTxHash}:${payment.tokenAddress}`}
                className="rounded-lg p-2 mb-1 bg-hinkal-blue-900 break-all"
              >
                <p className="text-white">
                  {payment.status}
                  {payment.reason && ` · ${payment.reason}`} · {format(payment.amount)} · chain {payment.chainId}
                </p>
                <p>payer tx {payment.payerTxHash}</p>
                {payment.payoutTxHash && <p>payout tx {payment.payoutTxHash}</p>}
                {payment.refundTxHash && (
                  <p>
                    refund tx {payment.refundTxHash} · chain {payment.refundChainId}
                  </p>
                )}
              </div>
            );
          })}
          {payments && payouts.length > 0 && <p className={`${titleClass} mt-2`}>Payouts</p>}
          {payments &&
            payouts.map((payout) => {
              const format = tokenFormatter(payout.originTokenAddress, payout.originChainId);
              const formatPaid = tokenFormatter(payout.payoutTokenAddress, payout.payoutChainId);
              return (
                <div key={payout.payerTxHashes[0]} className="rounded-lg p-2 mb-1 bg-hinkal-blue-900 break-all">
                  <p className="text-white">
                    {payout.status}
                    {payout.reason && ` · ${payout.reason}`} · {payout.payerTxHashes.length} payment(s) · chain{" "}
                    {payout.originChainId} → {payout.payoutChainId}
                  </p>
                  {payout.payoutTxHash && <p>payout tx {payout.payoutTxHash}</p>}
                  {payout.payoutAmount && <p>paid {formatPaid(payout.payoutAmount)}</p>}
                  {payout.refundTxHash && (
                    <p>
                      refund tx {payout.refundTxHash} · chain {payout.refundChainId}
                    </p>
                  )}
                  {payout.excessAmount && (
                    <p>
                      excess {format(payout.excessAmount)} ·{" "}
                      {payout.excessRefundTxHashes?.length ? "refunded" : "refund pending"} on chain{" "}
                      {payout.excessChainId}
                    </p>
                  )}
                  {payout.excessRefundTxHashes?.map((txHash) => (
                    <p key={txHash}>excess refund tx {txHash}</p>
                  ))}
                </div>
              );
            })}
          {payments && refunds.length > 0 && <p className={`${titleClass} mt-2`}>Refunds</p>}
          {payments &&
            refunds.map((refund) => {
              const format = tokenFormatter(refund.tokenAddress, refund.chainId);
              return (
                <div
                  key={`${refund.chainId}:${refund.refundTxHashes.join() || refund.payerTxHashes.join()}`}
                  className="rounded-lg p-2 mb-1 bg-hinkal-blue-900 break-all"
                >
                  <p className="text-white">
                    {refund.refundAmount ? format(refund.refundAmount) : "amount unknown"} · chain {refund.chainId} ·{" "}
                    {refund.payerTxHashes.length} payment(s)
                  </p>
                  {refund.refundTxHashes.map((txHash) => (
                    <p key={txHash}>refund tx {txHash}</p>
                  ))}
                  {refund.payerTxHashes.map((txHash) => (
                    <p key={txHash}>covers payer tx {txHash}</p>
                  ))}
                </div>
              );
            })}
          <p className="mt-1">Stuck funds and recover: Partner Transfer Address tab, with the same refundTo.</p>
        </div>
      )}

      <div className={sectionClass}>
        <details>
          <summary className={`${titleClass} cursor-pointer`}>Test plan</summary>
          {TEST_PLAN.map(({ name, how, expect }) => (
            <div key={name} className="mt-1">
              <p className="text-white">{name}</p>
              <p>
                {how} → {expect}
              </p>
            </div>
          ))}
        </details>
      </div>
    </div>
  );
};
