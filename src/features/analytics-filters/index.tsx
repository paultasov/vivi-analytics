import { useState } from "react";
import { DateInput, Select } from "../../shared/ui";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  surgicalDirections,
  initialFilters,
  historyStart,
  dateLabel,
  reportDate,
  type Filters,
} from "../../entities/analytics";
export function AnalyticsFilters({
  value,
  onChange,
}: {
  value: Filters;
  onChange: (f: Filters) => void;
}) {
  const [custom, setCustom] = useState(false);
  const set = (key: keyof Filters, v: string) => {
    if (key === "from" || key === "to") setCustom(true);
    onChange({ ...value, [key]: v });
  };
  const recent = (days: number) =>
    new Date(Date.parse(reportDate + "T00:00:00Z") - (days - 1) * 86400000)
      .toISOString()
      .slice(0, 10);
  const monthEnd = new Date(
    Date.UTC(
      Number(reportDate.slice(0, 4)),
      Number(reportDate.slice(5, 7)) - 1,
      0,
    ),
  )
    .toISOString()
    .slice(0, 10);
  const presets = [
    {
      value: "last12",
      label: "12 полных месяцев",
      from: initialFilters.from,
      to: initialFilters.to,
    },
    {
      value: "30",
      label: "Последние 30 дней",
      from: recent(30),
      to: reportDate,
    },
    {
      value: "90",
      label: "Последние 90 дней",
      from: recent(90),
      to: reportDate,
    },
    {
      value: "month",
      label: "Прошлый месяц",
      from: monthEnd.slice(0, 7) + "-01",
      to: monthEnd,
    },
    { value: "all", label: "За всё время", from: historyStart, to: reportDate },
  ];
  const preset = (selected: string) => {
    setCustom(selected === "custom");
    const period = presets.find((p) => p.value === selected);
    if (period) onChange({ ...value, from: period.from, to: period.to });
  };
  return (
    <section
      data-comment-anchor="analytics-filters"
      className="filters"
      aria-label="Фильтры аналитики"
    >
      <div className="filter-heading">
        <SlidersHorizontal size={15} />
        <span>Параметры отчёта</span>
        <button
          className="text-button"
          onClick={() => {
            setCustom(false);
            onChange({ ...initialFilters });
          }}
        >
          <RotateCcw size={13} /> Сбросить
        </button>
      </div>
      <div className="filter-grid">
        <label data-comment-anchor="filter:period">
          Период
          <Select
            label="Период"
            value={
              custom
                ? "custom"
                : (presets.find(
                    (p) => p.from === value.from && p.to === value.to,
                  )?.value ?? "custom")
            }
            onValueChange={preset}
            options={[
              ...presets.map((p) => ({ value: p.value, label: p.label })),
              { value: "custom", label: "Произвольный" },
            ]}
          />
        </label>
        <label data-comment-anchor="filter:from">
          С даты
          <DateInput
            label="С даты"
            value={value.from}
            onChange={(next) => set("from", next)}
          />
        </label>
        <label data-comment-anchor="filter:to">
          По дату
          <DateInput
            label="По дату"
            value={value.to}
            onChange={(next) => set("to", next)}
          />
        </label>
        {(
          [
            ["clinic", "Клиника", ["Olympus Clinic", "SOHO Clinic"]],
            ["city", "Город", ["Москва", "Дубай"]],
            ["manager", "Менеджер", ["Мария", "Анна"]],
          ] as [keyof Filters, string, string[]][]
        ).map(([key, title, options]) => (
          <label key={key} data-comment-anchor={`filter:${key}`}>
            {title}
            <Select
              label={title}
              value={value[key]}
              onValueChange={(next) => set(key, next)}
              options={[
                { value: "", label: "Все" },
                ...options.map((option) => ({ value: option, label: option })),
              ]}
            />
          </label>
        ))}
        <label data-comment-anchor="filter:direction">
          Направление
          <Select
            label="Направление"
            value={value.directionId}
            onValueChange={(next) =>
              onChange({
                ...value,
                directionId:
                  surgicalDirections.find((d) => d.id === next)?.id ?? "",
                operationTypeId: "",
              })
            }
            options={[
              { value: "", label: "Все направления" },
              ...surgicalDirections.map((d) => ({
                value: d.id,
                label: d.name,
              })),
            ]}
          />
        </label>
        <label data-comment-anchor="filter:operation-type">
          Тип операции
          <Select
            label="Тип операции"
            value={value.operationTypeId}
            onValueChange={(next) =>
              onChange({ ...value, operationTypeId: next })
            }
            options={[
              { value: "", label: "Все типы" },
              ...surgicalDirections
                .filter((d) => !value.directionId || d.id === value.directionId)
                .flatMap((d) =>
                  d.operations.map((operation) => ({
                    value: operation.id,
                    label: operation.name,
                    group: d.name,
                  })),
                ),
            ]}
          />
        </label>
      </div>
      <div className="quick">
        <span>По умолчанию: 12 полных месяцев, все клиники и направления</span>
        <span className="report-date">Данные на {dateLabel(reportDate)}</span>
      </div>
    </section>
  );
}
