import { Stack, Typography } from "@mui/material";
import { amountStyle } from "./figures";

/** Names and amounts, one pair on each line. */
export function Amounts({ rows }: { rows: readonly (readonly [label: string, amount: string])[] }) {
  return (
    <Stack component="dl" spacing={1} sx={{ m: 0, "& dd": { m: 0 } }}>
      {rows.map(([label, value]) => (
        <Stack key={label} direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
          <Typography component="dt" color="text.secondary">{label}</Typography>
          <Typography component="dd" sx={amountStyle}>{value}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}
