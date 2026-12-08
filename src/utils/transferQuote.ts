import { ethers } from "ethers";
import { zeroAddress } from "../constants";
import { ERC20_ABI } from "../constants/erc20.constants";
import { enclaveFetch } from "./enclaveApi";
import { getErc20Balance, getEthersSigner, getNativeBalance, sendTx } from "./ethers-wallet";
import { isSolanaChain } from "./solana-wallet";
import { TRON_NILE_CHAIN_ID, isTronChain } from "./tron-wallet";
import type { ReceiveVaultNetwork } from "./types";

export type TransferQuoteMode = "send-exact" | "receive-exact" | "send-range" | "send-any";

export type TransferQuoteRequest = {
  preview: boolean;
  mode: TransferQuoteMode;
  originChainId: number;
  originTokenAddress: string;
  destinationChainId: number;
  destinationTokenAddress: string;
  amount?: string;
  recipientAddress: string;
  refundTo: string;
  slippagePercentage?: string;
  expiresAt?: number;
};

export type TransferQuote = {
  sendAmount: string;
  sendAmountDecimal: string;
  minSendAmount: string;
  receiveAmount: string;
  receiveAmountDecimal: string;
  minReceiveAmount: string;
  fee: string;
  refundFee?: string;
  durationSeconds: number;
  acceptedChainIds: number[];
  transferAddress?: string;
  expiresAt?: number;
};

export type TransferQuoteResult = {
  quoteId: string;
  issuedAt: number;
  request: TransferQuoteRequest;
  quote: TransferQuote;
  signature: string;
};

export const networkOfChain = (chainId: number): ReceiveVaultNetwork => {
  if (isSolanaChain(chainId)) return "solana";
  if (chainId === TRON_NILE_CHAIN_ID) return "tron-nile";
  if (isTronChain(chainId)) return "tron";
  return "evm";
};

export const createTransferQuote = async (request: TransferQuoteRequest): Promise<TransferQuoteResult> => {
  const { res, data } = await enclaveFetch<({ success: true } & TransferQuoteResult) | { error?: string }>(
    "/partner/transfer-quote",
    undefined,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    },
  );
  if (!res.ok || !("success" in data && data.success)) {
    throw new Error((data as { error?: string }).error ?? `Transfer quote failed (${res.status})`);
  }
  return data;
};

const isNative = (tokenAddress: string) => tokenAddress.toLowerCase() === zeroAddress.toLowerCase();

export const getAddressTokenBalance = (chainId: number, tokenAddress: string, address: string): Promise<bigint> =>
  isNative(tokenAddress) ? getNativeBalance(chainId, address) : getErc20Balance(chainId, tokenAddress, address);

export const payTransferAddress = async (
  chainId: number,
  tokenAddress: string,
  to: string,
  amount: bigint,
): Promise<string> => {
  const signer = await getEthersSigner(chainId);
  const walletChainId = Number((await signer.provider!.getNetwork()).chainId);
  if (walletChainId !== chainId) throw new Error(`Switch the wallet to chain ${chainId} (it is on ${walletChainId})`);
  const receipt = isNative(tokenAddress)
    ? await sendTx(signer, { to, value: amount })
    : await sendTx(signer, {
        to: tokenAddress,
        data: new ethers.Interface(ERC20_ABI).encodeFunctionData("transfer", [to, amount]),
      });
  return receipt.hash;
};
