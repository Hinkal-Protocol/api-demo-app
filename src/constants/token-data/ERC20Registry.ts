import arbMainnetRegistry from "./arbMainnetRegistry.json";
import ethMainnetRegistry from "./ethMainnetRegistry.json";
import baseRegistry from "./baseRegistry.json";
import bnbMainnetRegistry from "./bnbMainnetRegistry.json";
import polygonRegistry from "./polygonRegistry.json";
import arcMainnetRegistry from "./arcMainnetRegistry.json";
import arcTestnetRegistry from "./arcTestnetRegistry.json";
import tronNileRegistry from "./tronNileRegistry.json";
import tronMainnetRegistry from "./tronMainnetRegistry.json";
import solanaMainnetRegistry from "./solanaMainnetRegistry.json";
import tempoRegistry from "./tempoRegistry.json";
import robinhoodRegistry from "./robinhoodRegistry.json";
import avalancheRegistry from "./avalancheRegistry.json";
import cronosRegistry from "./cronosRegistry.json";
import monadRegistry from "./monadRegistry.json";
import plasmaRegistry from "./plasmaRegistry.json";
import inkRegistry from "./inkRegistry.json";
import hyperEvmRegistry from "./hyperEvmRegistry.json";
import hyperCoreRegistry from "./hyperCoreRegistry.json";
import { ERC20Token } from "../../types";
import { chainIds } from "../chain.constants";

export const getERC20Registry = (chainId: number): ERC20Token[] => {
  switch (chainId) {
    case chainIds.polygon:
      return polygonRegistry.networkRegistry as ERC20Token[];

    case chainIds.arbMainnet:
      return arbMainnetRegistry.networkRegistry as ERC20Token[];

    case chainIds.ethMainnet:
    case 31337: // LOCAL TEST ONLY: hardhat fork of mainnet, same token addresses
      return ethMainnetRegistry.networkRegistry as ERC20Token[];

    case chainIds.base:
      return baseRegistry.networkRegistry as ERC20Token[];

    case chainIds.bnbMainnet:
      return bnbMainnetRegistry.networkRegistry as ERC20Token[];

    case chainIds.arcMainnet:
      return arcMainnetRegistry.networkRegistry as ERC20Token[];

    case chainIds.arcTestnet:
      return arcTestnetRegistry.networkRegistry as ERC20Token[];

    case chainIds.tronNile:
      return tronNileRegistry.networkRegistry as ERC20Token[];

    case chainIds.tronMainnet:
      return tronMainnetRegistry.networkRegistry as ERC20Token[];

    case chainIds.solanaMainnet:
    case chainIds.solanaLocalnet: // LOCAL TEST ONLY: native SOL has the same address
      return solanaMainnetRegistry.networkRegistry as ERC20Token[];

    case chainIds.tempo:
      return tempoRegistry.networkRegistry as ERC20Token[];

    case chainIds.robinhood:
      return robinhoodRegistry.networkRegistry as ERC20Token[];

    case chainIds.avalanche:
      return avalancheRegistry.networkRegistry as ERC20Token[];

    case chainIds.cronos:
      return cronosRegistry.networkRegistry as ERC20Token[];

    case chainIds.monad:
      return monadRegistry.networkRegistry as ERC20Token[];

    case chainIds.plasma:
      return plasmaRegistry.networkRegistry as ERC20Token[];

    case chainIds.ink:
      return inkRegistry.networkRegistry as ERC20Token[];

    case chainIds.hyperEvm:
      return hyperEvmRegistry.networkRegistry as ERC20Token[];

    case chainIds.hyperCore:
      return hyperCoreRegistry.networkRegistry as ERC20Token[];

    default:
      return [];
  }
};
