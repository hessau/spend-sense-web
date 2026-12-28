import { useRef, useState } from "react";
import { isInputError } from "./explain";

/**
 * Sends a change based on a version. Whatever the answer, `finish` loads the current values, except
 * when the person can correct what they typed and there is a form to show it in.
 */
export function useChange(finish: (error?: unknown) => void) {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function run(change: () => Promise<unknown>, onInputError?: (error: unknown) => void): Promise<"saved" | "invalid" | "refused" | undefined> {
    if (lock.current) return undefined;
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
    if (onInputError && isInputError(failure)) {
      onInputError(failure);
      return "invalid";
    }
    finish(failure);
    return failure ? "refused" : "saved";
  }
  return { busy, run };
}
