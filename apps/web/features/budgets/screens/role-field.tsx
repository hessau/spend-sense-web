import type { Ref } from "react";
import { FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Stack, Typography } from "@mui/material";
import type { AccountRole, RoleChoice } from "../api/models";

const roles: { role: AccountRole; name: string; effect: string }[] = [
  { role: "available", name: "Available", effect: "Money you can use. It is included in the money left at the end of the month." },
  { role: "reserve", name: "Reserve", effect: "Money you are setting aside. It is shown separately and not included in the money left." },
  { role: "excluded", name: "Excluded", effect: "Money the budget does not count." },
];

/** Shown once above the accounts. It opens with a tap or a key, because a phone has no pointer to hover with. */
export function RoleHelp() {
  return (
    <Typography component="details" color="text.secondary" sx={{ "& summary": { cursor: "pointer", color: "primary.main", width: "fit-content", py: 1 }, "& dl": { m: 0 }, "& dt": { fontWeight: 700, color: "text.primary" }, "& dd": { m: 0, mb: 2 } }}>
      <summary>What do these mean?</summary>
      <dl>{roles.map(({ role, name, effect }) => <div key={role}><dt>{name}</dt><dd>{effect}</dd></div>)}</dl>
    </Typography>
  );
}

export function RoleField({ account, value, onChange, required, chosenRef }: {
  account: string;
  value: AccountRole | null | undefined;
  onChange: (role: AccountRole) => void;
  required?: boolean;
  /** The chosen role's button. */
  chosenRef?: Ref<HTMLInputElement>;
}) {
  return (
    <FormControl component="fieldset" required={required} sx={{ minWidth: 0 }}>
      <FormLabel component="legend">Role of {account}</FormLabel>
      <RadioGroup row value={value ?? null} onChange={(event) => onChange(event.target.value as AccountRole)}>
        {roles.map(({ role, name }) => (
          <FormControlLabel key={role} value={role} label={name} sx={{ mr: 2, "& .MuiFormControlLabel-asterisk": { display: "none" } }}
            control={<Radio required={required} slotProps={{ input: { ref: role === value ? chosenRef : undefined } }} />} />
        ))}
      </RadioGroup>
    </FormControl>
  );
}

export type Roles = Partial<Record<number, AccountRole>>;
export type NamedAccount = { id: number; name: string };

/** One required role for each account. Nothing is chosen in advance, because a wrong guess changes the figures. */
export function RoleFields({ accounts, roles, onChange }: { accounts: NamedAccount[]; roles: Roles; onChange: (roles: Roles) => void }) {
  if (!accounts.length) return null;
  return (
    <Stack spacing={3}>
      <RoleHelp />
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
