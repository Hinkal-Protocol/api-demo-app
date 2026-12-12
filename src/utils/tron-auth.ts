import { ethers } from "ethers";
import {
  getEnclaveTypedDataDomain,
  getTypesForPrimary,
} from "../constants/enclave.constants";
import { getTronWeb, tronBase58ToHex } from "./tron-wallet";
import type { TransferBridgeParams, EnclaveTxAuthFields, RecoverStuckBalanceParams } from "./types";
import { recoverStuckBalanceTypedValue, transferAddressPrimaryType, transferAddressTypedValue } from "./enclave-auth";
import type { Recipient } from "./multiSend";
import {
  buildPrivateSendBridgeValue,
  type PrivateSendBridgeAuthParams,
} from "./enclave-auth";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const serializeBigInts = (obj: any): any => {
  if (typeof obj === "bigint") return obj.toString();
  if (Array.isArray(obj)) return obj.map(serializeBigInts);
  if (obj !== null && typeof obj === "object")
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, serializeBigInts(v)]));
  return obj;
};

const signTypedData = async (
  sessionId: string,
  primaryType: Parameters<typeof getTypesForPrimary>[0],
  chainId: number,
  buildValue: (nonce: string) => Record<string, unknown>,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const value = buildValue(nonce);
  const domain = getEnclaveTypedDataDomain(chainId);
  const types = getTypesForPrimary(primaryType, value);

  const tw = getTronWeb();
  const serializedDomain = serializeBigInts(domain);
  const serializedMessage = serializeBigInts(value);
  const signature = await tw.trx._signTypedData(serializedDomain, types, serializedMessage);
  return { sessionId, signature, nonce, timestamp: Date.now() };
};

export const buildTronDepositAuthFields = (
  sessionId: string,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "Deposit", chainId, (nonce) => ({
    nonce,
    sessionId,
    chainId: BigInt(chainId),
    tokenAmounts: tokenAddresses.map((token, i) => ({
      token: ethers.getAddress(token),
      amount: BigInt(amounts[i]),
    })).sort((a, b) => a.token.localeCompare(b.token)),
  }));

export const buildTronDepositForOtherAuthFields = (
  sessionId: string,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
  recipient: string,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "DepositForOther", chainId, (nonce) => ({
    nonce,
    sessionId,
    chainId: BigInt(chainId),
    tokenAmounts: tokenAddresses.map((token, i) => ({
      token: ethers.getAddress(token),
      amount: BigInt(amounts[i]),
    })).sort((a, b) => a.token.localeCompare(b.token)),
    recipientInfo: recipient,
  }));

export const buildTronTransferAuthFields = (
  sessionId: string,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
  recipient: string,
  feeToken?: string,
  feeAmount?: string,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "Transfer", chainId, (nonce) => {
    const value: Record<string, unknown> = {
      nonce,
      sessionId,
      chainId: BigInt(chainId),
      tokenAmounts: tokenAddresses.map((token, i) => ({
        token: ethers.getAddress(token),
        amount: BigInt(amounts[i]),
      })).sort((a, b) => a.token.localeCompare(b.token)),
      recipient,
    };

    if (feeToken) {
      value.feeToken = ethers.getAddress(feeToken);
    }
    if (feeAmount !== undefined) {
      value.feeAmount = BigInt(feeAmount);
    }

    return value;
  });

export const buildTronWithdrawAuthFields = (
  sessionId: string,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
  recipient: string,
  feeToken?: string,
  feeAmount?: string,
  ref?: string,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "Withdraw", chainId, (nonce) => {
    const value: Record<string, unknown> = {
      nonce,
      sessionId,
      chainId: BigInt(chainId),
      tokenAmounts: tokenAddresses.map((token, i) => ({
        token: ethers.getAddress(token),
        amount: BigInt(amounts[i]),
      })).sort((a, b) => a.token.localeCompare(b.token)),
      recipient,
    };

    if (feeToken) {
      value.feeToken = ethers.getAddress(feeToken);
    }
    if (feeAmount !== undefined) {
      value.feeAmount = BigInt(feeAmount);
    }
    if (ref !== undefined) {
      value.ref = ref;
    }

    return value;
  });

export const buildTronPrivateSendAuthFields = (
  sessionId: string,
  chainId: number,
  tokenAddress: string,
  recipients: Recipient[],
  feeToken?: string,
  txCompletionTime?: number,
  ref?: string,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "PrivateSend", chainId, (nonce) => {
    const value: Record<string, unknown> = {
      nonce,
      sessionId,
      chainId: BigInt(chainId),
      tokenAddress: ethers.getAddress(tokenAddress),
      recipients: [...recipients]
        .map(({ address, amount }) => ({
          recipient: ethers.getAddress(tronBase58ToHex(address)),
          amount: BigInt(amount),
        }))
        .sort((a, b) => a.recipient.localeCompare(b.recipient)),
    };

    if (feeToken) {
      value.feeToken = ethers.getAddress(feeToken);
    }
    if (txCompletionTime !== undefined) {
      value.txCompletionTime = BigInt(txCompletionTime);
    }
    if (ref !== undefined) {
      value.ref = ref;
    }

    return value;
  });

export const buildTronPrivateSendBridgeAuthFields = (
  sessionId: string,
  params: PrivateSendBridgeAuthParams,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "PrivateSendBridge", params.chainId, (nonce) =>
    buildPrivateSendBridgeValue(nonce, sessionId, params, (address) =>
      ethers.getAddress(tronBase58ToHex(address)),
    ),
  );

export const buildTronRecoverStuckBalanceAuthFields = (
  sessionId: string,
  chainId: number,
  params: RecoverStuckBalanceParams,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "RecoverStuckBalance", chainId, (nonce) =>
    recoverStuckBalanceTypedValue(nonce, sessionId, chainId, params),
  );

export const buildTronTransferAddressAuthFields = (
  sessionId: string,
  chainId: number,
  recipientAddress: string,
  bridge?: TransferBridgeParams,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, transferAddressPrimaryType(bridge), chainId, (nonce) =>
    transferAddressTypedValue(
      nonce,
      sessionId,
      chainId,
      bridge ? recipientAddress : ethers.getAddress(tronBase58ToHex(recipientAddress)),
      bridge,
    ),
  );

export const buildTronRecoverStuckBridgeBalanceAuthFields = (
  sessionId: string,
  chainId: number,
  tokenAddress: string,
  recipientAddress: string,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "RecoverStuckBridgeBalance", chainId, (nonce) => ({
    nonce,
    sessionId,
    chainId: BigInt(chainId),
    tokenAddress: ethers.getAddress(tokenAddress),
    recipient: ethers.getAddress(recipientAddress),
  }));

export const buildTronReceiveVaultRecoverAuthFields = (
  sessionId: string,
  chainId: number,
  vaultAddress: string,
  tokenAddress: string,
  recipientAddress: string,
): Promise<EnclaveTxAuthFields> =>
  signTypedData(sessionId, "ReceiveVaultRecover", chainId, (nonce) => ({
    nonce,
    sessionId,
    chainId: BigInt(chainId),
    vaultAddress,
    tokenAddress,
    recipient: recipientAddress,
  }));
