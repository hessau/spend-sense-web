// Makes signed-in users without Auth0. The API is the real one: it checks these tokens as it checks
// Auth0's, against the stand-in issuer (issuer.mjs). Neither the app nor the API has a test mode.
import { randomUUID, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { generateSessionCookie } from "@auth0/nextjs-auth0/testing";
import { expect, type APIRequestContext, type BrowserContext } from "@playwright/test";
import type { ProfileResponse } from "../../lib/api/models";
import { stack } from "./stack";

/** Signs a new user in. The API creates the user, without a profile, on the first request. */
export async function signInNewUser(context: BrowserContext) {
  const { url: iss, audience, signingKey, appSecret } = stack.issuer;
  const sub = `test|${randomUUID()}`;
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + 86_400;
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const content = `${part({ alg: "RS256", typ: "JWT", kid: "browser-tests" })}.${part({ iss, aud: audience, sub, iat, exp })}`;
  const accessToken = `${content}.${sign("sha256", Buffer.from(content), readFileSync(signingKey)).toString("base64url")}`;
  const session = await generateSessionCookie(
    { user: { sub }, tokenSet: { accessToken, expiresAt: exp, audience }, internal: { sid: sub, createdAt: iat } },
    { secret: appSecret },
  );
  await context.addCookies([{ name: "__session", value: session, url: stack.baseURL, httpOnly: true, sameSite: "Lax" }]);
}

/** Calls the API as the signed-in user, through the app. */
export async function api<T>(request: APIRequestContext, path: string, data?: unknown): Promise<T> {
  const response = await request.fetch(`${stack.baseURL}/api/backend/${path}`, {
    method: data === undefined ? "GET" : "POST", data,
    headers: { Origin: stack.baseURL, ...(data === undefined ? {} : { "Idempotency-Key": randomUUID() }) },
  });
  expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
  return (await response.json()).data as T;
}

/** Completes the profile, so the user is past onboarding. Returns the user's ID. */
export async function completeProfile(request: APIRequestContext) {
  const { user } = await api<ProfileResponse>(request, "me/profile");
  await api(request, "me/profile", { username: `e2e_${randomUUID().slice(0, 12)}`, first_name: "Test", last_name: "User" });
  return user.id;
}
