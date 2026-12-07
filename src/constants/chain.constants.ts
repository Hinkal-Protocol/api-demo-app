import { Network } from "../types";

export const chainIds = {
  polygon: 137,
  arbMainnet: 42161,
  ethMainnet: 1,
  base: 8453,
  bnbMainnet: 56,
  tempo: 4217,
  robinhood: 4663,
  arcMainnet: 5042,
  arcTestnet: 5042002,
  tronNile: 3448148188,
  tronLocalnet: 103,
  tronMainnet: 728126428,
  solanaMainnet: 501,
  solanaLocalnet: 102, // LOCAL TEST ONLY
  // Bridge destinations only: no Hinkal wallet or balance on these.
  avalanche: 43114,
  cronos: 25,
  monad: 143,
  plasma: 9745,
  ink: 57073,
  hyperEvm: 999,
  hyperCore: 1337,
};

export const SWAP_EXCLUDED_CHAINS: number[] = [chainIds.arcTestnet];

export const OPENFORT_UNSUPPORTED_CHAINS: number[] = [chainIds.arcTestnet];

export const networkRegistry: Record<number, Network> = {
  [chainIds.ethMainnet]: {
    name: "Ethereum",
    chainId: chainIds.ethMainnet,
    fetchRpcUrl: "https://ethereum-rpc.publicnode.com",
  },
  [chainIds.arbMainnet]: {
    name: "Arbitrum",
    chainId: chainIds.arbMainnet,
    fetchRpcUrl: "https://arb1.arbitrum.io/rpc",
  },
  // LOCAL TEST ONLY: hardhat node.
  31337: {
    name: "Localhost",
    chainId: 31337,
    fetchRpcUrl: "http://127.0.0.1:8545",
  },
  [chainIds.polygon]: {
    name: "Polygon",
    chainId: chainIds.polygon,
    fetchRpcUrl: "https://polygon-bor-rpc.publicnode.com",
  },
  [chainIds.base]: {
    name: "Base",
    chainId: chainIds.base,
    fetchRpcUrl: "https://mainnet.base.org",
    balanceRpcUrl: "https://base-rpc.publicnode.com",
  },
  [chainIds.bnbMainnet]: {
    name: "BNB",
    chainId: chainIds.bnbMainnet,
    fetchRpcUrl: "https://bsc-rpc.publicnode.com",
  },
  [chainIds.tempo]: {
    name: "Tempo",
    chainId: chainIds.tempo,
    fetchRpcUrl: "https://rpc.tempo.xyz",
  },
  [chainIds.arcMainnet]: {
    name: "Arc",
    chainId: chainIds.arcMainnet,
    fetchRpcUrl: "https://rpc.mainnet.arc.io",
  },
  [chainIds.arcTestnet]: {
    name: "Arc Testnet",
    chainId: chainIds.arcTestnet,
    fetchRpcUrl: "https://rpc.testnet.arc.network",
  },
  [chainIds.tronNile]: {
    name: "Tron Nile",
    chainId: chainIds.tronNile,
    fetchRpcUrl: "https://nile.trongrid.io",
  },
  [chainIds.tronMainnet]: {
    name: "Tron Mainnet",
    chainId: chainIds.tronMainnet,
    fetchRpcUrl: "https://api.trongrid.io",
  },
  [chainIds.solanaMainnet]: {
    name: "Solana",
    chainId: chainIds.solanaMainnet,
    fetchRpcUrl: "https://solana-rpc.publicnode.com",
  },
  [chainIds.robinhood]: {
    name: "Robinhood",
    chainId: chainIds.robinhood,
    fetchRpcUrl: "https://rpc.mainnet.chain.robinhood.com",
  },
  [chainIds.avalanche]: {
    name: "Avalanche",
    chainId: chainIds.avalanche,
    fetchRpcUrl: "https://api.avax.network/ext/bc/C/rpc",
  },
  [chainIds.cronos]: {
    name: "Cronos",
    chainId: chainIds.cronos,
    fetchRpcUrl: "https://evm.cronos.org",
  },
  [chainIds.monad]: {
    name: "Monad",
    chainId: chainIds.monad,
    fetchRpcUrl: "https://rpc.monad.xyz",
  },
  [chainIds.plasma]: {
    name: "Plasma",
    chainId: chainIds.plasma,
    fetchRpcUrl: "https://rpc.plasma.to",
  },
  [chainIds.ink]: {
    name: "Ink",
    chainId: chainIds.ink,
    fetchRpcUrl: "https://rpc-gel.inkonchain.com",
  },
  [chainIds.hyperEvm]: {
    name: "HyperEVM",
    chainId: chainIds.hyperEvm,
    fetchRpcUrl: "https://rpc.hyperliquid.xyz/evm",
  },
  [chainIds.hyperCore]: {
    name: "HyperCore",
    chainId: chainIds.hyperCore,
    fetchRpcUrl: "https://api.hyperliquid.xyz",
  },
  // LOCAL TEST ONLY
  [chainIds.solanaLocalnet]: {
    name: "Solana Localnet",
    chainId: chainIds.solanaLocalnet,
    fetchRpcUrl: "http://127.0.0.1:8899",
  },
};

export const TRON_CHAIN_IDS = [
  chainIds.tronNile,
  chainIds.tronMainnet,
  chainIds.tronLocalnet,
];
