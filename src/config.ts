// BountyScout configuration — Celo mainnet only, Track 2 build.
//
// The ERC-8021 attribution code is wired here, in ONE place, and every client
// that can carry it is constructed with it before any transaction is built or
// sent (hackathon rule: the attribution tag must be in place BEFORE the first
// counted transaction; tags cannot be added retroactively).
//
// The code is assigned by Loops at enrollment. Until enrollment completes,
// ATTRIBUTION_CODE stays a placeholder and src/register8004.ts refuses to
// run. Set the issued code here before the first mainnet transaction.

export const CHAIN_ID = 42220;
export const NETWORK_V2 = "eip155:42220" as const; // CAIP-2 id used by x402 v2
export const NETWORK_V1 = "celo" as const; // legacy network name used by x402 v1

// ERC-8021 attribution code for this entry — issued by Loops at enrollment
// (format: celo_<12 hex chars>; CapAgent's issued code was also 12 chars).
// Applied to direct viem transactions via @celo/attribution-tags
// withAttribution (see src/register8004.ts). x402 settlements cannot carry
// the tag; for those, the payout/PayTo wallet is registered at Loops sign-up
// instead.
export const ATTRIBUTION_CODE = "celo_ff55de7ba8c5";

export function assertAttributionCode(): void {
  if (!/^celo_[0-9a-f]{12,16}$/.test(ATTRIBUTION_CODE)) {
    throw new Error(
      "ATTRIBUTION_CODE is still a placeholder — finish Loops enrollment, set the issued code in src/config.ts, and only then send a mainnet transaction.",
    );
  }
}

// The two dollar stablecoins the buy gateway accepts on Celo (both 6 dp).
// Verified live 2026-12-01 by the CapAgent entry in this same hackathon: an
// unpaid request to the gateway returns 402 with accepts[] priced at 5000
// atomic units ($0.005) in either asset.
export const USDT_CELO = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e" as const; // USD₮, 6 dp
export const USDC_CELO = "0xcebA9300f2b948710d2653dD7B07f33A8B32118C" as const; // USDC, 6 dp
export const ACCEPTED_ASSETS: readonly string[] = [USDT_CELO, USDC_CELO];

// --- The agent's budget policy (enforced in code — see src/budget.ts) ---
// BountyScout's wallet is an ordinary EOA; there is no onchain session-key
// enforcement in this build. The budget is a hard policy implemented in the
// payment path itself: the x402 client refuses to create any payment that
// would breach it (src/budget.ts + the hooks in src/job.ts). Two further
// bounds make the policy conservative in practice: the wallet is only ever
// funded with hackathon faucet dust, and every settled payment is written to
// a persistent daily ledger before the next one is attempted.
export const DAILY_SPEND_CAP = 100_000n; // 0.10 USD per UTC day, across both assets
export const PER_CALL_CAP = 10_000n; // 0.01 USD max per single payment

export const RPC_URL = process.env.CELO_RPC ?? "https://celo-rpc.publicnode.com";

// The project wallet the agent pays from (funded with 0.25 CELO of faucet
// funds; stablecoins arrive via the hackathon USD₮ faucet if refilled, else
// a small Uniswap v3 swap — see docs/EVIDENCE.md).
export const AGENT_WALLET = "0x3d91C1f150F58c0e94C6A403335881775F8a09F9" as const;
