"use client";

import Badge from "@mui/material/Badge";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Dialog from "@mui/material/Dialog";
import Table from "@mui/material/Table";
import TableContainer from "@mui/material/TableContainer";
import TextField from "@mui/material/TextField";
import Box from "@mui/material/Box";
import type { BadgeProps } from "@mui/material/Badge";
import type { ButtonProps } from "@mui/material/Button";
import type { CardProps } from "@mui/material/Card";
import type { DialogProps } from "@mui/material/Dialog";
import type { TableProps } from "@mui/material/Table";
import type { TextFieldProps } from "@mui/material/TextField";
import type { ReactNode } from "react";

export function SpendSenseButton({ sx, ...props }: ButtonProps) {
  return <Button {...props} sx={[{ minHeight: 44 }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} />;
}

export function SpendSenseTextField({ sx, ...props }: TextFieldProps) {
  return (
    <TextField
      {...props}
      sx={[
        { "& .MuiInputBase-input": { fontSize: 16 } },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
      ]}
    />
  );
}

export function SpendSenseDialog({ sx, ...props }: DialogProps) {
  return (
    <Dialog
      {...props}
      fullWidth={props.fullWidth ?? true}
      sx={[{ "& .MuiDialog-paper": { m: { xs: 2, sm: 3 }, width: "100%" } }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    />
  );
}

export function SpendSenseBadge({ sx, ...props }: BadgeProps) {
  return <Badge {...props} sx={[{ "& .MuiBadge-badge": { fontWeight: 700 } }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} />;
}

export function SpendSenseCard({ sx, ...props }: CardProps) {
  return <Card {...props} sx={[{ overflow: "hidden" }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} />;
}

export type ResponsiveTableProps = TableProps & {
  mobileFallback?: ReactNode;
};

export function SpendSenseTable({ mobileFallback, children, sx, ...props }: ResponsiveTableProps) {
  return (
    <Box>
      <TableContainer
        sx={{
          display: { xs: mobileFallback ? "none" : "block", md: "block" },
          overflowX: "auto"
        }}
      >
        <Table {...props} sx={[{ minWidth: 640 }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}>
          {children}
        </Table>
      </TableContainer>
      {mobileFallback ? <Box sx={{ display: { xs: "block", md: "none" } }}>{mobileFallback}</Box> : null}
    </Box>
  );
}
