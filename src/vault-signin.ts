// Agent-side (Track 2 sign-in leg): signs in to a website through Agent Vault.
// The agent only ever handles mock tokens (av_login_*); Agent Vault's proxy
// substitutes the real credentials at fill time, so the owner's password
// never reaches this process, this repo, or any log. Requires the owner's
// one-time dashboard setup: a saved login for the target site + a scoped API
// key in env (SELF_AGENT_PAY_API_KEY). Package: @agentvault/playwright
// (optional dependency, installed from the vendor tarball
// https://app.agentvault.io/sdk/agentvault-playwright.tgz).
//
// Demo target: Figma (https://www.figma.com/). The owner saved ONE Figma
// login in the vault and scoped the API key to that login only
// ("No cards · 1 login"). Figma is the proven target for this flow: the
// same leg was run end-to-end by the CapAgent entry in this hackathon.
//
// Flow follows the Agent Vault recipe registry's Figma sign-in spec
// (GET /v1/recipes?url=...figma.com/login): email + password on one page,
// submit with Enter, then open figma.com/files (a new account first lands
// in an onboarding dialog) and treat the recipe's signed-in marker —
// a button containing "See what" (the plan card on the files page) —
// as proof of the signed-in state. observe() is recorded alongside; its
// generic heuristics do not classify Figma's app shell.
import { chromium, tokensForUrl } from "@agentvault/playwright";
import { writeFileSync } from "node:fs";

const TARGET = process.env.VAULT_TARGET_URL ?? "https://www.figma.com/";
const LOGIN_URL = "https://www.figma.com/login";
const SIGNED_IN_MARKER = 'button:has-text("See what")';

async function main() {
  const { logins } = await tokensForUrl(TARGET);
  if (!logins?.length) throw new Error(`No Agent Vault login saved for ${TARGET} — owner setup required`);
  const login = logins[0];
  if (!login.tokens?.username || !login.tokens?.password) throw new Error("Vault returned a login without token handles");

  const browser = await chromium.launch(); // one proxy session = one signed-in browser
  const page = await browser.newPage();
  await page.goto(LOGIN_URL, { waitUntil: "commit" });
  // Figma's goto can exceed 45 s at domcontentloaded although the document
  // committed (recipe gotcha): wait for the field instead of re-navigating.
  await page.waitForSelector('input[type="email"]', { timeout: 60_000 });

  // We fill the MOCK tokens; the vault proxy substitutes the real
  // credentials before they reach Figma.
  await page.fill('input[type="email"]', login.tokens.username);
  await page.fill('input[type="password"]', login.tokens.password);
  await page.press('input[type="password"]', "Enter");
  await new Promise((r) => setTimeout(r, 8_000));

  await page.goto("https://www.figma.com/files", { waitUntil: "commit" });
  let signedIn = true;
  try {
    await page.waitForSelector(SIGNED_IN_MARKER, { timeout: 90_000 });
  } catch {
    signedIn = false;
  }
  const obs = await page.observe().catch(() => null);
  const evidence = {
    leg: "agent-vault-signin",
    target: TARGET,
    loginUrl: LOGIN_URL,
    result: signedIn ? "signed-in" : "not-confirmed",
    signedInMarker: SIGNED_IN_MARKER,
    observation: obs,
    credentialsHandledByAgent: "mock tokens only (av_login_*); real credentials substituted by the Agent Vault proxy",
    at: new Date().toISOString(),
  };
  writeFileSync("output/vault-evidence.json", JSON.stringify(evidence, null, 2) + "\n");
  console.log("VAULT SIGN-IN", signedIn ? "OK" : "NOT CONFIRMED");
  await browser.close();
  if (!signedIn) process.exit(2);
}

main().catch((e) => { console.error(e); process.exit(1); });
