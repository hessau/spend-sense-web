import { Alert, Stack } from "@mui/material";
import type { Gaps } from "../api/models";

/** Says what the months ahead are missing, so that nobody relies on figures that are not complete. */
export function GapsNotice({ gaps: { closing_pending, roles_missing } }: { gaps: Gaps }) {
  if (!closing_pending && !roles_missing) return null;
  return (
    <Stack spacing={2}>
      {closing_pending ? <Alert severity="warning">A card has a bill to close. Its newer purchases are missing here until you close it.</Alert> : null}
      {roles_missing ? <Alert severity="warning">Some accounts have no role this month, so their money is not counted. Choose their roles on the budget page.</Alert> : null}
    </Stack>
  );
}
