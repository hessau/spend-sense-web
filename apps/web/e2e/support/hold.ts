// Keeps the app and the API running until `.auth/stop` appears. See "End-to-end tests" in the README.
// Ending the test, instead of the command, lets Playwright stop every server it started.
import { existsSync, rmSync } from "node:fs";
import { test } from "@playwright/test";
import { stack } from "./stack";

test("keeps the app running for exploring", async () => {
  test.setTimeout(0);
  rmSync(stack.files.stop, { force: true });
  console.log(`The app is running at ${stack.baseURL}. To stop it: touch apps/web/.auth/stop`);
  while (!existsSync(stack.files.stop)) await new Promise((done) => setTimeout(done, 1_000));
  rmSync(stack.files.stop);
});
