# BountyScout — a budget-capped scouting agent on Celo

**Built for the Celo "Agents Open for Business" hackathon — Track 2 (Agent Vault: Online & Onchain Checkouts).**

## The real job

An independent bug-bounty hunter (the owner, @kace2122) only enters programs that are free to join, pay at least $10, and never demand KYC or a passport before payment. Every week he needs the same scan: which new bug bounties and free hackathons opened, with sources and links — without spending an afternoon doing it by hand. He delegates it to BountyScout, an agent that can *spend real money to do the job*, but only inside a strict budget he sets in advance:

1. BountyScout signs in to a regular website through **Agent Vault**. The vault holds the login; the agent process only ever handles mock tokens (`av_login_*`), so the owner's real password never reaches the agent, this repo, or any log.
2. BountyScout pays per-request in stablecoins via **Celo's x402 facilitator** for the search services it needs from the **buy** marketplace (`gateway.usebuy.ai` — X and Reddit post search at $0.005 per call, verified live against the gateway's 402 response).
3. BountyScout compiles what it bought into a finished brief (`output/brief.md`) and stops. Total planned spend for the whole job: **≈ $0.02**.

## The budget — enforced in code, stated honestly

BountyScout's wallet is an ordinary EOA. There is **no onchain session-key enforcement in this build**. Instead, the budget is a hard policy implemented inside the payment path itself, in `src/budget.ts` and the client wiring in `src/job.ts`:

- **Per-call cap:** $0.01 max per payment. A `PaymentPolicy` on the x402 client drops any requirement that is not Celo, not USD₮/USDC, or over the cap — it is never selected, never signed.
- **Daily cap:** $0.10 per UTC day across both stablecoins. An `onBeforePaymentCreation` hook checks the remaining budget *before* any signature is produced and aborts payment creation if signing would breach it.
- **Ledger:** every settled payment is appended to a persistent spend ledger (`.spend-ledger.json`, local) by an `onPaymentResponse` hook, so the daily total survives restarts and is auditable.
- **Belt and braces:** the wallet is only ever funded with hackathon faucet dust (0.25 CELO, plus 0.10 USD₮ from the hackathon faucet if refilled), so even a hypothetical policy bug has almost nothing to lose.
- **Retry safety:** a failed search is retried only while the wallet's USD₮ balance is unchanged since the attempt started, and only after waiting out the signed authorization's 300 s validity window — so no double payment is possible.

## Architecture

```
owner (independent bug-bounty hunter, @kace2122)
  │  one-time setup: Agent Vault account + ONE saved login + scoped API key
  │  funds the agent wallet with faucet dust; sets the caps in src/config.ts
  ▼
BountyScout (Node.js, this repo)
  ├─ src/vault-signin.ts   → Agent Vault session: sign-in on a regular
  │                          website; agent sees mock tokens only
  ├─ src/job.ts            → x402 client (@x402/fetch + @x402/evm, exact
  │                          scheme) paying the buy gateway per request,
  │                          budget hooks from src/budget.ts on every payment
  ├─ src/register8004.ts   → one-time ERC-8004 identity registration,
  │                          attribution-tagged (see below)
  └─ output/brief.md       → the finished weekly scan brief for the owner
```

- **Chain:** Celo mainnet (42220) only.
- **Payments:** x402 (v1 and v2) `exact` scheme in USD₮ (`0x48065f…83D5e`) or USDC (`0xcebA93…32118C`) on Celo, settled through Celo's x402 facilitator; the agent's payout/PayTo wallet is registered with the hackathon entry.
- **Identity:** the agent is registered on **ERC-8004** (Celo Identity Registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`); its registration file is `agent-registration.json` in this repo.
- **Attribution:** the hackathon ERC-8021 attribution code is wired in `src/config.ts` and applied to every direct transaction via `@celo/attribution-tags` **before** the first transaction is sent (x402 settlements cannot carry the tag; the PayTo wallet registration covers those). The code is issued by Loops at enrollment — `src/register8004.ts` refuses to run while it is still the placeholder.

## Run it

```bash
npm install
cp .env.example .env   # AGENT_PRIVATE_KEY, SELF_AGENT_PAY_API_KEY — local only
npm run status         # wallet balances + ERC-8004 identity count (read-only)
npm run register       # one-time ERC-8004 registration (owner-run, tagged)
npm run vault          # Agent Vault sign-in leg
npm run job            # buy the searches inside the budget, write the brief
```

## Evidence

Onchain evidence (ERC-8004 registration, the funding, every x402 settlement, the produced brief) is collected in `docs/EVIDENCE.md` as the mainnet run completes.

## Honest notes

- The named user is the project owner himself: an independent hunter who set up the vault login, funded the wallet from hackathon faucets, and received the finished brief. All activity is his agent working for him; no third-party users, volume, or traction are claimed.
- A program mentioned in the brief is **not** a verdict: every candidate still needs its fee, minimum reward, payout rail, and KYC timing verified live before it is hunted.
- The Agent Vault sign-in leg needs the owner's one-time, in-browser setup (account + one saved login + scoped API key, ≈10 minutes). The agent never receives, stores, or logs the owner's real credentials.
- The x402 client wiring and the ERC-8004 registration flow are adapted from CapAgent (https://github.com/gjianwei85-cmd/capagent, MIT), a fellow Track 2 entry in the same hackathon; the job, the queries, the brief synthesis, and the retry guard are this project's own.
