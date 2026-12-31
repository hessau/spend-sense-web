"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { usePathname, useRouter } from "next/navigation";
import { data } from "../../lib/api/browser";
import { refreshFinancialResources } from "../../lib/financial-refresh";
import type {
  AccountResponse,
  AccountType,
  Category,
  Currency,
  ProfileResponse,
} from "../../lib/api/models";
import {
  Field as TextField,
  ErrorNotice,
  Panel,
  ResourceState,
  useResource,
  OnboardingProgress,
} from "./shared";
export type ReferenceData = {
  userId: number;
  accounts: AccountResponse[];
  currencies: Currency[];
  types: AccountType[];
  categories: Category[];
  refresh: () => void;
  cardsEnabled: boolean;
  /** The time zone saved with the budget, which decides each day and month. None until budgets are set up. */
  timezone?: string | null;
};
const Context = createContext<ReferenceData | null>(null);
export function useFinance() {
  const value = useContext(Context);
  if (!value) throw new Error("Financial reference data is unavailable.");
  return value;
}
export function Workspace({ children, cardsEnabled = false }: { children: ReactNode; cardsEnabled?: boolean }) {
  const profile = useResource(() => data<ProfileResponse>("me/profile"), []);
  const reloadProfile = profile.reload;
  const path = usePathname();
  const router = useRouter();
  const needsProfile = profile.value?.state === "needs_profile";
  useEffect(() => {
    if (needsProfile && path !== "/onboarding") router.replace("/onboarding");
  }, [needsProfile, path, router]);
  useEffect(() => {
    const reload = () => reloadProfile();
    window.addEventListener("spendsense:profile-required", reload);
    return () =>
      window.removeEventListener("spendsense:profile-required", reload);
  }, [reloadProfile]);
  if (!profile.value)
    return <ResourceState error={profile.error} reload={profile.reload} />;
  if (profile.value.state !== "complete")
    return (
      <Stack spacing={3} sx={{ width: "100%", maxWidth: 640, mx: "auto" }}>
        <OnboardingProgress step={0} />
        <ProfileForm profile={profile.value} onComplete={profile.reload} />
      </Stack>
    );
  return (
    <ReferenceProvider key={profile.value.user.id} userId={profile.value.user.id} cardsEnabled={cardsEnabled}>
      {children}
    </ReferenceProvider>
  );
}
function ReferenceProvider({
  children,
  userId,
  cardsEnabled,
}: {
  children: ReactNode;
  userId: number;
  cardsEnabled: boolean;
}) {
  const [success, setSuccess] = useState(false);
  const refs = useResource(async () => {
    const [accounts, currencies, types, categories, { timezone }] = await Promise.all([
      data<AccountResponse[]>("accounts"),
      data<Currency[]>("currencies"),
      data<AccountType[]>("account-types"),
      data<Category[]>("categories"),
      data<{ timezone: string | null }>("budget-settings"),
    ]);
    return { accounts, currencies, types, categories, timezone };
  }, [], ["accounts", "categories"], true);
  if (!refs.value)
    return <ResourceState error={refs.error} reload={refs.reload} />;
  return (
    <Context.Provider
      value={{
        ...refs.value,
        userId,
        cardsEnabled,
        refresh: () => {
          setSuccess(true);
          refreshFinancialResources(["accounts", "categories", "transactions", "dashboard", "cards", "statements", "plans", "allocations"]);
        },
      }}
    >
      {success ? (
        <Alert
          severity="success"
          role="status"
          onClose={() => setSuccess(false)}
          sx={{ mb: 3 }}
        >
          Changes saved. Refreshing your financial information.
        </Alert>
      ) : null}
      <ErrorNotice error={refs.error} />
      {children}
    </Context.Provider>
  );
}
export function ProfileForm({
  profile,
  onComplete,
}: {
  profile: ProfileResponse;
  onComplete?: () => void;
}) {
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const path = usePathname();
  return (
    <Stack spacing={3} sx={{ maxWidth: 640 }}>
      <Typography component="h1" variant="h5">
        {profile.state === "complete"
          ? "Your profile"
          : "Let’s set up your profile"}
      </Typography>
      <Typography color="text.secondary">
        Your profile keeps your financial records together. Your email comes
        from your sign-in provider.
      </Typography>
      <Panel error={error}>
        <Stack
          component="form"
          spacing={3}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError(undefined);
            const form = new FormData(e.currentTarget);
            const input: Record<string, string> = {};
            for (const key of profile.missing_fields)
              if (["username", "first_name", "last_name"].includes(key))
                input[key] = String(form.get(key) || "").trim();
            try {
              await data("me/profile", { method: "POST", json: input });
              onComplete?.();
              router.replace(
                path === "/settings" ? "/settings" : "/onboarding",
              );
              router.refresh();
            } catch (err) {
              setError(err);
            } finally {
              setBusy(false);
            }
          }}
        >
          <TextField
            label="Email"
            value={profile.user.email}
            slotProps={{ input: { readOnly: true } }}
          />
          {(
            [
              ["username", "Username"],
              ["first_name", "First name"],
              ["last_name", "Last name"],
            ] as const
          ).map(([key, label]) => (
            <TextField
              key={key}
              name={key}
              label={label}
              defaultValue={profile.user[key] || ""}
              required
              slotProps={{
                input: { readOnly: !profile.missing_fields.includes(key) },
                htmlInput:
                  key === "username"
                    ? { pattern: "[A-Za-z0-9_-]{3,30}", maxLength: 30 }
                    : { maxLength: 100 },
              }}
              helperText={
                key === "username" && profile.missing_fields.includes(key)
                  ? "3–30 letters, numbers, underscores or hyphens."
                  : undefined
              }
            />
          ))}
          <ErrorNotice error={error} />
          {profile.state !== "complete" ? (
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? "Saving…" : "Complete profile"}
            </Button>
          ) : (
            <Alert severity="info">
              Your completed profile fields are read-only.
            </Alert>
          )}
        </Stack>
      </Panel>
    </Stack>
  );
}
export function SettingsScreen() {
  const result = useResource(() => data<ProfileResponse>("me/profile"), []);
  const { timezone } = useFinance();
  return result.value ? (
    <Stack spacing={3}>
      <ProfileForm profile={result.value} />
      <Panel>
        <Stack spacing={1} sx={{ maxWidth: 640 }}>
          <Typography component="h2" variant="h6">Time zone</Typography>
          <Typography>{timezone ?? "Not chosen yet. You choose it when you set up your budget."}</Typography>
          <Typography variant="body2" color="text.secondary">
            {timezone
              ? "It decides the day and the month of everything you record: budget months, period totals, and the dates and times you see and type. It cannot be changed yet."
              : "Until then, dates and times follow this device."}
          </Typography>
        </Stack>
      </Panel>
    </Stack>
  ) : (
    <ResourceState error={result.error} reload={result.reload} />
  );
}
