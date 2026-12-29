import { Checkbox, FormControlLabel, FormHelperText } from "@mui/material";

/** For a payment lower than what was planned, when nothing more will follow. */
export function FinalPayment({ income, checked, onChange }: { income: boolean; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div>
      <FormControlLabel label="This is the final payment" control={
        <Checkbox checked={checked} onChange={(event) => onChange(event.target.checked)} slotProps={{ input: { "aria-describedby": "final-payment-help" } }} />} />
      <FormHelperText id="final-payment-help">
        {income ? "The item is then received, and no more is expected." : "The item is then paid, and the rest of its plan returns to your money left."}
      </FormHelperText>
    </div>
  );
}
