import { expect, it } from "vitest";
import { itemNames } from "../features/budgets/logic/item-names";

it("tells items of the same name apart by their date, and then by a number", () => {
  const item = (id: number, name: string, expected_date: string) => ({ id, name, expected_date });
  const names = itemNames([item(1, "Rent", "2027-01-05"), item(2, "Food", "2027-01-05"), item(3, "Rent", "2027-01-10"), item(4, "Rent", "2027-01-10")], (day) => day);
  expect([...names.values()]).toEqual(["Rent (2027-01-05)", "Food", "Rent (2027-01-10)", "Rent (2027-01-10), 2"]);
});
