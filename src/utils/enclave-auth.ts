import { ethers } from "ethers";
import {
  type EnclaveTypedDataPrimaryType,
  getEnclaveTypedDataDomain,
  getTypesForPrimary,
} from "../constants/enclave.constants";
import { EnclaveSessionAuthMode } from "./auth";
import { requestSignatureGetHeader, requestSignaturePostHeader, sessionBodyParams, sessionQueryParams } from "./request-signature";
import type { Auth, TransferBridgeParams, EnclaveTxAuthFields, RecoverStuckBalanceParams, TxSessionAuth } from "./types";
import { Recipient } from "./multiSend";

type TokenAmountPair = { token: string; amount: string };

const normalizeTokenAmountPairs = (
  tokenAddresses: string[],
  amounts: string[],
): TokenAmountPair[] => {
  if (tokenAddresses.length !== amounts.length) {
    throw new Error("tokenAddresses and amounts must have the same length");
  }
  return tokenAddresses
    .map((token, index) => ({
      token: ethers.getAddress(token),
      amount: amounts[index],
    }))
    .sort((a, b) => a.token.localeCompare(b.token));
};

const toTokenAmountValues = (pairs: TokenAmountPair[]) =>
  pairs.map(({ token, amount }) => ({
    token,
    amount: BigInt(amount),
  }));

const buildTokenAmountsBase = (
  nonce: string,
  sessionId: string,
  params: { chainId: number; tokenAddresses: string[]; amounts: string[] },
) => ({
  nonce,
  sessionId,
  chainId: BigInt(params.chainId),
  tokenAmounts: toTokenAmountValues(normalizeTokenAmountPairs(params.tokenAddresses, params.amounts)),
});

export const buildAuthPost = async (
  session: TxSessionAuth,
  chainId: number,
  routePath: string,
  txData: Record<string, unknown>,
  buildTypedDataAuth: () => Promise<EnclaveTxAuthFields>,
): Promise<{
  body: Record<string, unknown>;
  bodyJson: string;
  headers: Record<string, string>;
  requestNonce: string;
}> => {
  if (session.authMode === EnclaveSessionAuthMode.Normal) {
    const body = { ...sessionBodyParams(session, chainId), ...txData };
    const bodyJson = JSON.stringify(body);
    return {
      body,
      bodyJson,
      headers: {
        "Content-Type": "application/json",
        ...(await requestSignaturePostHeader(session, routePath, body)),
      },
      requestNonce: body.nonce,
    };
  }

  const authFields = await buildTypedDataAuth();
  const body = { ...authFields, chainId, ...txData };
  const bodyJson = JSON.stringify(body);
  return {
    body,
    bodyJson,
    headers: { "Content-Type": "application/json" },
    requestNonce: authFields.nonce,
  };
};

const signEnclaveTypedData = async (
  sessionId: string,
  signer: ethers.Signer,
  primaryType: EnclaveTypedDataPrimaryType,
  chainId: number,
  buildMessage: (nonce: string) => Record<string, unknown>,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const value = buildMessage(nonce);
  const signature = await signer.signTypedData(
    getEnclaveTypedDataDomain(chainId),
    getTypesForPrimary(primaryType, value),
    value,
  );
  return {
    sessionId,
    signature,
    nonce,
    timestamp: Date.now(),
  };
};

export const buildDepositAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  primaryType: "Deposit" | "ProoflessDeposit",
  params: { chainId: number; tokenAddresses: string[]; amounts: string[] },
) =>
  signEnclaveTypedData(
    sessionId,
    signer,
    primaryType,
    params.chainId,
    (nonce) => buildTokenAmountsBase(nonce, sessionId, params),
  );

export const buildDepositForOtherAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: { chainId: number; tokenAddresses: string[]; amounts: string[]; recipient: string },
) =>
  signEnclaveTypedData(
    sessionId,
    signer,
    "DepositForOther",
    params.chainId,
    (nonce) => ({
      ...buildTokenAmountsBase(nonce, sessionId, params),
      recipientInfo: params.recipient,
    }),
  );

export const buildTransferAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: {
    chainId: number;
    tokenAddresses: string[];
    amounts: string[];
    recipient: string;
    feeToken?: string;
    feeAmount?: string;
  },
) =>
  signEnclaveTypedData(sessionId, signer, "Transfer", params.chainId, (nonce) => {
    const value: Record<string, unknown> = {
      ...buildTokenAmountsBase(nonce, sessionId, params),
      recipient: params.recipient,
    };

    if (params.feeToken) {
      value.feeToken = ethers.getAddress(params.feeToken);
    }
    if (params.feeAmount !== undefined) {
      value.feeAmount = BigInt(params.feeAmount);
    }

    return value;
  });

