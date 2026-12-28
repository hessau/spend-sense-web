import { useRef, useState } from "react";

/**
 * Sends a change based on a version. Whatever the answer, `finish` loads the current values.
 */
export function useChange(finish: (error?: unknown) => void) {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function run(change: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    let failure: unknown;
    try {
      await change();
    } catch (error) {
      failure = error;
    }
    lock.current = false;
    setBusy(false);
    finish(failure);
  }
  return { busy, run };
}
