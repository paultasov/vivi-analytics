import { describe, it, expect } from "vitest";
import {
  bucketPeriodLabel,
  comparisonLabel,
  conversionHelp,
  initialFilters,
  sourceDetailLabel,
} from "../src/entities/analytics";

describe("report explanations", () => {
  it("states exact comparison dates and handles leap days", () => {
    expect(comparisonLabel(initialFilters)).toBe("01.12.2024–30.11.2025");
    expect(
      comparisonLabel({
        ...initialFilters,
        from: "2024-03-01",
        to: "2024-03-02",
      }),
    ).toBe("28.02.2024–29.02.2024");
  });
  it("labels actual bucket dates, including partial weeks and their comparison", () => {
    const filters = { ...initialFilters, from: "2026-01-01", to: "2026-01-10" };
    expect(bucketPeriodLabel("2025-12-29", "week", filters)).toBe(
      "01.01.2026–04.01.2026",
    );
    expect(bucketPeriodLabel("2025-12-29", "week", filters, true)).toBe(
      "22.12.2025–25.12.2025",
    );
    expect(bucketPeriodLabel("2026-01", "month", filters)).toBe(
      "01.01.2026–10.01.2026",
    );
  });
  it("explains empty denominators and human source names", () => {
    expect(conversionHelp(0, 0, "Переход")).toContain("не рассчитывается");
    expect(conversionHelp(204, 1436, "Переход")).toContain("14,2%");
    expect(sourceDetailLabel("Organic")).toBe("Без платной рекламы");
    expect(sourceDetailLabel("Ads")).toBe("Платная реклама");
  });
});
