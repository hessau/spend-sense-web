let signingOut = false;

export function signOutForAuthenticationFailure() {
  if (signingOut) return;
  signingOut = true;
  // Use a full navigation so the SDK clears the HTTP-only session cookie.
  window.location.replace("/auth/logout");
}

export function isAuthenticationFailure(status: number, code?: string) {
  return status === 401 || (status === 403 && [
    "unauthorized", "forbidden", "invalid_token", "session_expired", "access_denied",
  ].includes(code || ""));
}
