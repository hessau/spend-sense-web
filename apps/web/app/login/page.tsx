import { Alert, Button, Paper, Stack, Typography } from "@mui/material";
import { authConfigured } from "../../lib/auth/server";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  return (
    <Stack
      component="main"
      spacing={3}
      sx={{ maxWidth: 520, mx: "auto", px: 3, py: 10 }}
    >
      <Typography color="primary" sx={{ fontWeight: 800 }}>
        SpendSense
      </Typography>
      <Typography variant="h3" component="h1">
        A clearer view of your money.
      </Typography>
      <Typography color="text.secondary">
        Track accounts, spending, and transfers in every currency you use.
      </Typography>
      {!authConfigured() ? (
        <Alert severity="info">
          Sign-in needs server configuration. Set the Auth0 variables documented
          in .env.example to connect your identity provider.
        </Alert>
      ) : null}
      {params.error ? (
        <Alert severity="error">
          {params.error === "api_access"
            ? "Sign-in is unavailable because this application is not authorized to access the SpendSense API. The administrator needs to enable user-delegated access in Auth0."
            : "We couldn’t complete sign-in. Please try again."}
        </Alert>
      ) : null}
      <Paper sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Button
            variant="contained"
            href="/auth/login"
            disabled={!authConfigured()}
          >
            Log in
          </Button>
          <Button
            href="/auth/login?screen_hint=signup"
            disabled={!authConfigured()}
          >
            Create an account
          </Button>
          <Typography variant="body2" color="text.secondary">
            Password recovery and email verification are available through the
            secure login screen.
          </Typography>
        </Stack>
      </Paper>
    </Stack>
  );
}
