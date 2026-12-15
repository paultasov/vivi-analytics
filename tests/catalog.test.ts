import { describe, it, expect } from "vitest";
import {
  surgicalDirections,
  operationTypes,
  leads,
  services,
  cases,
  filterData,
  initialFilters,
  operationBreakdown,
} from "../src/entities/analytics";

describe("current surgical catalog", () => {
  it("keeps six directions and two separate contexts for gynecomastia", () => {
    expect(surgicalDirections.map((d) => d.name)).toEqual([
      "Ринопластика",
      "Маммопластика",
      "Липо / абдомино / бодилифт",
      "Лицо / шея",
      "Тело",
      "Интимная пластика",
    ]);
    const gynecomastia = operationTypes.filter(
      (o) => o.name === "Гинекомастия",
    );
    expect(gynecomastia.map((o) => o.directionId)).toEqual([
      "mammoplasty",
      "body",
    ]);
    expect(new Set(gynecomastia.map((o) => o.id)).size).toBe(2);
    expect(
      surgicalDirections.find((d) => d.id === "intimate")!.operations,
    ).toEqual([{ id: "intimate-general", name: "Интимная пластика" }]);
  });
  it("assigns every record to a valid direction and a type within that direction", () => {
    for (const record of [...leads, ...services, ...cases]) {
      const direction = surgicalDirections.find(
        (d) => d.id === record.directionId,
      )!;
      expect(direction).toBeDefined();
      if (direction.operations.length)
        expect(
          direction.operations.some((o) => o.id === record.operationTypeId),
        ).toBe(true);
      else expect(record.operationTypeId).toBeNull();
    }
    expect(
      surgicalDirections.every((d) =>
        services.some((s) => s.kind === "operation" && s.directionId === d.id),
      ),
    ).toBe(true);
    expect(
      operationTypes.every((o) =>
        services.some(
          (s) => s.kind === "operation" && s.operationTypeId === o.id,
        ),
      ),
    ).toBe(true);
  });
  it("filters both levels without leaking identically named operations from another group", () => {
    const f = {
      ...initialFilters,
      from: "2024-01-01",
      to: "2026-12-15",
      directionId: "mammoplasty" as const,
      operationTypeId: "mammoplasty-gynecomastia",
    };
    const matched = filterData(services, f);
    expect(matched.length).toBeGreaterThan(0);
    expect(
      matched.every(
        (s) =>
          s.directionId === "mammoplasty" &&
          s.operationTypeId === "mammoplasty-gynecomastia",
      ),
    ).toBe(true);
    expect(filterData(services, { ...f, directionId: "body" })).toEqual([]);
    const intimate = filterData(services, {
      ...f,
      directionId: "",
      operationTypeId: "intimate-general",
    });
    expect(intimate.length).toBeGreaterThan(0);
    expect(
      intimate.every(
        (x) =>
          x.directionId === "intimate" &&
          x.operationTypeId === "intimate-general",
      ),
    ).toBe(true);

    const all = filterData(services, {
      ...f,
      directionId: "",
      operationTypeId: "",
    }).filter((s) => s.kind === "operation");
    const total = surgicalDirections.reduce(
      (n, d) =>
        n +
        filterData(all, { ...f, directionId: d.id, operationTypeId: "" })
          .length,
      0,
    );
    expect(total).toBe(all.length);
  });
});

it("rebuilds operation chart labels and totals from the current six-direction catalog", () => {
  const operations = filterData(services, initialFilters).filter(
    (s) => s.kind === "operation",
  );
  const chart = operationBreakdown(operations);
  expect(new Set(chart.map(([name]) => name))).toEqual(
    new Set(surgicalDirections.map((d) => d.name)),
  );
  expect(chart.reduce((total, [, count]) => total + count, 0)).toBe(
    operations.length,
  );
  for (const direction of surgicalDirections) {
    const rows = operationBreakdown(operations, direction.id);
    const total = operations.filter(
      (x) => x.directionId === direction.id,
    ).length;
    expect(rows.reduce((n, [, count]) => n + count, 0)).toBe(total);
    if (direction.operations.length)
      expect(new Set(rows.map(([name]) => name))).toEqual(
        new Set(direction.operations.map((o) => o.name)),
      );
  }
});
