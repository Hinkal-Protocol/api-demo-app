export enum AppTab {
  Deposit,
  Transfer,
  Withdraw,
  Swap,
  MultiSend,
  TransferAddress,
  PartnerTransferAddress,
  Bridge,
  PrivateBridge,
  DepositAddress,
  TransferQuote,
}

export enum WalletType {
  Evm = "evm",
  Tron = "tron",
  Solana = "solana",
}

export interface ERC20Token {
  chainId: number;
  erc20TokenAddress: string;
  wrappedErc20TokenAddress?: string;
  underlyingErc20TokenAddress?: string;
  name: string;
  symbol: string;
  decimals: number;
  nftTokenType?: string;
  logoURI?: string;
  logoURIs?: string[];
  whitelisted?: boolean;
  isCustom?: true;
  tokenIds?: string[];
  approvalType?: ApprovalType;
  isVolatile?: boolean;
  sharedAddress?: string;
  isPendleToken?: boolean;
  isHToken?: boolean;
  hasHToken?: boolean;
  aaveToken?: boolean;
  allowanceStorageOffset?: number;
  balanceStorageOffset?: number;
  isVyper?: boolean;
  isSpam?: boolean;
  is2022Program?: boolean;
}

export enum ApprovalType {
  Classic,
  ERC20Permit,
  DAIPermit,
}

export interface TokenBalance {
  chainId: number;
  tokenAddress: string;
  balance: string;
}

export type StuckBalanceKind = "utxo" | "bridge" | "vault";

/** One token's stuck total and where it sits; vaultAddress only on vault sources. */
export interface StuckBalance extends TokenBalance {
  sources: { kind: StuckBalanceKind; amount: string; vaultAddress?: string }[];
}

export interface NFT {
  tokenId: number;
  image?: string;
  name?: string;
  timestamp?: string;
}

export type Network = {
  chainId: number;
  name: string;
  fetchRpcUrl: string;
  balanceRpcUrl?: string;
};

export enum ScheduleDelayOption {
  INSTANTLY = "Instantly",
  FIFTEEN_MINUTES = "15m",
  THIRTY_MINUTES = "30m",
  ONE_HOUR = "1hr",
  TWENTY_FOUR_HOURS = "24hrs",
}

export type SVGIconType = React.FunctionComponent<
  React.SVGAttributes<SVGElement>
>;

export type ReceiveVaultRecord = {
  index: number;
  network: string;
  version: string;
  vaultAddress: string;
};

export type ReceiveVaultBlockedFund = {
  record: ReceiveVaultRecord;
  token: ERC20Token;
  amount: string;
  reason: string;
};