export const buildWithdrawAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: {
    chainId: number;
    tokenAddresses: string[];
    amounts: string[];
    recipient: string;
    feeToken?: string;
    feeAmount?: string;
    ref?: string;
  },
) =>
  signEnclaveTypedData(sessionId, signer, "Withdraw", params.chainId, (nonce) => {
    const value: Record<string, unknown> = {
      ...buildTokenAmountsBase(nonce, sessionId, params),
      recipient: params.recipient,
    };

    if (params.feeToken) {
      value.feeToken = ethers.getAddress(params.feeToken);
    }
    if (params.feeAmount !== undefined) {
      value.feeAmount = BigInt(params.feeAmount);
    }
    if (params.ref !== undefined) {
      value.ref = params.ref;
    }

    return value;
  });

// Signed as the body sends them; vaultAddress is "" for every kind but vault.
export const recoverStuckBalanceTypedValue = (
  nonce: string,
  sessionId: string,
  chainId: number,
  params: RecoverStuckBalanceParams,
): Record<string, unknown> => ({
  nonce,
  sessionId,
  chainId: BigInt(chainId),
  tokenAddress: params.tokenAddress,
  // The enclave checksums a hex recipient before rebuilding the typed data.
  recipient: ethers.isAddress(params.recipientAddress)
    ? ethers.getAddress(params.recipientAddress)
    : params.recipientAddress,
  kind: params.kind,
  vaultAddress: params.vaultAddress ?? "",
});

export const buildRecoverStuckBalanceAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  chainId: number,
  params: RecoverStuckBalanceParams,
) =>
  signEnclaveTypedData(sessionId, signer, "RecoverStuckBalance", chainId, (nonce) =>
    recoverStuckBalanceTypedValue(nonce, sessionId, chainId, params),
  );

export const transferAddressPrimaryType = (bridge?: TransferBridgeParams) =>
  bridge ? "TransferAddressBridge" : "TransferAddress";

// A bridged recipient lives on the destination chain, so it is signed as a plain string.
export const transferAddressTypedValue = (
  nonce: string,
  sessionId: string,
  chainId: number,
  recipient: string,
  bridge?: TransferBridgeParams,
): Record<string, unknown> => ({
  nonce,
  sessionId,
  chainId: BigInt(chainId),
  recipient,
  ...(bridge && {
    destinationChainId: BigInt(bridge.destinationChainId),
    destinationTokenAddress: bridge.destinationTokenAddress,
    ...(bridge.slippagePercentage !== undefined && { slippagePercentage: bridge.slippagePercentage }),
  }),
});

export const buildTransferAddressAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: { chainId: number; recipientAddress: string; bridge?: TransferBridgeParams },
) =>
  signEnclaveTypedData(sessionId, signer, transferAddressPrimaryType(params.bridge), params.chainId, (nonce) =>
    transferAddressTypedValue(
      nonce,
      sessionId,
      params.chainId,
      params.bridge ? params.recipientAddress : ethers.getAddress(params.recipientAddress),
      params.bridge,
    ),
  );

export const buildRecoverStuckBridgeBalanceAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: {
    chainId: number;
    tokenAddress: string;
    recipientAddress: string;
  },
) =>
  signEnclaveTypedData(
    sessionId,
    signer,
    "RecoverStuckBridgeBalance",
    params.chainId,
    (nonce) => ({
      nonce,
      sessionId,
      chainId: BigInt(params.chainId),
      tokenAddress: ethers.getAddress(params.tokenAddress),
      recipient: ethers.getAddress(params.recipientAddress),
    }),
  );

export const buildReceiveVaultRecoverAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: {
    chainId: number;
    vaultAddress: string;
    tokenAddress: string;
    recipientAddress: string;
  },
) =>
  signEnclaveTypedData(
    sessionId,
    signer,
    "ReceiveVaultRecover",
    params.chainId,
    (nonce) => ({
      nonce,
      sessionId,
      chainId: BigInt(params.chainId),
      vaultAddress: params.vaultAddress,
      tokenAddress: params.tokenAddress,
      recipient: ethers.getAddress(params.recipientAddress),
    }),
  );

