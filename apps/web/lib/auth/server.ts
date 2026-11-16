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
    onCallback: async (error) => {
      let destination = "/dashboard";
      if (error) {
        const cause = error.cause instanceof Error ? error.cause : undefined;
        // Log selected diagnostic fields, never the callback URL, tokens or session.
        console.error("[auth] Sign-in callback failed", {
          code: error.code,
          message: error.message,
          causeCode: cause && "code" in cause ? cause.code : undefined,
          causeMessage: cause?.message,
        });
        const apiAccessDenied = cause?.message.includes(
          "is not authorized to access resource server",
        );
        destination = apiAccessDenied
          ? "/login?error=api_access"
          : "/login?error=authentication";
      }
      return NextResponse.redirect(
        new URL(destination, process.env.APP_BASE_URL!),
      );
    },
  });
  return client;
}
