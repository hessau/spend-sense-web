// Works out what this computer can test, and with which settings. playwright.config.ts uses it.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const web = path.resolve(__dirname, "../..");

function readEnv(file: string): Record<string, string> {
  if (!existsSync(file)) return {};
  const values: Record<string, string> = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match) values[match[1]!] = match[2]!.replace(/^(['"])(.*)\1$/, "$2");
  }
  return values;
}
function works(command: string, ...args: string[]) {
  try {
    execFileSync(command, args, { stdio: "ignore", timeout: 20_000 });
    return true;
  } catch {
    return false;
  }
}

const port = (name: string, fallback: number) => Number(process.env[`SPENDSENSE_E2E_${name}_PORT`] || fallback);
const webPort = port("WEB", 3100);
const apiPort = port("API", 3102);
const issuerURL = `https://127.0.0.1:${port("ISSUER", 3103)}/`;
const storybookPort = port("STORYBOOK", 6106);
const apiDir = path.resolve(process.env.SPENDSENSE_API_DIR || path.join(web, "../../../SpendSenseApi"));
const apiEnv = readEnv(path.join(apiDir, ".env"));
const user = readEnv(path.join(web, ".env.e2e"));
const sessions = path.join(web, ".auth");
const issuerDir = path.join(sessions, "issuer");

/** Signs in through the real Auth0 instead of the stand-in. Only for testing the sign-in itself. */
const auth0 = process.env.SPENDSENSE_E2E_AUTH0 === "1";

function findMissing() {
  const missing: string[] = [];
  if (!existsSync(path.join(apiDir, "Cargo.toml"))) missing.push(`the API project at ${apiDir} (set SPENDSENSE_API_DIR if it is elsewhere)`);
  if (!works("cargo", "--version")) missing.push("Rust");
  if (!works("docker", "info")) missing.push("Docker, running");
  if (!auth0 && !works("openssl", "version")) missing.push("openssl");
  if (auth0) {
    const webEnv = { ...readEnv(path.join(web, ".env.local")), ...process.env };
    if (!user.E2E_USER_EMAIL || !user.E2E_USER_PASSWORD) missing.push("a test user in apps/web/.env.e2e");
    if (!["AUTH0_DOMAIN", "AUTH0_CLIENT_ID", "AUTH0_CLIENT_SECRET", "AUTH0_SECRET", "AUTH0_AUDIENCE"].every((key) => webEnv[key]?.trim()))
      missing.push("Auth0 settings in apps/web/.env.local");
    if (!apiEnv.OIDC_ISSUER || !apiEnv.OIDC_AUDIENCE) missing.push("Auth0 settings in the API project's .env");
  }
  return missing;
}
// Test workers load this file too. They use what the first process found.
process.env.SPENDSENSE_E2E_MISSING ??= findMissing().join("; ");
const missing = process.env.SPENDSENSE_E2E_MISSING;

const testDatabase = new URL(apiEnv.DATABASE_URL || "postgres://spendsense:spendsense@127.0.0.1:5432/spendsense");
testDatabase.pathname = "/spendsense_e2e";

const audience = "https://api.invalid";
const appSecret = "0".repeat(64);
export const stack = {
  auth0,
  baseURL: `http://localhost:${webPort}`,
  apiURL: `http://127.0.0.1:${apiPort}`,
  storybookURL: `http://localhost:${storybookPort}`,
  webPort,
  storybookPort,
  apiDir,
  databaseURL: testDatabase.toString(),
  /** What is missing to run the real API. Empty when nothing is. */
  missing,
  hasApi: !missing,
  user: { email: user.E2E_USER_EMAIL || "", password: user.E2E_USER_PASSWORD || "" },
  /** Written by users.setup.ts or auth.setup.ts, and read by the tests. Never committed. */
  files: {
    session: path.join(sessions, "session.json"),
    pending: path.join(sessions, "pending.json"),
    samples: path.join(sessions, "samples.json"),
    /** Making this file ends a run that keeps the app running. */
    stop: path.join(sessions, "stop"),
  },
  issuer: { url: issuerURL, dir: issuerDir, signingKey: path.join(issuerDir, "signing.pem"), audience, appSecret },
  /** Invented sign-in settings, so this copy of the app accepts only the sessions that users.ts makes. */
  webEnv: {
    APP_BASE_URL: `http://localhost:${webPort}`,
    API_BASE_URL: `http://127.0.0.1:${apiPort}`,
    CREDIT_CARD_EXPERIENCE_ENABLED: "true",
    ...(auth0 ? {} : {
      AUTH0_DOMAIN: "auth.invalid", AUTH0_CLIENT_ID: "test", AUTH0_CLIENT_SECRET: "test", AUTH0_AUDIENCE: audience, AUTH0_SECRET: appSecret,
    }),
  },
  apiEnv: {
    APP_ENV: "test",
    HTTP_BIND: `127.0.0.1:${apiPort}`,
    DATABASE_URL: testDatabase.toString(),
    SPENDSENSE_API_DIR: apiDir,
    API_LOG: path.join(web, "../../test-runs/api.log"),
    ...(auth0
      ? { OIDC_ISSUER: apiEnv.OIDC_ISSUER ?? "", OIDC_AUDIENCE: apiEnv.OIDC_AUDIENCE ?? "" }
      : { OIDC_ISSUER: issuerURL, OIDC_AUDIENCE: audience, ISSUER_CA: path.join(issuerDir, "ca.pem") }),
  },
};
