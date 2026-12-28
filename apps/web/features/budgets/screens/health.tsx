import { Chip } from "@mui/material";
import type { Health } from "../api/models";

const words = {
  covered: { label: "Covers the plan", color: "success" },
  needs_reserve: { label: "Needs your reserve", color: "warning" },
  short: { label: "Not enough, even with your reserve", color: "error" },
} as const;

export function HealthChip({ health }: { health: Health }) {
  return <Chip size="small" color={words[health].color} label={words[health].label} />;
}
