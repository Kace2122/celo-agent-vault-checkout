# Evidence — BountyScout mainnet run

All activity is on Celo mainnet (chain 42220), from the agent wallet
`0x3d91C1f150F58c0e94C6A403335881775F8a09F9`, funded only with hackathon
faucet funds. This file is filled in as each step completes; nothing here is
claimed before it is verifiable on a block explorer.

## Loops enrollment

- [ ] Enrolled in "Agents Open for Business". Attribution code issued by
  Loops: _(fill in at enrollment; then set it in `src/config.ts` — the
  repo-derived prediction must NOT be used; the issued code is the one
  that counts, and it must be in place before any mainnet transaction)_.
- [ ] PayTo wallet (`0x3d91C1f150F58c0e94C6A403335881775F8a09F9`) registered
  at sign-up (covers the x402 settlements, which cannot carry the tag).

## Funding

- [ ] CELO faucet claim (FaucetDrops, code PM2M4C): 0.25 CELO — tx _(pending)_
- [ ] USD₮ faucet claim (FaucetDrops, code QXO4ND): 0.10 USD₮ — tx _(pending;
  the faucet was reported drained on 2026-12-01 and refilled by 2026-12-02 —
  check the balance first; if drained, fall back to a small Uniswap v3
  CELO → USD₮ swap, NOT Mento — Mento has no CELO route)_
- [ ] (fallback only) Uniswap v3 swap CELO → USD₮ — tx _(pending if needed)_

## Identity

- [ ] ERC-8004 registration (`register(agentURI)`, attribution-tagged):
  tx _(pending)_ — agentId _(pending)_ — 8004scan _(pending)_

## The job run

- [ ] Agent Vault sign-in leg (`npm run vault`): target site **Figma**
  (https://www.figma.com/login) — completed _(pending)_ — the agent handled
  mock tokens only; the vault proxy substituted the real credentials.
  Full record: `output/vault-evidence.json`.
- [ ] x402 purchases via the buy gateway (the four searches defined in
  `src/job.ts`), each $0.005, settled through Celo's x402 facilitator —
  txs _(pending)_ — records: `output/x402-evidence-1.json` …
  `output/x402-evidence-4.json`.
- [ ] Deliverable: `output/brief.md` — _(pending)_

## Budget audit

- Per-call cap $0.01 / daily cap $0.10 (see `src/budget.ts`).
- Total spent across the whole run: _(pending — fill in from the spend
  ledger at settlement)_.
