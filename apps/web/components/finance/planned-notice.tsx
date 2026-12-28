import { Alert } from "@mui/material";

export function PlannedNotice({ name }: { name?: string }) {
  return <Alert severity="info">It will be linked to {name ? `“${name}”` : "a planned item"} in your budget, for the whole amount.</Alert>;
}
