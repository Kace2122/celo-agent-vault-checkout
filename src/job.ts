// Agent-side: runs the owner's weekly bounty & hackathon scan, paying
// per-request in USD₮/USDC over Celo x402 for the search services it needs.
//
// The owner is an independent bug-bounty hunter who only enters programs
// that are free to join, pay at least $10, and never demand KYC or a
// passport before payment. Every week he needs the same scan: which new
// bug bounties and free hackathons opened, with sources — without spending
// an afternoon doing it by hand. BountyScout does it end-to-end: it buys
// four searches from the buy gateway (X + Reddit post search, $0.005 each)
// and compiles what it bought into a finished, source-linked brief
// (output/brief.md). Total planned spend for the whole job: ≈ $0.02.
//
// Full runbook for the Track 2 demo:
//   1. `npm run vault`  — sign in to a regular website through Agent Vault
//                         (src/vault-signin.ts; the agent only ever handles
//                         mock tokens, never the owner's real credentials).
//   2. `npm run job`    — this file: buy the searches, write output/brief.md.
//
// Every payment is created by the x402 client configured below, and the
// budget policy in src/budget.ts is wired into that client in three layers
// (spend controls → requirement policy → pre-signing hook + ledger), so no
// payment can be signed that breaches the per-call or daily cap. The wallet
// key is loaded from env (AGENT_PRIVATE_KEY) and never written anywhere.
//
// Retry safety: a failed attempt is retried only while the wallet's USD₮
// balance is unchanged since the attempt started (i.e. nothing settled),
// at most 3 attempts per search. A 503 with paymentSettled:false from the
// gateway means the upstream provider failed and nothing settled; the retry
// waits out the signed authorization's validity window before running again,
// so no double payment is possible.
//
// Client wiring adapted from CapAgent
// (https://github.com/gjianwei85-cmd/capagent, MIT), a fellow Track 2 entry;
// the job, queries, brief synthesis, and retry guard are this project's own.
import { createPublicClient, http, parseAbi, formatUnits, type PublicClient, type Transport } from "viem";
import { celo } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { writeFileSync, mkdirSync } from "node:fs";
import { wrapFetchWithPayment, x402Client, type PaymentRequirements } from "@x402/fetch";
import { ExactEvmScheme, toClientEvmSigner } from "@x402/evm";
import {
  ACCEPTED_ASSETS,
  AGENT_WALLET,
  NETWORK_V1,
  NETWORK_V2,
  PER_CALL_CAP,
  RPC_URL,
  USDC_CELO,
  USDT_CELO,
} from "./config.js";
import { assertWithinBudget, recordSpend, remainingToday } from "./budget.js";

const OUT = new URL("../output/brief.md", import.meta.url).pathname;
const GATEWAY = "https://gateway.usebuy.ai/v1";
const MAX_ATTEMPTS = 3;
// 180 s: the free 402 probe alone took 44.8 s through this VM's egress, and
// a paid round trip needs 402 + facilitator + retry — 75 s was too tight
// (search 1 failed 3x without ever throwing, i.e. fast non-200 responses).
const REQUEST_TIMEOUT_MS = 180_000;

// The four searches that make up the weekly scan. Each costs $0.005 on the
// buy gateway (verified live against the gateway's 402 response).
const QUERIES = [
  { label: "X — new bug bounty programs", path: "/social/x/posts/search", body: { query: "bug bounty new program launch" } },
  { label: "Reddit — bug bounty discussion", path: "/social/reddit/posts/search", body: { query: "bug bounty program" } },
  { label: "X — free crypto hackathons", path: "/social/x/posts/search", body: { query: "crypto hackathon free entry prizes" } },
  { label: "Reddit — web3 hackathons", path: "/social/reddit/posts/search", body: { query: "web3 hackathon" } },
];

const erc20 = parseAbi(["function balanceOf(address) view returns (uint256)"]);

// v1 requirements carry `maxAmountRequired`; v2 carries `amount`.
function amountOf(r: PaymentRequirements): bigint {
  const raw = (r as { amount?: string; maxAmountRequired?: string }).amount ??
    (r as { maxAmountRequired?: string }).maxAmountRequired;
  return BigInt(raw ?? "0");
}

