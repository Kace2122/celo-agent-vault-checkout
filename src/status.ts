// Read-only status: balances + ERC-8004 identity count for the agent wallet.
import { createPublicClient, http, formatEther, formatUnits, parseAbi } from "viem";
import { celo } from "viem/chains";
import { AGENT_WALLET, RPC_URL, USDT_CELO, USDC_CELO } from "./config.js";

const WALLET = AGENT_WALLET;
const erc20 = parseAbi(["function balanceOf(address) view returns (uint256)"]);
const REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" as const;

async function main() {
  const pub = createPublicClient({ chain: celo, transport: http(RPC_URL, { retryCount: 5, retryDelay: 3000 }) });
  const [celoBal, usdtBal, usdcBal, nftBal] = await Promise.all([
    pub.getBalance({ address: WALLET }),
    pub.readContract({ address: USDT_CELO, abi: erc20, functionName: "balanceOf", args: [WALLET] }),
    pub.readContract({ address: USDC_CELO, abi: erc20, functionName: "balanceOf", args: [WALLET] }),
    pub.readContract({ address: REGISTRY, abi: erc20, functionName: "balanceOf", args: [WALLET] }).catch(() => -1n),
  ]);
  console.log("wallet:", WALLET);
  console.log("CELO:", formatEther(celoBal));
  console.log("USD₮:", formatUnits(usdtBal, 6));
  console.log("USDC:", formatUnits(usdcBal, 6));
  console.log("ERC-8004 identities owned:", nftBal.toString());
}

main().catch((e) => { console.error(e); process.exit(1); });
