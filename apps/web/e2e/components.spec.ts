// Opens every Storybook story in a real browser, at the width of the project that runs it.
// It needs no sign-in and no API, so it runs on any computer.
import { expect, test } from "@playwright/test";

type Entry = { id: string; title: string; name: string; type: string };

test("every story renders without errors and fits the screen", async ({ page, request }) => {
  const index = await request.get("/index.json");
  expect(index.ok(), "Storybook is not being served").toBeTruthy();
  const stories = Object.values((await index.json()).entries as Record<string, Entry>).filter((entry) => entry.type === "story");
  expect(stories.length).toBeGreaterThan(0);

  const problems: string[] = [];
  let story = "";
  page.on("pageerror", (error) => problems.push(`${story}: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`${story}: ${message.text()}`);
  });

  for (const entry of stories) {
    story = `${entry.title} / ${entry.name}`;
    await page.goto(`/iframe.html?id=${entry.id}&viewMode=story`);
    await expect(page.locator("#storybook-root > *").first(), `${story} rendered nothing`).toBeVisible();
    if (await page.locator("body.sb-show-errordisplay").count()) problems.push(`${story}: Storybook shows its error screen`);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (extra > 1) problems.push(`${story}: ${extra}px wider than the screen`);
  }
  expect(problems).toEqual([]);
});
