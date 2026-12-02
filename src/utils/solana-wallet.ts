import { Connection, PublicKey, VersionedTransaction } from "@solana/web3.js";
import { getWallets } from "@wallet-standard/app";
import type { ERC20Token } from "../types";


export const SOLANA_MAINNET_CHAIN_ID = 501;
export const SOLANA_NATIVE_ADDRESS = "11111111111111111111111111111111";
// Through the Vite dev proxy (vite.config.ts): publicnode blocks direct browser calls.
const SOLANA_RPC = `${window.location.origin}/solana-rpc`;

// LOCAL TEST ONLY: solanaLocalnet (102) and the local validator; mainnet is 501 / publicnode.
// export const SOLANA_MAINNET_CHAIN_ID = 102;
// export const SOLANA_NATIVE_ADDRESS = "11111111111111111111111111111111";
// const SOLANA_RPC = "http://127.0.0.1:8899";
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
);
const SOLANA_MAINNET_CHAIN = "solana:mainnet";

/** Native SOL balance in lamports, read from the demo's RPC rather than the wallet's network. */
export const getSolanaBalance = async (address: string): Promise<bigint> =>
  BigInt(await new Connection(SOLANA_RPC, "confirmed").getBalance(new PublicKey(address)));

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    phantom?: { solana?: any };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    solflare?: any;
  }
}

