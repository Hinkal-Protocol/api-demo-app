import { ChangeEvent, SyntheticEvent, useCallback, useState } from "react";
import { useAppContext } from "../AppContext";
import { getFriendlyErrorMessage } from "../utils/errors";
import { ExternalActionId, FeeDetails, getFeeDetails } from "../utils/fees";
import { setPartnerApiKey } from "../utils/partnerApiKey";

export const PartnerKeyPanel = () => {
  const { sessionId, privateKey, chainId, erc20List } = useAppContext();
  const [apiKey, setApiKey] = useState("");
  const [fee, setFee] = useState<FeeDetails | undefined>();
  const [error, setError] = useState("");
  const [isChecking, setIsChecking] = useState(false);

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value.trim();
    setApiKey(next);
    setPartnerApiKey(next);
    setFee(undefined);
    setError("");
  }, []);

  const handleSubmit = useCallback(
    async (event: SyntheticEvent) => {
      event.preventDefault();
      if (!sessionId || !privateKey || !chainId || !erc20List.length) return;

      setIsChecking(true);
      setFee(undefined);
      setError("");
      try {
        const tokenAddress = erc20List[0].erc20TokenAddress;
        setFee(
          await getFeeDetails(
            { sessionId, privateKey, chainId },
            tokenAddress,
            [tokenAddress],
            ExternalActionId.Transact,
          ),
        );
      } catch (err) {
        setError(getFriendlyErrorMessage(err, "Fee check failed"));
      } finally {
        setIsChecking(false);
      }
    },
    [sessionId, privateKey, chainId, erc20List],
  );

  if (!sessionId) return null;

  return (
    <form
      onSubmit={handleSubmit}
      className="w-[90%] mx-auto mt-3 mb-1 flex flex-col gap-2 rounded-xl bg-hinkal-blue-900 px-4 py-3"
    >
      <label
        htmlFor="partner-api-key"
        className="text-hinkal-white-300 text-[12px]"
      >
        Partner API key (used for every request until you change it)
      </label>
      <div className="flex gap-2">
        <input
          id="partner-api-key"
          type="password"
          autoComplete="off"
          placeholder="hk_sk_live_..."
          value={apiKey}
          onChange={handleChange}
          disabled={isChecking}
          className="min-w-0 grow bg-modalBgColor h-9 rounded-lg px-3 text-[13px] text-white outline-none placeholder:text-hinkal-gray-100"
        />
        <button
          type="submit"
          disabled={isChecking}
          className="shrink-0 rounded-lg bg-primary px-3 text-sm font-semibold text-white transition-all duration-300 hover:bg-hinkal-purple-200 disabled:opacity-60"
        >
          {isChecking ? "Checking" : "Check fee"}
        </button>
      </div>
      {fee && (
        <p className="text-white text-[13px]">
          Hinkal {fee.hinkalVariableRateBps} bps + partner{" "}
          {fee.partnerFeeBps ?? 0} bps ={" "}
          {fee.hinkalVariableRateBps + (fee.partnerFeeBps ?? 0)} bps
          {fee.partnerFeeBps === undefined && " (no partner key sent)"}
        </p>
      )}
      {error && <p className="text-red-400 text-[13px]">{error}</p>}
    </form>
  );
};
