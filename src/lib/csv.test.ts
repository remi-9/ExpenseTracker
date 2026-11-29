import { describe, expect, test } from "bun:test";
import { parseCsv, planImport, toCsv } from "./csv";

describe("reading a CSV file", () => {
  test("splits rows and cells", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  test("keeps commas, quotes and line breaks inside quoted cells", () => {
    expect(parseCsv('note\n"Rice, 5kg"\n"He said ""hi"""\n"two\nlines"')).toEqual([
      ["note"],
      ["Rice, 5kg"],
      ['He said "hi"'],
      ["two\nlines"],
    ]);
  });

  test("handles Windows line endings and skips blank lines", () => {
    expect(parseCsv("a,b\r\n\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("planning an import", () => {
  const categories = [
    { id: "c1", name: "Food", kind: "expense" as const },
    { id: "c2", name: "Salary", kind: "income" as const },
    { id: "c3", name: "Fund", kind: "saving" as const },
  ];
  const accounts = [{ id: "a1", name: "Bank" }, { id: "a2", name: "Vault" }];
  const plan = (text: string) => planImport(parseCsv(text), categories, accounts);

  test("matches categories and accounts by name, whatever the case", () => {
    const { entries } = plan("date,category,amount,note,account\n2026-11-03,food,250.50,Lunch,BANK");
    expect(entries).toEqual([
      { occurred_on: "2026-11-03", category: "Food", amount: 250.5, note: "Lunch", account: "Bank" },
    ]);
  });

  test("accepts columns in any order and ignores ones it does not know", () => {
    const { entries } = plan("Amount,Extra,Date,Category\n100,x,2026-11-01,Salary");
    expect(entries).toEqual([{ occurred_on: "2026-11-01", category: "Salary", amount: 100, note: null, account: null }]);
  });

  test("lists categories and accounts that would have to be created", () => {
    const result = plan("date,category,amount,kind,account\n2026-11-01,Gym,900,expense,Wallet\n2026-11-02,Bonus,5000,income,Wallet");
    expect(result.newCategories).toEqual([
      { name: "Gym", kind: "expense" },
      { name: "Bonus", kind: "income" },
    ]);
    expect(result.newAccounts).toEqual(["Wallet"]);
  });

  test("a new category with no kind given counts as spending", () => {
    expect(plan("date,category,amount\n2026-11-01,Misc,10").newCategories).toEqual([{ name: "Misc", kind: "expense" }]);
  });

  test("reads amounts with commas and a peso sign, and dates written with slashes", () => {
    const { entries } = plan('date,category,amount\n11/03/2026,Food,"₱1,250.00"');
    expect(entries[0]).toMatchObject({ occurred_on: "2026-11-03", amount: 1250 });
  });

  test("skips bad rows and says why, by line number", () => {
    const result = plan("date,category,amount\nnot-a-date,Food,10\n2026-11-01,,10\n2026-11-01,Food,zero\n2026-11-01,Food,20");
    expect(result.entries.length).toBe(1);
    expect(result.skipped).toEqual([
      { line: 2, why: "the date is not one I can read" },
      { line: 3, why: "there is no category" },
      { line: 4, why: "the amount is not a number above zero" },
    ]);
  });

  test("refuses a file without the three columns it needs", () => {
    expect(plan("when,what\n1,2").error).toBe("The first row needs the columns date, category and amount.");
  });
});

describe("writing a CSV file", () => {
  test("quotes cells that need it and round-trips through the reader", () => {
    const rows = [
      ["date", "note"],
      ["2026-11-01", 'Rice, 5kg "premium"'],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe("importing what the export wrote", () => {
  const categories = [
    { id: "c1", name: "Food", kind: "expense" as const },
    { id: "c2", name: "Salary", kind: "income" as const },
    { id: "c3", name: "Fund", kind: "saving" as const },
  ];
  const accounts = [{ id: "a1", name: "Bank" }, { id: "a2", name: "Vault" }];
  const plan = (text: string) => planImport(parseCsv(text), categories, accounts);
  test("reads back a take-out the export wrote", () => {
    const { entries } = plan("date,kind,category,amount,note,account,moved_to,taken_out\n2026-11-10,saving,Fund,1500,,Bank,,yes");
    expect(entries).toEqual([{ occurred_on: "2026-11-10", category: "Fund", amount: 1500, note: null, account: "Bank", taken_out: true }]);
  });

  test("reads back savings moved to another account", () => {
    const { entries } = plan("date,category,amount,account,moved_to\n2026-11-02,Fund,8000,Bank,vault");
    expect(entries).toEqual([{ occurred_on: "2026-11-02", category: "Fund", amount: 8000, note: null, account: "Bank", moved_to: "Vault" }]);
  });

  test("an account named only as where savings moved to is created", () => {
    expect(plan("date,category,amount,account,moved_to\n2026-11-02,Fund,8000,Bank,Piggy").newAccounts).toEqual(["Piggy"]);
  });

  test("an empty taken_out cell is money put in, and moved_to counts only for savings", () => {
    const { entries } = plan("date,category,amount,account,moved_to,taken_out\n2026-11-02,Fund,100,Bank,,\n2026-11-03,Food,50,Bank,Vault,");
    expect(entries.map((e) => [e.taken_out, e.moved_to])).toEqual([
      [undefined, undefined],
      [undefined, undefined],
    ]);
  });

  test("a take-out outside savings is skipped with a reason", () => {
    const result = plan("date,category,amount,taken_out\n2026-11-03,Food,50,yes");
    expect(result.entries).toEqual([]);
    expect(result.skipped).toEqual([{ line: 2, why: "only savings can be taken out" }]);
  });

  test("a take-out stays in its account even if the line names somewhere to move it", () => {
    const { entries } = plan("date,category,amount,account,moved_to,taken_out\n2026-11-03,Fund,50,Bank,Vault,yes");
    expect(entries[0]).toEqual({ occurred_on: "2026-11-03", category: "Fund", amount: 50, note: null, account: "Bank", taken_out: true });
  });

  test("a new savings category named by a take-out takes its kind from the line", () => {
    const result = plan("date,kind,category,amount,taken_out\n2026-11-03,saving,Trip fund,50,yes");
    expect([result.newCategories, result.entries.length]).toEqual([[{ name: "Trip fund", kind: "saving" }], 1]);
  });

  test("an export of every kind of entry reads back the same", () => {
    const rows = [
      ["date", "kind", "category", "amount", "note", "account", "moved_to", "taken_out"],
      ["2026-11-01", "income", "Salary", 48000, null, "Bank", null, null],
      ["2026-11-02", "saving", "Fund", 8000, "Pay day", "Bank", "Vault", null],
      ["2026-11-10", "saving", "Fund", 1500, null, "Vault", null, "yes"],
    ];
    const { entries } = plan(toCsv(rows));
    expect(entries).toEqual([
      { occurred_on: "2026-11-01", category: "Salary", amount: 48000, note: null, account: "Bank" },
      { occurred_on: "2026-11-02", category: "Fund", amount: 8000, note: "Pay day", account: "Bank", moved_to: "Vault" },
      { occurred_on: "2026-11-10", category: "Fund", amount: 1500, note: null, account: "Vault", taken_out: true },
    ]);
  });
});