export type SolanaWalletProvider = "phantom" | "solflare" | "metamask";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getPhantom = (): any => {
  const p = window.phantom?.solana;
  if (!p)
    throw new Error(
      "Phantom wallet not found. Please install the Phantom extension.",
    );
  return p;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getSolflare = (): any => {
  const s = window.solflare;
  if (!s)
    throw new Error(
      "Solflare wallet not found. Please install the Solflare extension.",
    );
  return s;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getMetaMaskSolanaWallet = (): any => {
  const { get } = getWallets();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wallet = (get() as any[]).find((w) => w.name === "MetaMask");
  if (!wallet) {
    throw new Error(
      "MetaMask not found. Please install MetaMask and ensure Solana is enabled.",
    );
  }
  return wallet;
};

export const isSolanaChain = (chainId: number): boolean =>
  chainId === SOLANA_MAINNET_CHAIN_ID;

export const connectSolanaWallet = async (
  provider: SolanaWalletProvider,
): Promise<{ address: string; chainId: number }> => {
  if (provider === "metamask") {
    const wallet = getMetaMaskSolanaWallet();
    const connectFeature = wallet.features["standard:connect"];
    if (!connectFeature)
      throw new Error("MetaMask does not support standard:connect for Solana.");
    const { accounts } = await connectFeature.connect();
    const solanaAccount = accounts.find(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (a: any) => a.chains?.some((c: string) => c.startsWith("solana:")),
    );
    if (!solanaAccount) throw new Error("No Solana account found in MetaMask.");
    return { address: solanaAccount.address, chainId: SOLANA_MAINNET_CHAIN_ID };
  }

  const wallet = provider === "phantom" ? getPhantom() : getSolflare();
  if (!wallet.isConnected) {
    await wallet.connect();
  }
  const publicKey: PublicKey = wallet.publicKey;
  if (!publicKey) throw new Error("No Solana account connected.");
  return { address: publicKey.toBase58(), chainId: SOLANA_MAINNET_CHAIN_ID };
};

export const signSolanaMessage = async (
  provider: SolanaWalletProvider,
  message: string,
): Promise<string> => {
  const encoded = new TextEncoder().encode(message);

  if (provider === "metamask") {
    const wallet = getMetaMaskSolanaWallet();
    const signFeature = wallet.features["solana:signMessage"];
    if (!signFeature)
      throw new Error("MetaMask does not support solana:signMessage.");
    // Get connected account
    const connectFeature = wallet.features["standard:connect"];
    const { accounts } = await connectFeature.connect({ silent: true });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const account = accounts.find((a: any) =>
      a.chains?.some((c: string) => c.startsWith("solana:")),
    );
    if (!account) throw new Error("No Solana account in MetaMask.");
    const [result] = await signFeature.signMessage({
      account,
      message: encoded,
    });
    return Buffer.from(result.signature).toString("hex");
  }

  const wallet = provider === "phantom" ? getPhantom() : getSolflare();
  const result = await wallet.signMessage(encoded, "utf8");
  // Phantom: { signature: Uint8Array }, Solflare: { signature: Uint8Array } or Uint8Array
  const sigBytes: Uint8Array = result?.signature ?? result;
  return Buffer.from(sigBytes).toString("hex");
};

export const broadcastSolanaTransaction = async (
  provider: SolanaWalletProvider,
  serializedTxBase64: string,
): Promise<string> => {
  const txBytes = Buffer.from(serializedTxBase64, "base64");
  const connection = new Connection(SOLANA_RPC, "confirmed");

  if (provider === "metamask") {
    const wallet = getMetaMaskSolanaWallet();
    const signTxFeature = wallet.features["solana:signTransaction"];
    if (!signTxFeature)
      throw new Error("MetaMask does not support solana:signTransaction.");
    const connectFeature = wallet.features["standard:connect"];
    const { accounts } = await connectFeature.connect({ silent: true });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const account = accounts.find((a: any) =>
      a.chains?.some((c: string) => c.startsWith("solana:")),
    );
    if (!account) throw new Error("No Solana account in MetaMask.");
    const [result] = await signTxFeature.signTransaction({
      account,
      transaction: txBytes,
      chain: SOLANA_MAINNET_CHAIN,
    });
    const signature = await connection.sendRawTransaction(
      result.signedTransaction,
    );
    return signature;
  }

  const wallet = provider === "phantom" ? getPhantom() : getSolflare();
  const tx = VersionedTransaction.deserialize(new Uint8Array(txBytes));
  const signed = await wallet.signTransaction(tx);
  const signature = await connection.sendRawTransaction(signed.serialize());
  return signature;
};

export const getSolanaNativeBalance = async (
  address: string,
): Promise<bigint> => {
  const connection = new Connection(SOLANA_RPC, "confirmed");
  const lamports = await connection.getBalance(new PublicKey(address));
  return BigInt(lamports);
};

export const getSolanaTokenBalance = async (
  tokenMintAddress: string,
  ownerAddress: string,
): Promise<bigint> => {
  const connection = new Connection(SOLANA_RPC, "confirmed");
  const mint = new PublicKey(tokenMintAddress);
  const owner = new PublicKey(ownerAddress);
  const mintInfo = await connection.getAccountInfo(mint);
  if (!mintInfo) return 0n;
  const [ata] = PublicKey.findProgramAddressSync(
    [owner.toBuffer(), mintInfo.owner.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
  const { value } = await connection.getParsedAccountInfo(ata);
  const data = value?.data;
  if (!data || !("parsed" in data)) return 0n;
  return BigInt(data.parsed.info.tokenAmount.amount);
};

const TOKEN_PROGRAM_ID = new PublicKey(
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
);
const TOKEN_2022_PROGRAM_ID = new PublicKey(
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
);
// publicnode rejects getMultipleAccounts with more than 10 keys.
const MAX_ACCOUNTS_PER_REQUEST = 10;

// Balances for a whole token list (same order), batched with
// getMultipleAccounts instead of 2 RPC calls per token.
export const getSolanaBalances = async (
  ownerAddress: string,
  tokens: ERC20Token[],
): Promise<bigint[]> => {
  // No 429 retries: the next poll retries anyway, retries only add load.
  const connection = new Connection(SOLANA_RPC, {
    commitment: "confirmed",
    disableRetryOnRateLimit: true,
    fetch: (input, init) =>
      fetch(input, { ...init, signal: AbortSignal.timeout(20_000) }),
  });
  const owner = new PublicKey(ownerAddress);
  const keys = tokens.map(({ erc20TokenAddress, is2022Program }) =>
    erc20TokenAddress === SOLANA_NATIVE_ADDRESS
      ? owner
      : PublicKey.findProgramAddressSync(
          [
            owner.toBuffer(),
            (is2022Program
              ? TOKEN_2022_PROGRAM_ID
              : TOKEN_PROGRAM_ID
            ).toBuffer(),
            new PublicKey(erc20TokenAddress).toBuffer(),
          ],
          ASSOCIATED_TOKEN_PROGRAM_ID,
        )[0],
  );
  const requests = [];
  for (let i = 0; i < keys.length; i += MAX_ACCOUNTS_PER_REQUEST) {
    requests.push(
      await connection.getMultipleParsedAccounts(
        keys.slice(i, i + MAX_ACCOUNTS_PER_REQUEST),
      ),
    );
  }
  const accounts = requests.flatMap(({ value }) => value);
  return accounts.map((account, i) => {
    if (!account) return 0n;
    if (tokens[i].erc20TokenAddress === SOLANA_NATIVE_ADDRESS) {
      return BigInt(account.lamports);
    }
    return "parsed" in account.data
      ? BigInt(account.data.parsed.info.tokenAmount.amount)
      : 0n;
  });
};