export function buildPayingFetch(account: ReturnType<typeof privateKeyToAccount>) {
  const transport = http(RPC_URL, { retryCount: 5, retryDelay: 3000 });
  const publicClient = createPublicClient({ chain: celo, transport });
  const signer = toClientEvmSigner(account, publicClient);
  const scheme = new ExactEvmScheme(signer);

  const client = new x402Client();
  // The buy gateway answers with a v2 PAYMENT-REQUIRED header and a v1 body;
  // register the exact scheme for both so either path can be paid.
  client.register(NETWORK_V2, scheme);
  client.registerV1(NETWORK_V1, scheme);

  // Layer 1 — the library's own spend controls: per-payment ceiling, and
  // the one Celo dollar stablecoin the wallet is actually funded with
  // (USD₮ from the hackathon faucet) explicitly opted in with an atomic
  // cap. USDC is deliberately NOT listed: the gateway offers USDC first
  // in its 402 accepts list, the client takes the first match, and the
  // wallet holds 0 USDC — so a USDC-first policy fails every payment
  // silently (402 returned, nothing settled, no error thrown). USD₮-only.
  client.setSpendControls({
    maxAmountPerPayment: "$0.01",
    allowedAssets: [
      { network: NETWORK_V2, asset: USDT_CELO, maxAmountPerPayment: PER_CALL_CAP.toString() },
    ],
  });

  // Layer 2 — requirement policy: only Celo requirements, only USD₮ (the
  // funded asset), only amounts inside the per-call cap are ever selected.
  client.registerPolicy((_version, reqs) =>
    reqs.filter((r) => {
      const network = r.network as string; // v1 uses "celo", v2 uses CAIP-2
      const networkOk = network === NETWORK_V2 || network === NETWORK_V1;
      const assetOk = r.asset.toLowerCase() === USDT_CELO.toLowerCase();
      return networkOk && assetOk && amountOf(r) <= PER_CALL_CAP;
    }),
  );

  // Layer 3 — our budget ledger: abort payment creation if signing would
  // breach the remaining daily budget; record every settled payment.
  let currentLabel = "";
  client.onBeforePaymentCreation(async (ctx) => {
    try {
      assertWithinBudget(ctx.selectedRequirements.asset, amountOf(ctx.selectedRequirements));
    } catch (e) {
      return { abort: true, reason: e instanceof Error ? e.message : String(e) };
    }
  });
  client.onPaymentResponse(async (ctx) => {
    if (ctx.settleResponse?.success) {
      recordSpend({
        ts: new Date().toISOString(),
        label: currentLabel,
        asset: ctx.requirements.asset,
        amount: (ctx.settleResponse.amount ?? amountOf(ctx.requirements)).toString(),
        tx: ctx.settleResponse.transaction || undefined,
      });
    }
  });

  return {
    fetchWithPayment: wrapFetchWithPayment(fetch, client),
    setLabel: (label: string) => {
      currentLabel = label;
    },
  };
}

interface ExtractedPost {
  text: string;
  author: string;
  url: string;
}

/** Best-effort extraction of posts from a gateway search response. */
function extractPosts(payload: unknown): ExtractedPost[] {
  const out: ExtractedPost[] = [];
  const candidates: unknown[] = [];
  const p = payload as Record<string, unknown> | null;
  if (!p || typeof p !== "object") return out;
  for (const key of ["posts", "results", "items", "data"]) {
    const v = p[key];
    if (Array.isArray(v)) candidates.push(...v);
    else if (v && typeof v === "object") {
      const inner = v as Record<string, unknown>;
      for (const k2 of ["posts", "results", "items"]) {
        if (Array.isArray(inner[k2])) candidates.push(...(inner[k2] as unknown[]));
      }
    }
  }
  for (const c of candidates.slice(0, 10)) {
    if (!c || typeof c !== "object") continue;
    const r = c as Record<string, unknown>;
    const text = String(r.text ?? r.content ?? r.title ?? "").trim();
    if (!text) continue;
    out.push({
      text: text.slice(0, 500),
      author: String(r.author ?? r.username ?? r.user ?? ""),
      url: String(r.url ?? r.link ?? r.permalink ?? ""),
    });
  }
  return out;
}

async function usdtBalance(pub: PublicClient<Transport, typeof celo>): Promise<bigint> {
  return pub.readContract({ address: USDT_CELO, abi: erc20, functionName: "balanceOf", args: [AGENT_WALLET] });
}

