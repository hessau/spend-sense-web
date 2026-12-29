import { useRef, useState, type ReactNode } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";

export type Asked = {
  title: string;
  text: ReactNode;
  action: string;
  /** Gives the element that gets the focus, when the button that asked goes away too. */
  run: () => Promise<HTMLElement | null | undefined>;
  /** A second way to do it. */
  other?: Pick<Asked, "action" | "run">;
};

/** Asks before something is taken away. */
export function Question({ asked, busy, disabled = busy, onClose }: { asked?: Asked; busy: boolean; disabled?: boolean; onClose: () => void }) {
  // The words stay while the dialog fades out.
  const [shown, setShown] = useState(asked);
  if (asked && asked !== shown) setShown(asked);
  const next = useRef<HTMLElement | null>(null);
  const button = (choice?: Pick<Asked, "action" | "run">) => choice ? (
    <Button color="error" disabled={disabled} onClick={async () => {
      next.current = await choice.run() ?? null;
      onClose();
    }}>{choice.action}</Button>
  ) : null;
  return (
    <Dialog open={!!asked} onClose={() => { if (!busy) onClose(); }} aria-labelledby="question"
      slotProps={{ transition: { onExited: () => { next.current?.focus(); next.current = null; } } }}>
      <DialogTitle id="question">{shown?.title}</DialogTitle>
      <DialogContent>{shown?.text}</DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>Keep it</Button>
        {button(shown)}
        {button(shown?.other)}
      </DialogActions>
    </Dialog>
  );
}
