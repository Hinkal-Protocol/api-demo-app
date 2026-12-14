import { signSolanaMessage, SolanaWalletProvider } from "./solana-wallet";
import type { TransferBridgeParams, EnclaveTxAuthFields, RecoverStuckBalanceParams } from "./types";
import type { Recipient } from "./multiSend";

const DOMAIN_NAME = "Hinkal Enclave";

const buildHeader = (
  primaryType: string,
  nonce: string,
  sessionId: string,
  chainId: number,
): string =>
  `${DOMAIN_NAME}\n\nPrimary Type: ${primaryType}\nSession ID: ${sessionId}\nNonce: ${nonce}\nChain ID: ${chainId}`;

const renderTokenAmounts = (
  tokenAddresses: string[],
  amounts: string[],
): string => {
  const pairs = tokenAddresses
    .map((tokenAddress, i) => ({ tokenAddress, amount: amounts[i] }))
    .sort((a, b) => a.tokenAddress.localeCompare(b.tokenAddress));
  return pairs
    .map(
      ({ tokenAddress, amount }, i) =>
        `  ${i}:\n    Token: ${tokenAddress}\n    Amount: ${amount}`,
    )
    .join("\n");
};

const renderRecipients = (recipients: Recipient[]): string => {
  const sorted = [...recipients].sort((a, b) =>
    a.address.localeCompare(b.address),
  );
  return sorted
    .map(
      ({ address, amount }, i) =>
        `  ${i}:\n    Recipient: ${address}\n    Amount: ${amount}`,
    )
    .join("\n");
};

const renderFeeFields = (feeAmount?: string): string =>
  feeAmount !== undefined ? `\nFee Amount: ${feeAmount}` : "";

const sign = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  message: string,
  nonce: string,
): Promise<EnclaveTxAuthFields> => {
  const hexSig = await signSolanaMessage(provider, message);
  return {
    sessionId,
    signature: hexSig.startsWith("0x") ? hexSig : `0x${hexSig}`,
    nonce,
    timestamp: Date.now(),
  };
};

export const buildSolanaDepositAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("Deposit", nonce, sessionId, chainId)}` +
    `\nToken Amounts:\n${renderTokenAmounts(tokenAddresses, amounts)}`;
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaDepositForOtherAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
  recipient: string,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("DepositForOther", nonce, sessionId, chainId)}` +
    `\nToken Amounts:\n${renderTokenAmounts(tokenAddresses, amounts)}` +
    `\nRecipient Info: ${recipient}`;
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaTransferAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
  recipientAddress: string,
  feeAmount?: string,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("Transfer", nonce, sessionId, chainId)}` +
    `\nToken Amounts:\n${renderTokenAmounts(tokenAddresses, amounts)}` +
    `\nRecipient: ${recipientAddress}` +
    renderFeeFields(feeAmount);
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaWithdrawAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
  recipientAddress: string,
  feeAmount?: string,
  ref?: string,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("Withdraw", nonce, sessionId, chainId)}` +
    `\nToken Amounts:\n${renderTokenAmounts(tokenAddresses, amounts)}` +
    `\nRecipient: ${recipientAddress}` +
    renderFeeFields(feeAmount) +
    `${ref !== undefined ? `\nRef: ${ref}` : ""}`;
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaPrivateSendAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  tokenAddress: string,
  recipients: Recipient[],
  feeToken?: string,
  txCompletionTime?: number,
  ref?: string,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("PrivateSend", nonce, sessionId, chainId)}` +
    `\nToken Address: ${tokenAddress}` +
    `\nRecipients:\n${renderRecipients(recipients)}` +
    `\nFee Token: ${feeToken ?? ""}` +
    `\nTx Completion Time: ${txCompletionTime ?? 0}` +
    `${ref !== undefined ? `\nRef: ${ref}` : ""}`;
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaPrivateSendBridgeAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  tokenAddress: string,
  destinationChainId: number,
  destinationTokenAddress: string,
  recipients: Recipient[],
  quote: string,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("PrivateSendBridge", nonce, sessionId, chainId)}` +
    `\nToken Address: ${tokenAddress}` +
    `\nDestination Chain ID: ${destinationChainId}` +
    `\nDestination Token Address: ${destinationTokenAddress}` +
    `\nRecipients:\n${renderRecipients(recipients)}` +
    `\nQuote: ${quote}`;
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaSwapAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  tokenAddresses: string[],
  amounts: string[],
  externalActionId: string,
  swapData: string,
  feeAmount?: string,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("Swap", nonce, sessionId, chainId)}` +
    `\nToken Amounts:\n${renderTokenAmounts(tokenAddresses, amounts)}` +
    `\nExternal Action ID: ${externalActionId}` +
    `\nSwap Data: ${swapData}` +
    renderFeeFields(feeAmount);
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaRecoverStuckBalanceAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  { tokenAddress, recipientAddress, kind, vaultAddress }: RecoverStuckBalanceParams,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("RecoverStuckBalance", nonce, sessionId, chainId)}` +
    `\nToken Address: ${tokenAddress}` +
    `\nRecipient: ${recipientAddress}` +
    `\nKind: ${kind}` +
    `\nVault Address: ${vaultAddress ?? ""}`;
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaTransferAddressAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  recipientAddress: string,
  bridge?: TransferBridgeParams,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("TransferAddress", nonce, sessionId, chainId)}` +
    `\nRecipient: ${recipientAddress}` +
    (bridge
      ? `\nDestination Chain ID: ${bridge.destinationChainId}` +
        `\nDestination Token Address: ${bridge.destinationTokenAddress}` +
        (bridge.slippagePercentage !== undefined ? `\nSlippage Percentage: ${bridge.slippagePercentage}` : "")
      : "");
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaRecoverStuckBridgeBalanceAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  tokenAddress: string,
  recipientAddress: string,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("RecoverStuckBridgeBalance", nonce, sessionId, chainId)}` +
    `\nToken Address: ${tokenAddress}` +
    `\nRecipient: ${recipientAddress}`;
  return sign(sessionId, provider, message, nonce);
};

export const buildSolanaReceiveVaultRecoverAuthFields = async (
  sessionId: string,
  provider: SolanaWalletProvider,
  chainId: number,
  vaultAddress: string,
  tokenAddress: string,
  recipientAddress: string,
): Promise<EnclaveTxAuthFields> => {
  const nonce = crypto.randomUUID();
  const message =
    `${buildHeader("ReceiveVaultRecover", nonce, sessionId, chainId)}` +
    `\nVault Address: ${vaultAddress}` +
    `\nToken Address: ${tokenAddress}` +
    `\nRecipient: ${recipientAddress}`;
  return sign(sessionId, provider, message, nonce);
};
