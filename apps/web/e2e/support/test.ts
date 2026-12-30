// The `test` for scenarios that start with their own new user, on the real API.
import { expect, test as base, type Page } from "@playwright/test";
import { completeProfile, signInNewUser } from "./users";

export const test = base.extend<{ newUser: void }>({
  newUser: [
    async ({ page, context }, use) => {
      await signInNewUser(context);
      await completeProfile(context.request);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use();
      expect(errors, "The page must not throw errors").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Fails when the page scrolls sideways. */
export async function fitsTheScreen(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, "pixels wider than the screen").toBeLessThanOrEqual(1);
}
