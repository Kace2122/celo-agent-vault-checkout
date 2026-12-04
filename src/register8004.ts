// Owner-side: register BountyScout on ERC-8004 (Celo Identity Registry).
// The attribution tag is appended to the registration tx via withAttribution —
// the client is wrapped BEFORE any transaction is sent (hackathon rule).
// agentId is read from the Registered event, never from the return value.
//
// DO NOT RUN until the Loops enrollment is complete and the attribution code
// in src/config.ts has been asserted against the code Loops actually issued.
// The script refuses to run while the code is still the placeholder.
//
// Registration flow adapted from CapAgent
// (https://github.com/gjianwei85-cmd/capagent, MIT), a fellow Track 2 entry.
import { createWalletClient, createPublicClient, http, parseAbi } from "viem";
import { celo } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { withAttribution } from "@celo/attribution-tags";
import { ATTRIBUTION_CODE, RPC_URL, assertAttributionCode } from "./config.js";

const REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" as const;
// The agentURI points at this repo's raw agent-registration.json, so the
// registrations[] entry can be updated in place after registration without a
// second onchain transaction.
const AGENT_URI = process.env.AGENT_URI ?? "https://raw.githubusercontent.com/Kace2122/celo-agent-vault-checkout/main/agent-registration.json";

const abi = parseAbi([
  "function register(string agentURI) returns (uint256)",
  "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
]);

async function main() {
  assertAttributionCode();
  const pk = (process.env.AGENT_PRIVATE_KEY ?? process.env.OWNER_PRIVATE_KEY) as `0x${string}`;
  if (!pk) throw new Error("AGENT_PRIVATE_KEY not set");
  const account = privateKeyToAccount(pk);
  const transport = http(RPC_URL, { retryCount: 5, retryDelay: 3000 });
  const wallet = createWalletClient({ account, chain: celo, transport }).extend(withAttribution(ATTRIBUTION_CODE));
  const pub = createPublicClient({ chain: celo, transport });

  const hash = await wallet.writeContract({ address: REGISTRY, abi, functionName: "register", args: [AGENT_URI] });
  console.log("register tx:", hash);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() === REGISTRY.toLowerCase() && log.topics[1]) {
      const agentId = BigInt(log.topics[1]);
      console.log("ERC-8004 agentId:", agentId.toString());
      console.log("8004scan:", `https://8004scan.io/agents/celo/${agentId.toString()}`);
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
