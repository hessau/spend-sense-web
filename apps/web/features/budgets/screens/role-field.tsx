import { Stack } from "@mui/material";
import { Field } from "../../../components/finance/shared";
import type { AccountRole, RoleChoice } from "../api/models";

export const roleNames: Record<AccountRole, string> = { available: "Available", reserve: "Reserve", excluded: "Excluded" };
const effects: Record<AccountRole, string> = {
  available: "counts as money you can use",
  reserve: "shown apart, not in the projection",
  excluded: "not counted",
};
const roles = Object.keys(roleNames) as AccountRole[];

export function RoleField({ account, value, onChange, required }: {
  account: string;
  value: AccountRole | null | undefined;
  onChange: (role: AccountRole) => void;
  required?: boolean;
}) {
  return (
    <Field select fullWidth label={`Role of ${account}`} required={required} value={value ?? ""}
      onChange={(event) => onChange(event.target.value as AccountRole)}
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
      <option value="" disabled>Choose a role</option>
      {roles.map((role) => <option key={role} value={role}>{roleNames[role]}: {effects[role]}</option>)}
    </Field>
  );
}

export type Roles = Partial<Record<number, AccountRole>>;
export type NamedAccount = { id: number; name: string };

/** One required role for each account. Nothing is chosen in advance, because a wrong guess changes the figures. */
export function RoleFields({ accounts, roles, onChange }: { accounts: NamedAccount[]; roles: Roles; onChange: (roles: Roles) => void }) {
  return (
    <Stack spacing={3}>
      {accounts.map(({ id, name }) =>
        <RoleField key={id} account={name} required value={roles[id]} onChange={(role) => onChange({ ...roles, [id]: role })} />)}
    </Stack>
  );
}
/** The browser does not submit the form until each of these accounts has a role. */
export function chosenRoles(accounts: NamedAccount[], roles: Roles): RoleChoice[] {
  return accounts.flatMap(({ id }) => { const role = roles[id]; return role ? [{ account_id: id, role }] : []; });
}
export function rolesFrom(choices: RoleChoice[] = []): Roles {
  return Object.fromEntries(choices.map(({ account_id, role }) => [account_id, role]));
}