export const buildSwapAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: {
    chainId: number;
    tokenAddresses: string[];
    amounts: string[];
    externalActionId: string;
    swapData: string;
    feeToken?: string;
    feeAmount?: string;
  },
) =>
  signEnclaveTypedData(sessionId, signer, "Swap", params.chainId, (nonce) => {
    const value: Record<string, unknown> = {
      ...buildTokenAmountsBase(nonce, sessionId, params),
      externalActionId: params.externalActionId,
      swapData: params.swapData,
    };

    if (params.feeToken) {
      value.feeToken = ethers.getAddress(params.feeToken);
    }
    if (params.feeAmount !== undefined) {
      value.feeAmount = BigInt(params.feeAmount);
    }

    return value;
  });

export const buildDepositAndWithdrawAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: {
    chainId: number;
    tokenAddress: string;
    recipients: Recipient[];
    feeToken?: string;
    txCompletionTime?: number;
    ref?: string;
  },
) =>
  signEnclaveTypedData(
    sessionId,
    signer,
    "PrivateSend",
    params.chainId,
    (nonce) => {
      const value: Record<string, unknown> = {
        nonce,
        sessionId,
        chainId: BigInt(params.chainId),
        tokenAddress: params.tokenAddress,
        // Must match the server's normalizeDepositAndWithdrawRecipients:
        // checksum each address, then sort by it (enclaveTypedData.ts).
        recipients: params.recipients
          .map(({ address, amount }) => ({
            recipient: ethers.getAddress(address),
            amount: BigInt(amount),
          }))
          .sort((a, b) => a.recipient.localeCompare(b.recipient)),
      };

      if (params.feeToken) {
        value.feeToken = ethers.getAddress(params.feeToken);
      }
      if (params.txCompletionTime !== undefined) {
        value.txCompletionTime = BigInt(params.txCompletionTime);
      }
      if (params.ref !== undefined) {
        value.ref = params.ref;
      }

      return value;
    },
  );

// Bridge recipients are signed as plain strings (they can be non-EVM addresses): exactly as sent,
// sorted the same way as the server's sortRecipientsByAddress.
export const toBridgeRecipientValues = (recipients: Recipient[]) =>
  [...recipients]
    .sort((a, b) => a.address.localeCompare(b.address))
    .map(({ address, amount }) => ({
      recipient: address,
      amount: BigInt(amount),
    }));

export type PrivateSendBridgeAuthParams = {
  chainId: number;
  tokenAddress: string;
  destinationChainId: number;
  destinationTokenAddress: string;
  recipients: Recipient[];
  quote: string;
};

export const buildPrivateSendBridgeValue = (
  nonce: string,
  sessionId: string,
  params: PrivateSendBridgeAuthParams,
  normalizeTokenAddress: (address: string) => string,
): Record<string, unknown> => ({
  nonce,
  sessionId,
  chainId: BigInt(params.chainId),
  tokenAddress: normalizeTokenAddress(params.tokenAddress),
  destinationChainId: BigInt(params.destinationChainId),
  destinationTokenAddress: params.destinationTokenAddress,
  recipients: toBridgeRecipientValues(params.recipients),
  quote: params.quote,
});

export const buildPrivateSendBridgeAuthFields = (
  sessionId: string,
  signer: ethers.Signer,
  params: PrivateSendBridgeAuthParams,
) =>
  signEnclaveTypedData(
    sessionId,
    signer,
    "PrivateSendBridge",
    params.chainId,
    (nonce) =>
      buildPrivateSendBridgeValue(nonce, sessionId, params, ethers.getAddress),
  );

type QueryParamValue = string | string[];

const appendQueryParams = (
  search: URLSearchParams,
  params: Record<string, QueryParamValue>,
): void => {
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, item);
    } else {
      search.append(key, value);
    }
  }
};

export const buildAuthGet = async (
  auth: Auth,
  routePath: string,
  params: Record<string, QueryParamValue> = {},
): Promise<{
  queryString: string;
  headers: Record<string, string>;
  requestNonce: string;
}> => {
  const base = sessionQueryParams(auth, auth.chainId);
  const search = new URLSearchParams();
  appendQueryParams(search, { ...base, ...params });
  const queryString = search.toString();
  return {
    queryString,
    requestNonce: base.nonce,
    headers: await requestSignatureGetHeader(auth, routePath, queryString),
  };
};
