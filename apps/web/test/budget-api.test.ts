import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DELETE, GET, PATCH, POST } from "../app/api/backend/[...path]/route";
import { budgetApi } from "../features/budgets/api/budget-api";

// Each call goes through the real server boundary, so a route missing from its list fails here.
import { purchaseLimits } from "../features/budgets/api/models";
import contract from "../lib/api/openapi.json";
const auth = vi.hoisted(() => ({ getSession: vi.fn(), getAccessToken: vi.fn() }));
vi.mock("../lib/auth/server", () => ({ authConfigured: () => true, getAuth: () => auth }));
vi.mock("../lib/env", () => ({ getApiBaseUrl: () => "http://backend.test" }));

const handlers = { GET, POST, PATCH, DELETE };
const backend = vi.fn();
function boundary(path: string, init: RequestInit = {}) {
  const url = new URL(path, "http://localhost");
  const method = (init.method || "GET") as keyof typeof handlers;
  const headers = new Headers(init.headers);
  headers.set("origin", "http://localhost");
  const segments = url.pathname.replace("/api/backend/", "").split("/");
  return handlers[method](new Request(url, { ...init, headers }), { params: Promise.resolve({ path: segments }) });
}
const answer = (value: unknown, status = 200) => backend.mockResolvedValue(Response.json({ data: value }, { status }));
function sent() {
  expect(backend).toHaveBeenCalledOnce();
  const [url, init] = backend.mock.calls[0]!;
  return {
    call: `${init.method} ${String(url).replace("http://backend.test/v1/", "")}`,
    key: init.headers.get("Idempotency-Key"),
    body: init.body ? JSON.parse(init.body) : undefined,
  };
}

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", "http://localhost");
  // Budgets do not depend on the card screens being turned on.
  vi.stubEnv("CREDIT_CARD_EXPERIENCE_ENABLED", "false");
  auth.getSession.mockResolvedValue({ user: { sub: "user" } });
  auth.getAccessToken.mockResolvedValue({ token: "server-only-token" });
  backend.mockReset();
  vi.stubGlobal("fetch", (input: unknown, init?: RequestInit) =>
    String(input).startsWith("/api/backend/") ? boundary(String(input), init) : backend(input, init));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const item = { type: "expense", name: "Rent", category_id: 2, currency_id: 1, amount: "8000.50", expected_date: "2027-01-15", included: true } as const;
const roles = [{ account_id: 4, role: "available" } as const];

it("reads the settings and the month", async () => {
  const settings = { setup_required: false, timezone: "America/Mexico_City", current_month: "2027-01" };
  answer(settings);
  expect(await budgetApi.settings()).toEqual(settings);
  expect(sent()).toEqual({ call: "GET budget-settings", key: null, body: undefined });
  backend.mockReset();
  answer({ month: "2027-01", saved: false });
  expect(await budgetApi.month("2027-01")).toEqual({ month: "2027-01", saved: false });
  expect(sent().call).toBe("GET budgets/2027-01");
});

it("reads the months ahead and the earlier ones", async () => {
  for (const [run, call, value, expected] of [
    [() => budgetApi.outlook(), "GET budget-outlook", { months: [], closing_pending: false }, { months: [], closing_pending: false }],
    [() => budgetApi.pastMonths(), "GET budgets", [{ month: "2026-12" }], ["2026-12"]],
    [() => budgetApi.results("2026-12"), "GET budgets/2026-12/results", { month: "2026-12" }, { month: "2026-12" }],
  ] as const) {
    backend.mockReset();
    answer(value);
    expect(await run()).toEqual(expected);
    expect(sent().call).toBe(call);
  }
});

it("offers the purchase limits of the contract", () => {
  const { payments, first_month } = contract.components.schemas.PreviewPurchase.properties;
  expect([payments.minimum, payments.maximum]).toEqual([1, purchaseLimits.payments]);
  expect(first_month.description).toContain(`one of the next ${purchaseLimits.monthsAhead}.`);
});

it("previews a purchase without a key, because nothing is saved", async () => {
  for (const way of [{ first_month: "2027-02" }, { card: { account_id: 4, purchase_date: "2027-02-10" } }]) {
    const purchase = { currency_id: 1, amount: "100", payments: 3, ...way };
    backend.mockReset();
    answer({ health: "covered" });
    expect(await budgetApi.previewPurchase(purchase)).toEqual({ health: "covered" });
    expect(sent()).toEqual({ call: "POST budget-purchase-preview", key: null, body: purchase });
  }
});

it("sets up, starts a month and adds an item with the key it was given", async () => {
  const setup = { timezone: "America/Mexico_City", account_roles: roles };
  const start = { month: "2027-01", account_roles: roles };
  for (const [run, call, body] of [
    [() => budgetApi.setUp(setup, "key-1"), "POST budget-settings", setup],
    [() => budgetApi.startMonth(start, "key-1"), "POST budgets", start],
    [() => budgetApi.addItem("2027-01", item, "key-1"), "POST budgets/2027-01/items", item],
  ] as const) {
    backend.mockReset();
    answer({ version: 1 }, 201);
    expect(await run()).toEqual({ version: 1 });
    expect(sent()).toEqual({ call, key: "key-1", body });
  }
});

