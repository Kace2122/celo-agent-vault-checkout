// Agent-side (Track 2 sign-in leg): signs in to a website through Agent Vault.
// The agent only ever handles mock tokens (av_login_*); Agent Vault's proxy
// substitutes the real credentials at fill time, so the owner's password
// never reaches this process, this repo, or any log. Requires the owner's
// one-time dashboard setup: a saved login for the target site + a scoped API
// key in env (SELF_AGENT_PAY_API_KEY). Package: @agentvault/playwright
// (optional dependency, installed from the vendor tarball
// https://app.agentvault.io/sdk/agentvault-playwright.tgz).
//
// Target is configured by env so the leg follows whichever login the owner
// actually saved. Defaults are the public demo login the owner saved for
// this entry (https://the-internet.herokuapp.com/login, tomsmith /
// SuperSecretPassword! — a public demo account, no real user account). The
// Figma target CapAgent proved can be selected by setting the VAULT_*
// env vars to the Figma values (see below).
//
// Figma values (for reference):
//   VAULT_TARGET_URL=https://www.figma.com/
//   VAULT_LOGIN_URL=https://www.figma.com/login
//   VAULT_USER_SELECTOR=input[type="email"]
//   VAULT_PASS_SELECTOR=input[type="password"]
//   VAULT_SUBMIT=Enter (press Enter in the password field)
//   VAULT_POST_LOGIN_URL=https://www.figma.com/files
//   VAULT_MARKER=button:has-text("See what")
import { chromium, tokensForUrl } from "@agentvault/playwright";
import { writeFileSync, mkdirSync } from "node:fs";

const TARGET = process.env.VAULT_TARGET_URL ?? "https://the-internet.herokuapp.com/login";
const LOGIN_URL = process.env.VAULT_LOGIN_URL ?? "https://the-internet.herokuapp.com/login";
const USER_SELECTOR = process.env.VAULT_USER_SELECTOR ?? "#username";
const PASS_SELECTOR = process.env.VAULT_PASS_SELECTOR ?? "#password";
const SUBMIT_SELECTOR = process.env.VAULT_SUBMIT_SELECTOR ?? 'button[type="submit"]';
const POST_LOGIN_URL = process.env.VAULT_POST_LOGIN_URL ?? "https://the-internet.herokuapp.com/secure";
const SIGNED_IN_MARKER = process.env.VAULT_MARKER ?? 'text=You logged into a secure area!';

async function main() {
  const { logins } = await tokensForUrl(TARGET);
  if (!logins?.length) throw new Error(`No Agent Vault login saved for ${TARGET} — owner setup required`);
  const login = logins[0];
  if (!login.tokens?.username || !login.tokens?.password) throw new Error("Vault returned a login without token handles");

  const browser = await chromium.launch(); // one proxy session = one signed-in browser
  const page = await browser.newPage();
  await page.goto(LOGIN_URL, { waitUntil: "commit" });
  await page.waitForSelector(USER_SELECTOR, { timeout: 60_000 });

  // We fill the MOCK tokens; the vault proxy substitutes the real
  // credentials before they reach the target site.
  await page.fill(USER_SELECTOR, login.tokens.username);
  await page.fill(PASS_SELECTOR, login.tokens.password);
  await page.click(SUBMIT_SELECTOR);
  await new Promise((r) => setTimeout(r, 5_000));

  // The login POST redirects to /secure by itself and the flash message
  // ("You logged into a secure area!") is shown exactly once. Check for it
  // HERE first: navigating to /secure again reloads the page and consumes
  // the one-time flash, which made the old check report NOT CONFIRMED even
  // when the sign-in had succeeded (verified 2026-12-05: two runs, proxy
  // connected, mock tokens submitted, page observation "looks signed in",
  // but the marker was gone after the second navigation).
  let signedIn = true;
  try {
    await page.waitForSelector(SIGNED_IN_MARKER, { timeout: 30_000 });
  } catch {
    signedIn = false;
  }
  if (!signedIn) {
    await page.goto(POST_LOGIN_URL, { waitUntil: "commit" });
    try {
      await page.waitForSelector(SIGNED_IN_MARKER, { timeout: 60_000 });
      signedIn = true;
    } catch {
      signedIn = false;
    }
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
  mkdirSync("output", { recursive: true });
  writeFileSync("output/vault-evidence.json", JSON.stringify(evidence, null, 2) + "\n");
  console.log("VAULT SIGN-IN", signedIn ? "OK" : "NOT CONFIRMED");
  await browser.close();
  if (!signedIn) process.exit(2);
}

main().catch((e) => { console.error(e); process.exit(1); });
