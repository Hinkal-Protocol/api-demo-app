import { Dispatch, SetStateAction, useMemo } from "react";
import { AppTab } from "../../types";
import { TabButton } from "./TabButton";
import { useAppContext } from "../../AppContext";
import { isTronLike } from "../../utils/tronFunctions";
import { SWAP_EXCLUDED_CHAINS } from "../../constants/chain.constants";

interface NavigationBarProps {
  activeTab: AppTab;
  setActiveTab: Dispatch<SetStateAction<AppTab>>;
}

const buttonClassName = "flex-1 min-w-0";

export const NavigationBar = ({
  activeTab,
  setActiveTab,
}: NavigationBarProps) => {
  const { chainId } = useAppContext();
  const swapDisabled = useMemo(
    () =>
      !!chainId &&
      (isTronLike(chainId) || SWAP_EXCLUDED_CHAINS.includes(chainId)),
    [chainId],
  );
  const swapDisabledTooltip = useMemo(() => {
    if (!chainId) return "Swap not available";
    if (isTronLike(chainId)) return "Swap not available on Tron";
    return "Swap not available on this network";
  }, [chainId]);
  return (
    <div className="mt-[4%] xl:flex h-12 mb-4 text-[15px] font-semibold border-b border-hinkal-blue-200 block relative">
      <div className="flex xl:h-full h-1 xl:py-0 py-2 w-full align-top">
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.Deposit}
            title="Deposit"
            onClick={() => setActiveTab(AppTab.Deposit)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.Transfer}
            title="Transfer"
            onClick={() => setActiveTab(AppTab.Transfer)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.Withdraw}
            title="Withdraw"
            onClick={() => setActiveTab(AppTab.Withdraw)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.Swap}
            title="Swap"
            onClick={() => setActiveTab(AppTab.Swap)}
            disabled={swapDisabled}
            disabledTooltip={swapDisabledTooltip}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.MultiSend}
            title="Multi Send"
            onClick={() => setActiveTab(AppTab.MultiSend)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.TransferAddress}
            title="Transfer Address"
            onClick={() => setActiveTab(AppTab.TransferAddress)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.PartnerTransferAddress}
            title="Partner Transfer Address"
            onClick={() => setActiveTab(AppTab.PartnerTransferAddress)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.Bridge}
            title="Bridge"
            onClick={() => setActiveTab(AppTab.Bridge)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.PrivateBridge}
            title="Private Bridge"
            onClick={() => setActiveTab(AppTab.PrivateBridge)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.DepositAddress}
            title="Deposit Address"
            onClick={() => setActiveTab(AppTab.DepositAddress)}
          />
        </div>
        <div className={buttonClassName}>
          <TabButton
            isActive={activeTab === AppTab.TransferQuote}
            title="Transfer Quote"
            onClick={() => setActiveTab(AppTab.TransferQuote)}
          />
        </div>
      </div>
    </div>
  );
};
