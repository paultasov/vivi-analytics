import { describe, it, expect } from "vitest";
import {
  billedMinutes,
  alignPreviousPeriod,
  bucket,
  timeBuckets,
  filterCases,
  filterData,
  financeTotals,
  initialFilters,
  previousPeriod,
  ratio,
  services,
  validRange,
  cases,
} from "../src/entities/analytics";
describe("dates and filtering", () => {
  it("compares equally long periods across the year boundary", () => {
    expect(
      previousPeriod({
        ...initialFilters,
        from: "2026-01-01",
        to: "2026-01-07",
      }),
    ).toMatchObject({ from: "2025-12-25", to: "2025-12-31" });
    expect(previousPeriod(initialFilters)).toMatchObject({
      from: "2024-12-01",
      to: "2025-11-30",
    });
  });
  it("rejects empty and inverted date ranges", () => {
    for (const f of [
      { ...initialFilters, from: "" },
      { ...initialFilters, to: "" },
      { ...initialFilters, from: "2027-01-01" },
    ]) {
      expect(validRange(f)).toBe(false);
      expect(filterData(services, f)).toEqual([]);
    }
  });
  it("combines all dimensions and limits events to the report date", () => {
    const f = {
      ...initialFilters,
      from: "2026-01-01",
      to: "2026-12-31",
      clinic: "Olympus Clinic",
      city: "Москва",
      manager: "Мария",
      directionId: "rhinoplasty" as const,
      operationTypeId: "",
    };
    const a = filterData(services, f);
    expect(a.length).toBeGreaterThan(0);
    expect(
      a.every(
        (x) =>
          x.clinic === f.clinic &&
          x.city === f.city &&
          x.manager === f.manager &&
          x.directionId === f.directionId &&
          x.date <= "2026-12-15",
      ),
    ).toBe(true);
  });
  it("keeps the year in weekly buckets", () => {
    expect(bucket("2026-01-01", "week")).toBe("2025-12-29");
    expect(bucket("2027-01-01", "week")).not.toBe(bucket("2026-01-01", "week"));
  });
  it("selects clinical cases by operation date and keeps problem dates separate", () => {
    const x = { ...cases[0], date: "2026-10-28", flagDate: "2026-11-03" };
    expect(filterCases([x], initialFilters)).toEqual([x]);
    expect(
      filterCases([x], {
        ...initialFilters,
        from: "2026-12-01",
        to: "2026-12-15",
      }),
    ).toEqual([]);
    expect(
      filterCases(
        [x],
        { ...initialFilters, from: "2026-12-01", to: "2026-12-15" },
        true,
      ),
    ).toEqual([x]);
    expect(filterCases([x], initialFilters)[0].date).toBe("2026-10-28");
    expect(
      filterCases([x], {
        ...initialFilters,
        from: "2026-10-01",
        to: "2026-10-31",
      }),
    ).toEqual([x]);
    expect(
      filterCases([x], {
        ...initialFilters,
        from: "2026-11-01",
        to: "2026-11-30",
      }),
    ).toEqual([]);
  });
});
describe("financial calculations", () => {
  it("keeps unknown revenue distinct from known zero", () => {
    const x = {
      ...services[0],
      cur: "AED" as const,
      revenue: null,
      costs: [100],
    };
    expect(financeTotals([x], "RUB")).toMatchObject({
      revenue: 0,
      cost: 2500,
      profit: null,
      roi: null,
      margin: null,
      missing: 1,
    });
    expect(financeTotals([{ ...x, revenue: 0 }], "RUB")).toMatchObject({
      profit: -2500,
      roi: -100,
      margin: null,
      missing: 0,
    });
  });
  it("preserves all known revenue and all expenses if some income is absent", () => {
    const a = {
        ...services[1],
        cur: "RUB" as const,
        revenue: 100,
        costs: [20],
      },
      b = { ...a, revenue: null, costs: [30] };
    expect(financeTotals([a, b], "RUB")).toMatchObject({
      revenue: 100,
      cost: 50,
      profit: null,
    });
    expect(financeTotals([a], "AED")).toMatchObject({
      revenue: 4,
      cost: 0.8,
      profit: 3.2,
    });
  });
  it("handles empty data and zero denominators", () => {
    expect(ratio(0, 0)).toBeNull();
    expect(financeTotals([], "RUB")).toMatchObject({
      revenue: 0,
      cost: 0,
      profit: 0,
      margin: null,
      roi: null,
    });
  });
  it("rounds rental time and preserves a minimum first hour", () => {
    expect([15, 30, 60].map((s) => billedMinutes(100, s))).toEqual([
      105, 120, 120,
    ]);
    expect(billedMinutes(20, 15)).toBe(60);
  });
});

it("aligns previous-period chart points by day without changing source dates", () => {
  const original = [
    { ...services[0], date: "2025-12-25" },
    { ...services[0], date: "2025-12-31" },
  ];
  const result = alignPreviousPeriod(original, {
    ...initialFilters,
    from: "2026-01-01",
    to: "2026-01-07",
  });
  expect(result.map((x) => x.date)).toEqual(["2026-01-01", "2026-01-07"]);
  expect(original.map((x) => x.date)).toEqual(["2025-12-25", "2025-12-31"]);
});

it("keeps empty intervals and leap days on the chart axis", () => {
  expect(
    timeBuckets(
      { ...initialFilters, from: "2024-01-15", to: "2024-04-03" },
      "month",
    ),
  ).toEqual(["2024-01", "2024-02", "2024-03", "2024-04"]);
  expect(
    timeBuckets(
      { ...initialFilters, from: "2024-02-28", to: "2024-03-01" },
      "day",
    ),
  ).toEqual(["2024-02-28", "2024-02-29", "2024-03-01"]);
  expect(
    timeBuckets(
      { ...initialFilters, from: "2026-12-14", to: "2026-12-31" },
      "day",
    ),
  ).toEqual(["2026-12-14", "2026-12-15"]);
});
