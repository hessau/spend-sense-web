import { NextResponse } from "next/server";
import { Auth0Client } from "@auth0/nextjs-auth0/server";

export function authConfigured() {
  return [
    "AUTH0_DOMAIN",
    "AUTH0_CLIENT_ID",
    "AUTH0_CLIENT_SECRET",
    "AUTH0_SECRET",
    "AUTH0_AUDIENCE",
    "APP_BASE_URL",
  ].every((key) => Boolean(process.env[key]?.trim()));
}
let client: Auth0Client | undefined;
export function getAuth() {
  client ??= new Auth0Client({
    authorizationParameters: {
      scope: "openid profile email offline_access",
      audience: process.env.AUTH0_AUDIENCE,
    },
    enableAccessTokenEndpoint: false,
    signInReturnToPath: "/dashboard",
    onCallback: async (error) =>
      NextResponse.redirect(
        new URL(
          error ? "/login?error=authentication" : "/dashboard",
          process.env.APP_BASE_URL!,
        ),
      ),
  });
  return client;
}