async function main() {
  mkdirSync("output", { recursive: true });
  const pk = process.env.AGENT_PRIVATE_KEY as `0x${string}` | undefined;
  if (!pk) throw new Error("AGENT_PRIVATE_KEY not set (agent wallet key, local env only)");
  const account = privateKeyToAccount(pk);
  console.log("agent wallet:", account.address);
  console.log("remaining daily budget (atomic):", remainingToday().toString());

  const transport = http(RPC_URL, { retryCount: 5, retryDelay: 3000 });
  const pub = createPublicClient({ chain: celo, transport });
  const { fetchWithPayment, setLabel } = buildPayingFetch(account);

  const sections: string[] = [];
  const payments: string[] = [];
  const evidence: unknown[] = [];

  for (let i = 0; i < QUERIES.length; i++) {
    const q = QUERIES[i];
    setLabel(q.label);
    let settled = false;
    let lastStatus = 0;
    let lastText = "";
    let settleTx: string | undefined;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS && !settled; attempt++) {
      const balanceBefore = await usdtBalance(pub);
      try {
        const res = await fetchWithPayment(`${GATEWAY}${q.path}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(q.body),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        lastStatus = res.status;
        lastText = await res.text();
        if (res.status === 200) {
          settled = true;
          try {
            const parsed = JSON.parse(lastText) as Record<string, unknown>;
            const tx = (parsed as { transaction?: string }).transaction
              ?? (parsed as { txHash?: string }).txHash;
            if (typeof tx === "string") settleTx = tx;
          } catch { /* raw text is fine */ }
        }
      } catch (e) {
        console.log(`${q.label} attempt ${attempt} failed pre-payment:`, e instanceof Error ? e.message : String(e));
      }
      if (!settled) {
        // Only retry while the wallet balance is unchanged — i.e. nothing
        // settled out from under us. Then wait out the signed
        // authorization's validity window before the next attempt.
        const balanceAfter = await usdtBalance(pub).catch(() => null);
        if (balanceAfter !== null && balanceAfter !== balanceBefore) {
          console.log(`${q.label}: balance moved during failed attempt — NOT retrying, investigate first.`);
          break;
        }
        if (attempt < MAX_ATTEMPTS) {
          console.log(`${q.label}: waiting 300 s (auth validity window) before retry ${attempt + 1}…`);
          await new Promise((r) => setTimeout(r, 300_000));
        }
      }
    }
    const file = `output/x402-evidence-${i + 1}.json`;
    const record = { label: q.label, query: q.body.query, status: lastStatus, settleTx, at: new Date().toISOString(), raw: lastText.slice(0, 12000) };
    evidence.push(record);
    writeFileSync(file, JSON.stringify(record, null, 2) + "\n");
    payments.push(`- ${q.label}: HTTP ${lastStatus}${settled ? ` (settled${settleTx ? `, tx ${settleTx}` : ""})` : " (NOT settled)"}`);
    console.log(q.label, "→", lastStatus, settled ? "settled" : "NOT settled");

    let section = `## ${q.label}\n\nStatus: HTTP ${lastStatus}${settled ? " — paid $0.005 over Celo x402" : " — not settled, see evidence file"}. Query: \`${q.body.query}\`.\n`;
    if (settled) {
      let posts: ExtractedPost[] = [];
      try { posts = extractPosts(JSON.parse(lastText)); } catch { /* fall through */ }
      if (posts.length) {
        section += "\n" + posts.map((p, n) => `${n + 1}. ${p.text}${p.author ? ` — @${p.author}` : ""}${p.url ? ` (${p.url})` : ""}`).join("\n") + "\n";
      } else {
        section += `\n\`\`\`json\n${lastText.slice(0, 4000)}\n\`\`\`\n`;
      }
    }
    sections.push(section);
  }

  const settledCount = payments.filter((p) => p.includes("settled,") || p.includes("(settled")).length;
  const brief = `# Weekly bounty & hackathon scan — produced by BountyScout

Paid for per-request over Celo x402 from the agent's own wallet, inside the
code-enforced budget policy in \`src/budget.ts\` (per-call cap $0.01, daily
cap $0.10; every settled payment is written to the spend ledger).

The owner's rules for what counts: free to join, pays at least $10, never
KYC or a passport before payment. This brief is the raw scan — programs
below still need the owner's gate check before any hunt starts.

## Payments
${payments.join("\n")}

## What the scan found
${sections.join("\n")}

## Honest notes
- ${settledCount} of ${QUERIES.length} planned searches settled. Searches that
  did not settle are marked above with their HTTP status; nothing was paid
  for them.
- Every settled payment is verifiable on Celo mainnet (see the tx hashes
  above and the per-call records in \`output/x402-evidence-N.json\`).
- No finding here is a verdict: a program mentioned in a post still needs
  its fee, minimum reward, payout rail, and KYC timing verified live
  before it is hunted.
`;
  writeFileSync(OUT, brief);
  console.log("brief written to output/brief.md");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
