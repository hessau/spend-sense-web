"use client";
import { useState } from "react";
import {
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { PageHeader } from "@spendsense/financial-components";
import { data } from "../../lib/api/browser";
import type { Category } from "../../lib/api/models";
import { useFinance } from "./workspace";
import {
  Field as TextField,
  Validation,
  Empty,
  ErrorNotice,
  Panel,
  Select,
} from "./shared";
export function CategoriesScreen() {
  const { categories, refresh } = useFinance();
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [edit, setEdit] = useState<Partial<Category>>();
  const [name, setName] = useState("");
  const [kind, setKind] = useState("expense");
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [transition, setTransition] = useState<Category>();
  function open(c: Partial<Category>) {
    setEdit(c);
    setName(c.name || "");
    setKind(c.type || "expense");
    setError(undefined);
  }
  const filtered = categories.filter(
    (c) => (!type || c.type === type) && (!status || c.status === status),
  );
  return (
    <Stack spacing={3}>
      <PageHeader
        title="Categories"
        description="Give income and spending a clear place. System categories are shared and read-only."
        actions={
          <Button variant="contained" onClick={() => open({})}>
            Add category
          </Button>
        }
      />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <Select
          label="Type"
          value={type}
          onChange={setType}
          options={["income", "expense"].map((t) => ({ id: t, name: t }))}
        />
        <Select
          label="Status"
          value={status}
          onChange={setStatus}
          options={["active", "inactive"].map((t) => ({ id: t, name: t }))}
        />
      </Stack>
      <ErrorNotice error={error} />
      {!filtered.length ? (
        <Empty>
          No matching categories. Change filters or add a personal category.
        </Empty>
      ) : (
        filtered.map((c) => (
          <Panel key={c.id}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              sx={{ justifyContent: "space-between" }}
            >
              <Stack spacing={1}>
                <Typography sx={{ fontWeight: 700 }}>{c.name}</Typography>
                <Stack direction="row" spacing={1}>
                  <Chip size="small" label={c.type} />
                  <Chip
                    size="small"
                    label={c.is_system ? "System" : "Personal"}
                  />
                  <Chip size="small" label={c.status} />
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {c.transaction_count} {c.transaction_count === 1 ? "transaction" : "transactions"}
                </Typography>
              </Stack>
              {!c.is_system ? (
                <Stack direction="row" spacing={1}>
                  <Button onClick={() => open(c)}>Edit</Button>
                  <Button
                    onClick={() => {
                      setError(undefined);
                      setTransition(c);
                    }}
                  >
                    {c.status === "active" ? "Deactivate" : "Reactivate"}
                  </Button>
                </Stack>
              ) : null}
            </Stack>
          </Panel>
        ))
      )}
      <Dialog
        open={!!edit}
        onClose={() => {
          if (!busy) setEdit(undefined);
        }}
        fullWidth
        aria-labelledby="category-title"
      >
        <Stack
          component="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError(undefined);
            try {
              await data(edit?.id ? `categories/${edit.id}` : "categories", {
                method: edit?.id ? "PATCH" : "POST",
                json: { name: name.trim(), type: kind },
              });
              setEdit(undefined);
              refresh();
            } catch (err) {
              setError(err);
            } finally {
              setBusy(false);
            }
          }}
        >
          <DialogTitle id="category-title">
            {edit?.id ? "Edit category" : "Add category"}
          </DialogTitle>
          <DialogContent>
            <Validation error={error}>
              <Stack spacing={3} sx={{ pt: 1 }}>
                <TextField
                  name="name"
                  label="Category name"
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 100 } }}
                />
                <Select
                  label="Type"
                  value={kind}
                  onChange={setKind}
                  required
                  disabled={!!edit?.transaction_count}
                  options={["income", "expense"].map((t) => ({
                    id: t,
                    name: t,
                  }))}
                />
                {edit?.transaction_count ? (
                  <Typography variant="body2">
                    Historically used categories keep their type.
                  </Typography>
                ) : null}
                <ErrorNotice error={error} />
              </Stack>
            </Validation>
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setEdit(undefined)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              Save category
            </Button>
          </DialogActions>
        </Stack>
      </Dialog>
      <Dialog
        open={!!transition}
        onClose={() => {
          if (!busy) setTransition(undefined);
        }}
        aria-labelledby="category-status-title"
      >
        <DialogTitle id="category-status-title">
          {transition?.status === "active" ? "Deactivate" : "Reactivate"}{" "}
          {transition?.name}?
        </DialogTitle>
        <DialogContent>
          <Typography>
            History stays available. Only active categories can be selected for
            new transactions.
          </Typography>
          <ErrorNotice error={error} />
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setTransition(undefined)}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (!transition || busy) return;
              setBusy(true);
              setError(undefined);
              try {
                await data(
                  `categories/${transition.id}/${transition.status === "active" ? "deactivate" : "reactivate"}`,
                  { method: "POST" },
                );
                setTransition(undefined);
                refresh();
              } catch (err) {
                setError(err);
              } finally {
                setBusy(false);
              }
            }}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
