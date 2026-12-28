import { Box, Stack, Typography } from "@mui/material";
import { Empty, Panel } from "../../../components/finance/shared";
import type { BudgetFigures } from "../api/models";
import { useBudgetFormat } from "../logic/format";
import { HealthChip } from "./health";

export const amountStyle = { whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" } as const;

/** The API's figures as they are. The page adds up nothing. */
export function Figures({ figures }: { figures: BudgetFigures[] }) {
  const { amount } = useBudgetFormat();
  if (!figures.length) return <Empty>There is no money to show yet. Give an account a role or plan an item.</Empty>;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(auto-fit, minmax(360px, 1fr))" }, gap: 3 }}>
      {figures.map((f) => (
        <Panel key={f.currency_id}>
          <Stack component="section" spacing={2} aria-label={`Figures in ${f.currency_code}`}>
            <Typography component="h2" variant="h6">{f.currency_code}</Typography>
            <div><HealthChip health={f.health} /></div>
            <Stack component="dl" spacing={1.5} sx={{ m: 0, "& dd": { m: 0 } }}>
              <div>
                <Typography component="dt" color="text.secondary">Projected money left at the end of the month</Typography>
                <Typography component="dd" sx={{ ...amountStyle, fontSize: { xs: 26, sm: 34 }, lineHeight: 1.4, fontWeight: 700 }}>{amount(f.projected_money_left, f)}</Typography>
              </div>
              {([
                ["Available now", f.available_now],
                ["Income still expected", f.income_expected],
                ["Remaining commitments", f.remaining_commitments],
                ["Reserve (not included)", f.reserve],
              ] as const).map(([label, value]) => (
                <Stack key={label} direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
                  <Typography component="dt" color="text.secondary">{label}</Typography>
                  <Typography component="dd" sx={{ ...amountStyle, fontWeight: 600 }}>{amount(value, f)}</Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
        </Panel>
      ))}
    </Box>
  );
}