it("sends the version a role or item change is based on", async () => {
  answer({ month: "2027-01", version: 4 });
  expect(await budgetApi.changeRole("2027-01", 9, "reserve", 3)).toEqual({ month: "2027-01", version: 4 });
  expect(sent()).toEqual({ call: "PATCH budgets/2027-01/accounts/9", key: null, body: { role: "reserve", expected_version: 3 } });
  backend.mockReset();
  answer({ id: 7, version: 3 });
  expect(await budgetApi.changeItem({ id: 7, version: 2 }, { included: false })).toEqual({ id: 7, version: 3 });
  expect(sent()).toEqual({ call: "PATCH budget-items/7", key: null, body: { included: false, expected_version: 2 } });
});

it("carries items over together, each from its version", async () => {
  const moved = [{ id: 7, version: 3 }, { id: 8, version: 2 }];
  answer(moved);
  expect(await budgetApi.carryOver("2027-01", [{ id: 7, version: 2 }, { id: 8, version: 1 }])).toEqual(moved);
  expect(sent()).toEqual({ call: "POST budgets/2027-01/carry-overs", key: null,
    body: { items: [{ id: 7, expected_version: 2 }, { id: 8, expected_version: 1 }] } });
});

it("removes an item, which the API answers with no content", async () => {
  backend.mockResolvedValue(new Response(null, { status: 204 }));
  await expect(budgetApi.removeItem({ id: 7, version: 2 })).resolves.toBeUndefined();
  expect(sent()).toEqual({ call: "DELETE budget-items/7?expected_version=2", key: null, body: undefined });
});

const rent = { type: "expense", name: "Rent", category_id: 2, currency_id: 1, amount: "8000.50", every: "half_month", day: 15, second_day: 31, month: null } as const;

it("lists, adds, changes and stops what repeats", async () => {
  const saved = { id: 3, version: 2 };
  for (const [run, call, key, body] of [
    [() => budgetApi.templates(), "GET budget-templates", null, undefined],
    [() => budgetApi.addTemplate(rent, "key-1"), "POST budget-templates", "key-1", { template: rent }],
    [() => budgetApi.addTemplate(rent, "key-1", "2027-01"), "POST budget-templates", "key-1", { template: rent, add_to_month: "2027-01" }],
    [() => budgetApi.changeTemplate(saved, rent), "PATCH budget-templates/3", null, { template: rent, expected_version: 2 }],
    [() => budgetApi.stopTemplate(saved), "DELETE budget-templates/3?expected_version=2", null, undefined],
    [() => budgetApi.changeItem(saved, { amount: "5" }, true), "PATCH budget-items/3", null, { amount: "5", expected_version: 2, from_now_on: true }],
    [() => budgetApi.removeItem(saved, true), "DELETE budget-items/3?expected_version=2&from_now_on=true", null, undefined],
  ] as const) {
    backend.mockReset();
    answer(saved);
    await run();
    expect(sent()).toEqual({ call, key, body });
  }
});

it("adds and removes a link, and lists what can be linked", async () => {
  answer({ id: 5 }, 201);
  expect(await budgetApi.addLink(7, { transaction_id: 9, amount: "100.50" }, "key-1")).toEqual({ id: 5 });
  expect(sent()).toEqual({ call: "POST budget-items/7/links", key: "key-1", body: { transaction_id: 9, amount: "100.50" } });
  backend.mockReset();
  backend.mockResolvedValue(new Response(null, { status: 204 }));
  await expect(budgetApi.removeLink(5)).resolves.toBeUndefined();
  expect(sent()).toEqual({ call: "DELETE budget-links/5", key: null, body: undefined });
  backend.mockReset();
  const page = { data: [], pagination: { limit: 20, offset: 40, has_more: false } };
  backend.mockResolvedValue(Response.json(page));
  expect(await budgetApi.linkable(7, 40)).toEqual(page);
  expect(sent().call).toBe("GET budget-items/7/linkable-transactions?limit=20&offset=40");
  backend.mockReset();
  answer({ unlinked_amount: "3", links: [], linkable_items: [] });
  expect(await budgetApi.transactionLinks(9)).toEqual({ unlinked_amount: "3", links: [], linkable_items: [] });
  expect(sent().call).toBe("GET transactions/9/budget-links");
});

it("passes on the API's refusal", async () => {
  backend.mockResolvedValue(Response.json({ error: { code: "budget_version_conflict", message: "Changed elsewhere." } }, { status: 409 }));
  await expect(budgetApi.removeItem({ id: 7, version: 2 })).rejects.toMatchObject({ status: 409, code: "budget_version_conflict" });
});

it.each([
  "budget-settings/1", "budgets/january", "budgets/2027-1", "budgets/2027-01/accounts", "budgets/2027-01/accounts/x",
  "budgets/2027-01/items/7", "budgets/2027-01/other", "budgets/2027-01/results/1", "budgets/results", "budget-outlook/1", "budget-purchase-preview/1", "budget-purchase", "budget-items", "budget-items/7/other",
  "budget-items/7/links/5", "budget-items/x/links", "budget-links", "budget-items/7/carry-over", "budgets/2027-01/carry-overs/7", "budget-links/x", "budget-links/5/other", "budget-templates/x", "budget-templates/3/other", "transactions/9/other", "transactions/9/budget-links/5",
])("does not let %s through", async (path) => {
  expect((await boundary(`/api/backend/${path}`)).status).toBe(404);
  expect(backend).not.toHaveBeenCalled();
});
