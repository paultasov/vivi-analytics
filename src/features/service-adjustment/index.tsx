import { useId, useState } from "react";
import { InfoTooltip } from "../../shared/ui";
import {
  billedMinutes,
  directionName,
  categories,
  categoryHelp,
  dateLabel,
  money,
  type Service,
  type Adjustment,
} from "../../entities/analytics";
export function ServiceAdjustment({
  service,
  onSave,
  history,
}: {
  service: Service;
  onSave: (s: Service, a: Adjustment) => void;
  history: Adjustment[];
}) {
  const formId = useId();
  const [revenue, setRevenue] = useState(
      service.revenue === null ? "" : String(service.revenue),
    ),
    [costs, setCosts] = useState(service.costs.map(String)),
    [reason, setReason] = useState(""),
    [message, setMessage] = useState("");
  const billed = billedMinutes(
    service.minutes ?? service.planned,
    service.step,
  );
  return (
    <>
      <p className="eyebrow">
        {dateLabel(service.date)} · {service.cur}
      </p>
      <h3>{service.patient}</h3>
      <p className="muted">
        {service.name} · {directionName(service.directionId)} · {service.clinic}
      </p>
      {service.kind === "operation" && (
        <div className="notice">
          {service.minutes === null ? "Плановая" : "Фактическая"} длительность:{" "}
          {service.minutes ?? service.planned} мин. Оплачиваемое время: {billed}{" "}
          мин. Первый час {money(service.first, service.cur)}, далее{" "}
          {money(service.next, service.cur)}/ч, шаг {service.step} мин.
        </div>
      )}
      {service.kind === "assist" && (
        <div className="notice">
          <p>Основной хирург: {service.surgeon}</p>
          <p>
            {service.scheme}
            {service.assistanceRate
              ? ` · стоимость операции ${money(service.operationValue ?? null, service.cur)}`
              : ""}
          </p>
        </div>
      )}

      <form
        className="adjustment"
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason.trim()) return;
          const values = costs.map(Number);
          if (values.some((n) => !Number.isFinite(n) || n < 0)) return;
          const next = {
            ...service,
            revenue: revenue.trim() === "" ? null : Number(revenue),
            costs: values,
          };
          if (
            next.revenue !== null &&
            (!Number.isFinite(next.revenue) || next.revenue < 0)
          )
            return;
          if (
            next.revenue === service.revenue &&
            values.every((v, i) => v === service.costs[i])
          ) {
            setMessage("Значения не изменились");
            return;
          }
          onSave(next, {
            serviceId: service.id,
            at: new Date().toISOString(),
            author: "Николай Григоряк",
            before: { revenue: service.revenue, costs: [...service.costs] },
            after: { revenue: next.revenue, costs: [...values] },
            reason: reason.trim(),
          });
          setReason("");
          setMessage("Корректировка сохранена");
        }}
      >
        <label>
          Выручка, {service.cur}
          <input
            type="number"
            min="0"
            step="any"
            value={revenue}
            placeholder="Не указана"
            onChange={(e) => setRevenue(e.target.value)}
          />
        </label>
        <p className="adjustment-hint">
          Все суммы ниже — в валюте услуги ({service.cur}). Укажите итоговые
          расходы, не часы и не проценты.
        </p>
        {categories.map((c, i) => (
          <div
            className="adjustment-field"
            data-comment-anchor={`expense:${i}`}
            data-comment-label={c}
            key={c}
          >
            <div className="field-label">
              <label htmlFor={`${formId}-cost-${i}`}>
                {c}, {service.cur}
              </label>
              <InfoTooltip label={c} text={categoryHelp[i]} />
            </div>
            <input
              id={`${formId}-cost-${i}`}
              type="number"
              min="0"
              step="any"
              required
              value={costs[i]}
              onChange={(e) =>
                setCosts(costs.map((v, j) => (i === j ? e.target.value : v)))
              }
            />
          </div>
        ))}
        {service.kind === "operation" && (
          <button
            type="button"
            onClick={() => {
              setCosts(
                costs.map((v, i) =>
                  i === 0
                    ? String(
                        service.first + ((billed - 60) / 60) * service.next,
                      )
                    : v,
                ),
              );
              setReason("Перерасчёт аренды по длительности");
            }}
          >
            Пересчитать аренду
          </button>
        )}

        <label
          className="required-field"
          data-comment-anchor="adjustment-reason"
          data-comment-label="Причина корректировки"
        >
          <span className="required-field-label">
            Причина корректировки{" "}
            <span className="required-star" aria-hidden="true">
              *
            </span>
            <span className="required-field-badge">Обязательно</span>
          </span>
          <textarea
            aria-label="Причина корректировки — обязательно"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Объясните, почему меняете суммы"
            aria-describedby="adjustment-reason-help"
          />
        </label>
        <p id="adjustment-reason-help" className="muted small">
          Без причины корректировку сохранить нельзя.
        </p>
        <button className="primary" disabled={!reason.trim()}>
          Сохранить корректировку
        </button>
        <p role="status">{message}</p>
      </form>
      <div className="heading-with-info">
        <h3>История изменений</h3>
        <InfoTooltip
          label="История изменений"
          text="Здесь видно, кто изменил суммы, когда и по какой причине, а также значения до и после изменения. Пока история хранится только до обновления страницы."
        />
      </div>
      {!history.some((a) => a.serviceId === service.id) && (
        <p className="muted small">Изменений пока нет</p>
      )}
      {history
        .filter((a) => a.serviceId === service.id)
        .map((a) => (
          <div className="history" key={a.at}>
            <b>{a.author}</b>
            <p>
              {new Date(a.at).toLocaleString("ru-RU", {
                timeZone: "Europe/Moscow",
              })}
            </p>
            <p>{a.reason}</p>
            <p>
              Доход: {money(a.before.revenue, service.cur)} →{" "}
              {money(a.after.revenue, service.cur)}
            </p>
            {categories.map(
              (c, i) =>
                a.before.costs[i] !== a.after.costs[i] && (
                  <p key={c}>
                    {c}: {money(a.before.costs[i], service.cur)} →{" "}
                    {money(a.after.costs[i], service.cur)}
                  </p>
                ),
            )}
          </div>
        ))}
    </>
  );
}
