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

- [x] Agent Vault sign-in leg (`npm run vault`): target is the public demo
  login the owner saved (https://the-internet.herokuapp.com/login) — the
  Figma throwaway was not possible (the owner's email already has a Figma
  account; it was NOT entered into the vault). **DONE 2026-12-05 ~11:02 WIB:
  VAULT SIGN-IN OK**, run in the GitHub Codespace web terminal (the VM's
  SOCKS egress cannot reach the target; `SelfAgentPayError:
  net::ERR_SOCKS_CONNECTION_FAILED` on all 3 VM attempts). First Codespace
  run reported NOT CONFIRMED because the script navigated to /secure a
  second time and consumed the one-time flash message — the check was the
  bug, not the sign-in (page observation already said "looks signed in");
  fixed in commit 15f113c (check the marker before the second navigation)
  and the re-run printed VAULT SIGN-IN OK with result "signed-in" (proxy
  session 1cc9b211-fe74-4f13-87fe-376c8922398d). The agent handled mock
  tokens only; the vault proxy substitutes the real credentials. Full
  record: `output/vault-evidence.json`.
- [x] x402 purchases via the buy gateway (the four searches defined in
  `src/job.ts`), run 2026-12-05 ~09:52–10:36 WIB — **2 of 4 settled**:
  - Search 2 "Reddit — bug bounty discussion": SETTLED $0.005 USD₮ —
    tx [`0x70743e3bbfe4cfc918a44f7792dccc31319ba9b6387e5cf14ea1bb6a0d204992`](https://celoscan.io/tx/0x70743e3bbfe4cfc918a44f7792dccc31319ba9b6387e5cf14ea1bb6a0d204992),
    block 84540253, status success (verified on-chain via forno receipt:
    to = USD₮ contract, Transfer log present).
  - Search 4 "Reddit — web3 hackathons": SETTLED $0.005 USD₮ —
    tx [`0xbc7ccecee5a0d9fd262f851a09fd938379e7c00643eac7eff6e468ebc4ebacdb`](https://celoscan.io/tx/0xbc7ccecee5a0d9fd262f851a09fd938379e7c00643eac7eff6e468ebc4ebacdb),
    block 84540926, status success (same verification).
  - Search 1 "X — new bug bounty programs" and search 3 "X — free crypto
    hackathons": NOT settled — gateway returned HTTP 502
    `{"error":"provider_error","providerStatus":400,"paymentSettled":false,"retryable":false}`
    on all 3 attempts each; nothing was paid for them. The X-search
    upstream provider (anyapi) was failing; the Reddit provider (tikhub)
    worked. Both X searches are honestly marked NOT settled in the brief.
  - A first run (09:52 WIB) settled search 2 once more before a VM
    service restart killed the process mid-run — tx
    [`0x6a88ea5f67b678734e35c56a64dfd36ae80f7f8ecd1a07af0808ef75b80468fd`](https://celoscan.io/tx/0x6a88ea5f67b678734e35c56a64dfd36ae80f7f8ecd1a07af0808ef75b80468fd),
    block 84539045, status success — same query, $0.005, also from faucet
    funds. The re-run (10:17 WIB) completed searches 3–4 and the brief.
  - Per-call records: `output/x402-evidence-1.json` …
    `output/x402-evidence-4.json`. Spend ledger (local, gitignored):
    `.spend-ledger.json` (3 entries, $0.015 total).
  - Wiring note (verified against the installed @x402/fetch 2.32.0 /
    @x402/core 2.32.0 before this run): the client never calls a
    facilitator — `x402Client` takes no facilitator config, and
    `wrapFetchWithPayment` only signs the EIP-3009 authorization locally
    and sends it in the `X-PAYMENT` header; verify/settle happen on the
    gateway's side with the gateway's facilitator. There is therefore no
    client-side "switch to the Celo facilitator" to make, and none was
    needed: the job settled through the library-default wiring once the
    payment policy was USD₮-only (the wallet holds 0 USDC, and the
    gateway offers USDC first). The overnight finding stands as a fact
    about the library default (`https://x402.org/facilitator/supported`
    lists no `eip155:42220` kind) but it was not the client-side blocker.
    Settled amounts were 5000 atomic ($0.005) per call — the v2
    requirements price, vs 3920 in the v1 402 body probed beforehand.
- [x] Deliverable: `output/brief.md` — written 10:36 WIB, 2 of 4 searches
  settled, both Reddit searches with their posts; the two X searches are
  marked NOT settled with their HTTP status. No finding in the brief is a
  verdict — programs mentioned still need the owner's gate check.

## Budget audit

- Per-call cap $0.01 / daily cap $0.10 (see `src/budget.ts`).
- Registration gas: ~0.0448 CELO from faucet funds (0.25 → 0.2052).
- Job spend: $0.015 total — 3 × $0.005 USD₮ settlements (search 2 twice:
  once in the restart-killed first run, once in the completed re-run;
  search 4 once). USD₮ balance 0.10 → 0.085, verified by `npm run
  status` after the run. CELO unchanged at 0.2052 (the facilitator pays
  settlement gas). All from faucet funds; $0.00 real money.
