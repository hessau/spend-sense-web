export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

export type AuthenticatedUser = {
  id: string;
  email?: string;
  name?: string;
};

export type SessionState = {
  status: SessionStatus;
  user?: AuthenticatedUser;
};
