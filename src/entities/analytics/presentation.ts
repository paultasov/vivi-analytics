import { percent, ratio, previousPeriod } from "./calculations";
import type { Filters } from "./model";

export const dateLabel = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value.split("-").reverse().join(".")
    : value;
export const periodLabel = (filters: Pick<Filters, "from" | "to">) =>
  `${dateLabel(filters.from)}–${dateLabel(filters.to)}`;
export const comparisonLabel = (filters: Filters) =>
  periodLabel(previousPeriod(filters));
export const sourceDetailLabel = (value: string) =>
  ({
    Organic: "Без платной рекламы",
    Ads: "Платная реклама",
    Поиск: "Поиск в интернете",
  })[value] ?? value;
export function conversionHelp(
  numerator: number,
  denominator: number,
  description: string,
) {
  return `${description}\nФормула: ${numerator.toLocaleString("ru-RU")} ÷ ${denominator.toLocaleString("ru-RU")} × 100% = ${percent(ratio(numerator, denominator))}.${denominator ? "" : " Без исходных данных процент не рассчитывается."}`;
}
export const categoryHelp = [
  "Итоговая сумма аренды в валюте услуги. Это денежная сумма, а не количество часов. Для операции её можно пересчитать по длительности и сохранённому тарифу.",
  "Стоимость использованных имплантов в валюте услуги.",
  "Стоимость компрессионного белья в валюте услуги.",
  "Стоимость использованных расходных материалов в валюте услуги.",
  "Стоимость медикаментов в валюте услуги.",
  "Итоговая сумма оплаты команды в валюте услуги. Если оплата задана процентом от операции, здесь хранится уже рассчитанная сумма, а не процент.",
  "Расходы на продвижение, отнесённые к этой услуге, в её исходной валюте.",
  "Брендированная упаковка и папки для пациентов. Учитывается их стоимость в валюте услуги.",
  "Другие расходы по этой услуге в её исходной валюте.",
];

export function bucketPeriodLabel(
  key: string,
  group: "day" | "week" | "month",
  filters: Filters,
  comparison = false,
) {
  const start = key.length === 7 ? `${key}-01` : key;
  const end = new Date(`${start}T00:00:00Z`);
  if (group === "month") {
    end.setUTCMonth(end.getUTCMonth() + 1);
    end.setUTCDate(0);
  }
  if (group === "week") end.setUTCDate(end.getUTCDate() + 6);
  let from = start < filters.from ? filters.from : start;
  let to =
    end.toISOString().slice(0, 10) > filters.to
      ? filters.to
      : end.toISOString().slice(0, 10);
  if (comparison) {
    const offset =
      Date.parse(previousPeriod(filters).from) - Date.parse(filters.from);
    from = new Date(Date.parse(from) + offset).toISOString().slice(0, 10);
    to = new Date(Date.parse(to) + offset).toISOString().slice(0, 10);
  }
  return from === to ? dateLabel(from) : `${dateLabel(from)}–${dateLabel(to)}`;
}
