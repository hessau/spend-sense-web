import { afterEach, describe, expect, it, vi } from "vitest";
import fixtures from "./fixtures/credit-card-contracts.json";
import { cardApi } from "../lib/credit-cards/api";
import type { Currency } from "../lib/api/models";
import type { WireCardSummary, WirePlan, WirePreview, WireStatement } from "../lib/credit-cards/wire";
import { summary, plan, preview, statement } from "../lib/credit-cards/normalize";

// Copied from SpendSenseApi/docs/fixtures/credit-card-contracts.json. The backend
// routed tests verify these examples against real DTO serialization.
const currency: Currency = { id: 2, code: "MXN", name: "Peso", decimal_places: 2 };
function example<T>(name: string): T {
  const found = fixtures.cases.find((c) => c.name === name);
  if (!found) throw new Error(`Missing backend example: ${name}`);
  return structuredClone((found.response as { data: unknown }).data) as T;
}
afterEach(() => vi.unstubAllGlobals());

describe("published backend card responses", () => {
  it("maps the checked summary, action names and complete obligation totals", () => {
    const value = summary(example<WireCardSummary>("card_summary"), 7, [currency]);
    expect(value.ledger_balance).toBe("-16300");
    expect(value.outstanding_debt).toBe("16300");
    expect(value.unpaid_statement_total).toBe("4100");
    expect(value.unpaid_statement_count).toBe(2);
    expect(value.next_statement?.remaining_payment).toBe("300");
    expect(value.capabilities.add_purchase.allowed).toBe(true);
    expect(value.decimal_places).toBe(2);
  });
  it("keeps no-limit values null rather than inventing zero credit", () => {
    const value = summary(example<WireCardSummary>("no_limit_summary"), 7, [currency]);
    expect(value.credit_limit).toBeNull();
    expect(value.available_credit).toBeNull();
    expect(value.is_over_limit).toBeNull();
  });
  it("refuses missing money, incomplete capabilities or a mismatched currency", () => {
    const value = example<WireCardSummary>("card_summary");
    expect(() => summary({ ...value, total_debt: undefined! }, 7, [currency])).toThrow(/incomplete/);
    expect(() => summary({ ...value, capabilities: undefined! }, 7, [currency])).toThrow(/incomplete/);
    expect(() => summary(value, 7, [{ ...currency, code: "USD" }])).toThrow(/currency/);
    expect(() => summary(value, 8, [currency])).toThrow(/unavailable for this account/);
    expect(() => summary(value, 7, [])).toThrow(/currency/);
  });
  it("preserves null draft settlement fields", () => {
    const value = statement(example<WireStatement>("draft_statement"), [currency]);
    expect(value.status).toBe("draft");
    expect(value.remaining_payment).toBeNull();
    expect(value.payment_status).toBeNull();
  });
  it("derives exact billing progress from the complete embedded server schedule", () => {
    const wire = example<WirePlan>("saved_plan");
    const value = plan(wire, 7, [currency]);
    expect(value.schedule).toHaveLength(12);
    expect(value.billed_count).toBe(wire.installments!.filter((p) => p.billed_statement_id !== null).length);
    expect(value.remaining_scheduled_amount).toBeDefined();
    expect(() => plan({ ...wire, purchase_amount: "11999.99" }, 7, [currency])).toThrow(/incomplete/);
  });
  it.each([0, 2, 4])("handles 120 portions exactly at currency precision %s", (places) => {
    const wire = example<WirePlan>("saved_plan");
    wire.purchase_amount = "120";
    wire.installment_count = 120;
    wire.installments = Array.from({ length: 120 }, (_, i) => ({ ...wire.installments![0]!, installment_number: i + 1, principal_amount: "1", billed_statement_id: i < 20 ? 82 : null }));
    const value = plan(wire, 7, [{ ...currency, decimal_places: places }]);
    expect(value.billed_count).toBe(20);
    expect(value.remaining_scheduled_amount).toBe(places ? `100.${"0".repeat(places)}` : "100");
    expect(value.next_installment?.installment_number).toBe(21);
  });
  it("rejects mismatched nested account/currency summaries", () => {
    const wire = example<WireCardSummary>("card_summary");
    expect(() => summary({ ...wire, next_payment: { ...wire.next_payment!, account_id: 99 } }, 7, [currency])).toThrow(/unavailable/);
    expect(() => summary({ ...wire, next_payment: { ...wire.next_payment!, currency_id: 99 } }, 7, [currency])).toThrow(/currency/);
  });
  it("does not fabricate detail-only progress on list rows", () => {
    const wire = example<WirePlan>("saved_plan");
    delete wire.installments;
    expect(plan(wire, 7, [currency]).billed_count).toBeUndefined();
  });
  it("normalizes distinct regular and financed preview responses", () => {
    const regular = preview(example<WirePreview>("over_limit_regular_preview"), 7, [currency], false);
    const financed = preview(example<WirePreview>("twelve_installment_preview"), 7, [currency], true);
    expect(regular.schedule).toEqual([]);
    expect(regular.settings_version).toBeUndefined();
    expect(financed.schedule).toHaveLength(12);
    expect(financed.settings_version).toBe(1);
    expect(financed.credit_impact.decimal_places).toBe(2);
  });
  it("runs a real backend summary through the browser adapter", async () => {
    const fetcher = vi.fn(async (url: string) => Response.json({ data: url.endsWith("currencies") ? [currency] : example("card_summary") }));
    vi.stubGlobal("fetch", fetcher);
    const value = await cardApi.summary(7);
    expect(value.outstanding_debt).toBe("16300");
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/backend/accounts/7/credit-card-summary", "/api/backend/currencies"]);
  });
  it("uses owned account metadata for a retired historical currency", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json({ data: url.endsWith("currencies") ? [] : url.endsWith("accounts/7")
      ? { id: 7, category: "credit", currencies: [{ currency_id: 2, code: "MXN", name: "Peso", decimal_places: 2 }] }
      : example("card_summary") })));
    expect((await cardApi.summary(7)).decimal_places).toBe(2);
  });
  it("loads plan detail and its embedded schedule without a schedule endpoint", async () => {
    const fetcher = vi.fn(async (url: string) => Response.json({ data: url.endsWith("currencies") ? [currency] : url.endsWith("credit-card-settings") ? example("card_settings") : example("saved_plan") }));
    vi.stubGlobal("fetch", fetcher);
    const value = await cardApi.plan(7, 51);
    expect(value.schedule).toHaveLength(12);
    expect(value.billing_timezone).toBe("America/Mexico_City");
    expect(fetcher.mock.calls.map(([url]) => url)).not.toContain("/api/backend/installment-plans/51/installments");
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("keeps the reviewed parent version and nullable draft item identities", async () => {
    const wire = example<{ id: number | null; statement_id: number }[]>("installment_bill_item");
    wire[0]!.id = null;
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ data: wire, statement_id: 82, statement_version: 3, pagination: { limit: 1, offset: 0, has_more: false } })));
    const page = await cardApi.items(82, "limit=1");
    expect(page.statement_version).toBe(3);
    expect(page.data[0]?.id).toBeNull();
    expect(page.data[0]?.kind).toBe("installment");
    await expect(cardApi.items(99, "limit=1")).rejects.toThrow(/unavailable/);
  });
  it("retains allocation totals when an individual transfer lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("/transfers/")
      ? Response.json({ error: { code: "not_found", message: "Unavailable" } }, { status: 404 })
      : Response.json({ data: [{ id: 1, statement_id: 82, transfer_id: 91, amount: "2000", created_at: "2026-11-16T12:00:00Z" }], pagination: { limit: 20, offset: 0, has_more: false } })));
    const page = await cardApi.payments(82, "limit=20");
    expect(page.data[0]).toMatchObject({ amount: "2000", transaction_id: null, transfer_date: null });
  });
});


it("normalizes the fixed-day settings contract and old offset responses", async () => {
  const fixed=example<import("../lib/credit-cards/models").CardSettings>("fixed_day_card_settings");
  const stub=vi.fn().mockResolvedValue({ok:true,status:200,json:async()=>({data:fixed})});
  vi.stubGlobal("fetch",stub);
  expect((await cardApi.settings(7)).due_rule).toEqual({type:"day_of_month",day:5,month_offset:1});
  const legacy={...example<import("../lib/credit-cards/models").CardSettings>("card_settings"),due_rule:undefined};
  stub.mockResolvedValue({ok:true,status:200,json:async()=>({data:legacy})});
  expect((await cardApi.settings(7)).due_rule).toEqual({type:"days_after_close",days:20});
});
