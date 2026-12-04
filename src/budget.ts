// BountyScout's budget policy — the spending cap, enforced in code.
//
// This build has no onchain session key: the agent's wallet is a plain EOA
// whose key lives in the agent process. The budget is therefore enforced at
// the only place it can be — inside the payment path, before any signature
// is produced:
//
//   1. A PaymentPolicy on the x402 client drops every payment requirement
//      that is not Celo / USD₮ / USDC / within the per-call cap, so an
//      over-priced or wrong-asset requirement is never even selected.
//   2. An onBeforePaymentCreation hook calls assertWithinBudget() and aborts
//      payment creation if signing would breach the remaining daily budget.
//   3. An onPaymentResponse hook records every settled payment in a
//      persistent ledger (.spend-ledger.json), so the daily total survives
//      restarts and is auditable after the fact.
//
// The caps live in src/config.ts (DAILY_SPEND_CAP / PER_CALL_CAP). Both
// accepted assets are 6-decimal dollar stablecoins, so one shared atomic
// total is a faithful USD total.
//
// Adapted from CapAgent (https://github.com/gjianwei85-cmd/capagent, MIT),
// a fellow Track 2 entry in the same hackathon.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { ACCEPTED_ASSETS, DAILY_SPEND_CAP, PER_CALL_CAP } from "./config.js";

const LEDGER_FILE = new URL("../.spend-ledger.json", import.meta.url).pathname;

export interface SpendEntry {
  ts: string; // ISO timestamp of settlement
  label: string; // what the payment bought
  asset: string; // token contract address
  amount: string; // atomic units (6 dp)
  tx?: string; // settlement transaction hash, when the facilitator returns one
}

interface Ledger {
  entries: SpendEntry[];
}

function loadLedger(): Ledger {
  if (!existsSync(LEDGER_FILE)) return { entries: [] };
  try {
    const parsed = JSON.parse(readFileSync(LEDGER_FILE, "utf8")) as Ledger;
    return Array.isArray(parsed.entries) ? parsed : { entries: [] };
  } catch {
    return { entries: [] };
  }
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Total settled today (UTC) across both accepted stablecoins, atomic units. */
export function spentToday(): bigint {
  const day = todayUtc();
  return loadLedger()
    .entries.filter((e) => e.ts.slice(0, 10) === day)
    .reduce((sum, e) => sum + BigInt(e.amount), 0n);
}

export function remainingToday(): bigint {
  const left = DAILY_SPEND_CAP - spentToday();
  return left > 0n ? left : 0n;
}

/**
 * Throws if paying `amount` atomic units of `asset` would breach the policy.
 * Called from the x402 client's onBeforePaymentCreation hook — i.e. after a
 * requirement has been selected but before anything is signed.
 */
export function assertWithinBudget(asset: string, amount: bigint): void {
  if (!ACCEPTED_ASSETS.some((a) => a.toLowerCase() === asset.toLowerCase())) {
    throw new Error(`budget: asset ${asset} is not an accepted stablecoin`);
  }
  if (amount > PER_CALL_CAP) {
    throw new Error(`budget: payment ${amount} exceeds per-call cap ${PER_CALL_CAP}`);
  }
  if (amount > remainingToday()) {
    throw new Error(
      `budget: payment ${amount} exceeds remaining daily budget ${remainingToday()} (cap ${DAILY_SPEND_CAP}/day)`,
    );
  }
}

/** Append a settled payment to the persistent ledger. */
export function recordSpend(entry: SpendEntry): void {
  const ledger = loadLedger();
  ledger.entries.push(entry);
  writeFileSync(LEDGER_FILE, JSON.stringify(ledger, null, 2), { mode: 0o600 });
}
