import { surgicalDirections } from "./catalog";
import {
  reportDate,
  type ClinicalCase,
  type Currency,
  type Dimensions,
  type Filters,
  type Lead,
  type Service,
} from "./model";
export const rates: Record<Currency, number> = {
  RUB: 1,
  AED: 25,
  USD: 92,
  EUR: 100,
};
export const money = (n: number | null, currency: Currency = "RUB") =>
  n === null
    ? "—"
    : new Intl.NumberFormat("ru-RU", {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      }).format(n);
export const convert = (n: number, from: Currency, to: Currency) =>
  (n * rates[from]) / rates[to];
export const sum = <T>(items: T[], fn: (x: T) => number) =>
  items.reduce((s, x) => s + fn(x), 0);
export const ratio = (a: number, b: number) => (b ? (a / b) * 100 : null);
export const percent = (n: number | null) =>
  n === null
    ? "—"
    : `${n.toLocaleString("ru-RU", { maximumFractionDigits: 1 })}%`;
export const validRange = (f: Filters) => !!f.from && !!f.to && f.from <= f.to;
export function previousPeriod(f: Filters): Filters {
  const start = Date.parse(f.from + "T00:00:00Z"),
    end = Date.parse(f.to + "T00:00:00Z");
  return {
    ...f,
    from: new Date(start - (end - start + 86400000)).toISOString().slice(0, 10),
    to: new Date(start - 86400000).toISOString().slice(0, 10),
  };
}
export const matchDimensions = (x: Dimensions, f: Filters) =>
  (
    ["clinic", "city", "manager", "directionId", "operationTypeId"] as const
  ).every((k) => !f[k] || x[k] === f[k]);
export const filterData = <T extends Dimensions>(data: T[], f: Filters) =>
  validRange(f)
    ? data.filter(
        (x) =>
          x.date >= f.from &&
          x.date <= f.to &&
          x.date <= reportDate &&
          matchDimensions(x, f),
      )
    : [];
export const funnelCounts = (data: Lead[]) => [
  data.length,
  data.filter((x) => x.book).length,
  data.filter((x) => x.consult).length,
  data.filter((x) => x.oper).length,
];
export function financeTotals(data: Service[], currency: Currency) {
  const revenue = sum(data, (x) => convert(x.revenue ?? 0, x.cur, currency)),
    cost = sum(data, (x) =>
      convert(
        sum(x.costs, (n) => n),
        x.cur,
        currency,
      ),
    );
  const missing = data.filter((x) => x.revenue === null).length;
  const profit = missing ? null : revenue - cost;
  return {
    revenue,
    cost,
    missing,
    profit,
    margin: profit === null ? null : ratio(profit, revenue),
    roi: profit === null ? null : ratio(profit, cost),
  };
}
export const billedMinutes = (minutes: number, step: number) =>
  60 + Math.ceil(Math.max(0, minutes - 60) / step) * step;
export function bucket(date: string, group: "day" | "week" | "month") {
  if (group === "day") return date;
  if (group === "month") return date.slice(0, 7);
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function filterCases(
  data: ClinicalCase[],
  filters: Filters,
  all = false,
) {
  return data.filter(
    (x) =>
      x.flagDate <= reportDate &&
      matchDimensions(x, filters) &&
      (all ||
        (validRange(filters) &&
          x.date >= filters.from &&
          x.date <= filters.to)),
  );
}

/** Align equal-length periods by day offset before chart grouping. */
export function alignPreviousPeriod<T extends Dimensions>(
  data: T[],
  filters: Filters,
): T[] {
  const previous = previousPeriod(filters);
  const offset =
    Date.parse(filters.from + "T00:00:00Z") -
    Date.parse(previous.from + "T00:00:00Z");
  return data.map((x) => ({
    ...x,
    date: new Date(Date.parse(x.date + "T00:00:00Z") + offset)
      .toISOString()
      .slice(0, 10),
  }));
}

/** Continuous time axis; months/weeks without events remain visible as zero. */
export function timeBuckets(
  filters: Filters,
  group: "day" | "week" | "month",
): string[] {
  const end = filters.to < reportDate ? filters.to : reportDate;
  if (!validRange(filters) || filters.from > end) return [];
  const result: string[] = [];
  const current = new Date(
    bucket(filters.from, group) +
      (group === "month" ? "-01" : "") +
      "T00:00:00Z",
  );
  while (current.toISOString().slice(0, 10) <= end) {
    result.push(
      group === "month"
        ? current.toISOString().slice(0, 7)
        : current.toISOString().slice(0, 10),
    );
    if (group === "month") current.setUTCMonth(current.getUTCMonth() + 1);
    else current.setUTCDate(current.getUTCDate() + (group === "week" ? 7 : 1));
  }
  return result;
}

/** Direction totals at the overview level; concrete procedure types inside a direction. */
export function operationBreakdown(
  data: Service[],
  directionId: Filters["directionId"] = "",
  operationTypeId = "",
): [string, number][] {
  const operations = data.filter(
    (x) =>
      x.kind === "operation" &&
      (!directionId || x.directionId === directionId) &&
      (!operationTypeId || x.operationTypeId === operationTypeId),
  );
  const direction = surgicalDirections.find((d) => d.id === directionId);
  const rows: [string, number][] = direction?.operations.length
    ? direction.operations
        .filter((o) => !operationTypeId || o.id === operationTypeId)
        .map((o) => [
          o.name,
          operations.filter((x) => x.operationTypeId === o.id).length,
        ])
    : surgicalDirections
        .filter((d) => !directionId || d.id === directionId)
        .map((d) => [
          d.name,
          operations.filter((x) => x.directionId === d.id).length,
        ]);
  return rows.sort((a, b) => b[1] - a[1]);
}
