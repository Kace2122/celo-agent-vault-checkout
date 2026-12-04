# Evidence — BountyScout mainnet run

All activity is on Celo mainnet (chain 42220), from the agent wallet
`0x3d91C1f150F58c0e94C6A403335881775F8a09F9`, funded only with hackathon
faucet funds. Every item below was verified on a block explorer before
being written here. Total real money spent: $0.00.

## Loops enrollment

- [x] Enrolled in "Agents Open for Business" (2026-12-04 ~22:10 WIB, via
  GitHub Kace2122). Attribution code issued by Loops: `celo_ff55de7ba8c5`
  (12 hex chars — set in `src/config.ts`; the `assertAttributionCode`
  regex was fixed to accept 12–16 chars). The code was in place before
  the first mainnet transaction.
- [x] PayTo wallet (`0x3d91C1f150F58c0e94C6A403335881775F8a09F9`) registered
  at sign-up (covers the x402 settlements, which cannot carry the tag).

## Funding

- [x] CELO faucet claim (FaucetDrops, code PM2M4C): 0.25 CELO —
  tx [`0x5b8d8b3ebf030d59a881766b9f93f1ad932e30eeb4adacef5cbdb9d397e2ceaf`](https://celoscan.io/tx/0x5b8d8b3ebf030d59a881766b9f93f1ad932e30eeb4adacef5cbdb9d397e2ceaf),
  block 84497043, status success. Claimed via the FaucetDrops backend API
  (POST faucetdrops-backend.onrender.com/claim — the SPA's own claim
  path; no captcha, no signature, no browser wallet needed).
- [x] USD₮ faucet claim (FaucetDrops, code QXO4ND): 0.10 USD₮ —
  tx [`0xa12baef8d086af3b029d14bd129bf599c7599770593e248251d3f5b545e04926`](https://celoscan.io/tx/0xa12baef8d086af3b029d14bd129bf599c7599770593e248251d3f5b545e04926),
  block 84497053, status success. Faucet was NOT drained (1.4492 USD₮
  remaining at claim time), so no Uniswap swap was needed.
- [ ] (fallback only) Uniswap v3 swap CELO → USD₮ — not needed.

## Identity

- [x] ERC-8004 registration (`register(agentURI)`, attribution-tagged):
  tx [`0x0022650150e577e4f29f974bc86135731fe0d709c2dfd8397b3b2d5a281a3c6d`](https://celoscan.io/tx/0x0022650150e577e4f29f974bc86135731fe0d709c2dfd8397b3b2d5a281a3c6d),
  block 84497242, status success, gasUsed 224222 — agentId **10248** —
  [8004scan](https://8004scan.io/agents/celo/10248). Verified on-chain:
  `ownerOf(10248)` = agent wallet, `tokenURI(10248)` =
  agent-registration.json raw URL; the receipt carries the
  attribution-tag event. Registration record also in
  `agent-registration.json` (`registrations[]`).

## The job run

- [ ] Agent Vault sign-in leg (`npm run vault`): target is the public demo
  login the owner saved (https://the-internet.herokuapp.com/login) — the
  Figma throwaway was not possible (the owner's email already has a Figma
  account; it was NOT entered into the vault). **Blocked from this VM:**
  `SelfAgentPayError: goto: net::ERR_SOCKS_CONNECTION_FAILED` on all 3
  attempts (default proxy egress + `SELF_AGENT_PAY_TUNNEL=1`); the tunnel
  dials with raw `net.connect` and this VM has no direct TCP. Route
  forward: run `npm run vault` from the GitHub Codespace (normal
  internet). The agent handled mock tokens only; the vault proxy
  substitutes the real credentials. Full record (when it runs):
  `output/vault-evidence.json`.
- [ ] x402 purchases via the buy gateway (the four searches defined in
  `src/job.ts`), each ~$0.00396 at current gateway pricing (was $0.005
  when CapAgent ran; verified live from the gateway's 402 response),
  settled through Celo's x402 facilitator — txs _(pending — job running)_
  — records: `output/x402-evidence-1.json` … `output/x402-evidence-4.json`.
- [ ] Deliverable: `output/brief.md` — _(pending — job running)_

## Budget audit

- Per-call cap $0.01 / daily cap $0.10 (see `src/budget.ts`).
- Registration gas: ~0.0448 CELO from faucet funds (0.25 → 0.2052).
- Total spent across the whole run: _(pending — fill in from the spend
  ledger at settlement)_.
