import { describe, it, expect, vi } from "vitest";
import {
  leads,
  services,
  cases,
  reportDate,
  billedMinutes,
  initialFilters,
  filterData,
  financeTotals,
} from "../src/entities/analytics";

describe("longitudinal synthetic records", () => {
  it("covers three years with a growing practice and seasonality", () => {
    const months = new Set(leads.map((x) => x.date.slice(0, 7)));
    expect(months.size).toBe(36);
    expect(months.has("2024-01")).toBe(true);
    expect(months.has("2026-12")).toBe(true);
    expect(leads.length).toBeGreaterThan(3000);
    expect(services.length).toBeGreaterThan(2000);
    const count = (year: string) =>
      leads.filter((x) => x.date.startsWith(year)).length;
    expect(count("2026")).toBeGreaterThan(count("2025"));
    expect(count("2025")).toBeGreaterThan(count("2024"));
    expect(
      leads.filter((x) => x.date.startsWith("2026-10")).length,
    ).toBeGreaterThan(leads.filter((x) => x.date.startsWith("2026-07")).length);
    expect(
      services.filter((x) => x.kind === "operation").length,
    ).toBeGreaterThan(450);
  });
  it("keeps cohort stages, event chronology and patients consistent", () => {
    const byLead = new Map<string, typeof services>();
    for (const s of services)
      if (s.leadId) byLead.set(s.leadId, [...(byLead.get(s.leadId) ?? []), s]);
    expect(new Set(leads.map((x) => x.id)).size).toBe(leads.length);
    expect(new Set(services.map((x) => x.id)).size).toBe(services.length);
    for (const x of leads) {
      expect(x.date <= reportDate).toBe(true);
      expect(x.oper && !x.consult).toBe(false);
      expect(x.consult && !x.book).toBe(false);
      expect(x.deposit && !x.consult).toBe(false);
      const chronological = [
        x.date,
        x.bookedAt,
        x.consultedAt,
        x.depositAt,
        x.operatedAt,
      ].filter((d): d is string => d !== null);
      expect(chronological).toEqual([...chronological].sort());
      expect(chronological.every((d) => d <= reportDate)).toBe(true);
      const events = byLead.get(x.id) ?? [];
      expect(events.filter((s) => s.kind === "operation").length).toBe(
        Number(x.oper),
      );
      expect(events.filter((s) => s.kind === "consult").length).toBe(
        Number(x.consult),
      );
      expect(
        events.every(
          (s) =>
            s.patientId === x.patientId &&
            s.manager === x.manager &&
            s.city === x.city &&
            s.directionId === x.directionId &&
            s.operationTypeId === x.operationTypeId,
        ),
      ).toBe(true);
      for (const event of events)
        expect(event.date).toBe(
          event.kind === "consult" ? x.consultedAt : x.operatedAt,
        );
      if (x.loss) {
        expect(x.lostAt).not.toBeNull();
        expect(x.consult).toBe(false);
        expect(x.lostAt! <= reportDate).toBe(true);
      }
    }
  });
  it("keeps the surgeon in one city per day and limits the operating calendar", () => {
    const days = new Map<string, typeof services>();
    for (const s of services) {
      expect(s.date <= reportDate).toBe(true);
      days.set(s.date, [...(days.get(s.date) ?? []), s]);
    }
    for (const events of days.values()) {
      expect(new Set(events.map((x) => x.city)).size).toBe(1);
      expect(
        events.filter((x) => x.kind === "operation" || x.kind === "assist")
          .length,
      ).toBeLessThanOrEqual(2);
      expect(
        events.filter((x) => x.kind === "consult").length,
      ).toBeLessThanOrEqual(6);
    }
  });
  it("retains original currencies, protocol fallback and historical rental steps", () => {
    expect(new Set(services.map((x) => x.cur)).size).toBeGreaterThanOrEqual(3);
    expect(
      new Set(
        services.filter((x) => x.kind === "operation").map((x) => x.step),
      ),
    ).toEqual(new Set([15, 30, 60]));
    for (const x of services) {
      expect(x.costs.length).toBe(9);
      expect(x.costs.every((n) => Number.isFinite(n) && n >= 0)).toBe(true);
      if (x.kind === "operation") {
        const rental =
          x.first +
          ((billedMinutes(x.minutes ?? x.planned, x.step) - 60) / 60) * x.next;
        expect(x.costs[0]).toBeCloseTo(rental, 2);
        if (x.protocolStartedAt && x.protocolEndedAt)
          expect(
            (Date.parse(x.protocolEndedAt) - Date.parse(x.protocolStartedAt)) /
              60000,
          ).toBe(x.minutes);
        else expect(x.minutes).toBeNull();
      }
      if (x.kind === "assist" && x.assistanceRate && x.revenue !== null) {
        const exact = (x.operationValue! * x.assistanceRate) / 100;
        expect(Math.abs(x.revenue - exact)).toBeLessThanOrEqual(
          x.cur === "RUB" ? 50 : 2.5,
        );
      }
    }
    expect(services.some((x) => x.revenue === null)).toBe(true);
    expect(services.some((x) => x.revenue === 0)).toBe(true);
    expect(
      financeTotals(filterData(services, initialFilters), "RUB").missing,
    ).toBe(0);
  });
  it("records each clinical flag independently after the actual operation", () => {
    const byId = new Map(services.map((x) => [x.id, x]));
    for (const x of cases) {
      expect(byId.get(x.id)?.kind).toBe("operation");
      expect(x.date).toBe(byId.get(x.id)?.date);
      expect(x.flagDate >= x.date && x.flagDate <= reportDate).toBe(true);
      expect(x.followUpDates.every((d) => d >= x.date && d <= reportDate)).toBe(
        true,
      );
      expect(x.lastContact >= x.date && x.lastContact <= reportDate).toBe(true);
      for (const event of x.statusHistory) {
        expect(event.date >= x.date && event.date <= reportDate).toBe(true);
        expect(event.author).toBeTruthy();
      }
      for (const [flag, resolved] of [
        ["dissatisfied", "dissatisfactionResolved"],
        ["complication", "complicationResolved"],
        ["revision", "revisionResolved"],
      ] as const) {
        const opened = x.statusHistory.find(
          (h) => h.flag === flag && h.action === "opened",
        );
        const closed = x.statusHistory.find(
          (h) => h.flag === flag && h.action === "resolved",
        );
        expect(x[flag]).toBe(!!opened);
        expect(x[resolved]).toBe(!!closed);
        if (closed) expect(closed.date >= opened!.date).toBe(true);
      }
    }
    expect(
      cases.some(
        (x) =>
          x.dissatisfactionDate !== null && x.dissatisfactionDate !== x.date,
      ),
    ).toBe(true);
  });
  it("is reproducible after module reload", async () => {
    const snapshot = {
      leads: JSON.stringify(leads),
      services: JSON.stringify(services),
      cases: JSON.stringify(cases),
    };
    vi.resetModules();
    const regenerated = await import("../src/entities/analytics/fixtures");
    expect(JSON.stringify(regenerated.leads)).toBe(snapshot.leads);
    expect(JSON.stringify(regenerated.services)).toBe(snapshot.services);
    expect(JSON.stringify(regenerated.cases)).toBe(snapshot.cases);
  });
});
