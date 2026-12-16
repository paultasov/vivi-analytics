import {
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  ChartColumn,
  ChartNoAxesCombined,
  ChartPie,
  ChartBar,
} from "lucide-react";
import { InfoTooltip } from "./info-tooltip";
import "./charts.css";
import { SurfaceScope, useViewState } from "../lib/view-state";

const color = (index: number) => `var(--chart-${(index % 10) + 1})`;
const number = (value: number) => value.toLocaleString("ru-RU");
function ViewSwitch({
  value,
  onChange,
  distribution = false,
}: {
  value: string;
  onChange: (value: string) => void;
  distribution?: boolean;
}) {
  const views = distribution
    ? [
        { id: "bars", label: "Полосы", Icon: ChartBar },
        { id: "pie", label: "Круговая", Icon: ChartPie },
      ]
    : [
        { id: "line", label: "Линии", Icon: ChartNoAxesCombined },
        { id: "columns", label: "Столбцы", Icon: ChartColumn },
      ];
  return (
    <div className="chart-view-toolbar">
      <div className="chart-view-switch" role="group" aria-label="Вид графика">
        {views.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      {distribution && (
        <InfoTooltip
          label="Доли на диаграмме"
          text="Для круговой диаграммы делим значение каждой категории на сумму всех категорий и умножаем на 100%. Например, 25 из 100 — это 25%. Полосы сравнивают значения между собой: самая большая занимает всю ширину. При смене фильтров значения обновляются."
        />
      )}
    </div>
  );
}

export function Bars({
  items,
  unit = "",
  itemHelp = {},
}: {
  items: [string, number][];
  unit?: string;
  itemHelp?: Record<string, string>;
}) {
  const [view, setView] = useState("bars");
  const scope = useContext(SurfaceScope);
  useViewState(`${scope}:distribution`, { view }, (state) =>
    setView(state.view === "pie" ? "pie" : "bars"),
  );
  const total = items.reduce((sum, [, value]) => sum + value, 0);
  const max = Math.max(1, ...items.map(([, value]) => value));
  let offset = 0;
  return (
    <div className="distribution-chart">
      <ViewSwitch value={view} onChange={setView} distribution />
      {view === "bars" ? (
        <div className="bars">
          {items.map(([name, value], i) => (
            <div
              className="bar-row"
              key={name}
              data-comment-anchor={`bar:${name}`}
              data-comment-label={name}
            >
              <span>
                {name}
                {itemHelp[name] && (
                  <InfoTooltip label={name} text={itemHelp[name]} />
                )}
              </span>
              <div className="bar-track">
                <i
                  style={{
                    width: `${(value / max) * 100}%`,
                    background: color(i),
                  }}
                />
              </div>
              <b>{unit ? `${number(value)} ${unit}` : value}</b>
            </div>
          ))}
        </div>
      ) : total > 0 ? (
        <div className="pie-layout">
          <svg
            className="pie-chart"
            viewBox="0 0 240 240"
            role="img"
            aria-label="Круговая диаграмма распределения"
          >
            {items.map(([name, value], i) => {
              const share = value / total;
              const start = offset;
              offset += share;
              if (value <= 0) return null;
              const point = (fraction: number) => [
                120 + 100 * Math.cos(fraction * 2 * Math.PI - Math.PI / 2),
                120 + 100 * Math.sin(fraction * 2 * Math.PI - Math.PI / 2),
              ];
              const [sx, sy] = point(start),
                [ex, ey] = point(offset);
              const title = `${name}: ${number(value)} · ${(share * 100).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}%`;
              return share === 1 ? (
                <circle key={name} cx="120" cy="120" r="100" fill={color(i)}>
                  <title>{title}</title>
                </circle>
              ) : (
                <path
                  key={name}
                  d={`M120 120 L${sx} ${sy} A100 100 0 ${share > 0.5 ? 1 : 0} 1 ${ex} ${ey} Z`}
                  fill={color(i)}
                  stroke="var(--card)"
                  strokeWidth="2"
                >
                  <title>{title}</title>
                </path>
              );
            })}
          </svg>
          <ul className="pie-legend" aria-label="Значения и доли">
            {items.map(([name, value], i) => (
              <li key={name}>
                <i style={{ background: color(i) }} aria-hidden="true" />
                <span>{name}</span>
                <b>
                  {number(value)}
                  {unit ? ` ${unit}` : ""}
                </b>
                <span className="muted">
                  {((value / total) * 100).toLocaleString("ru-RU", {
                    maximumFractionDigits: 1,
                  })}
                  %
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="empty">Нет данных для диаграммы</p>
      )}
    </div>
  );
}

export interface ChartSeries {
  label: string;
  color: string;
  values: number[];
  dashed?: boolean;
}
export function Chart({
  labels,
  series,
  pointLabels,
  comparisonDates,
  unit = "",
}: {
  labels: string[];
  series: ChartSeries[];
  pointLabels?: string[];
  comparisonDates?: string[];
  unit?: string;
}) {
  const [view, setView] = useState("line");
  const key = `${labels[0]}/${labels.at(-1)}/${labels.length}`;
  const [windowState, setWindow] = useState<{
    key: string;
    start: number;
    end: number;
  } | null>(null);
  const defaultStart = labels.length > 60 ? Math.max(0, labels.length - 30) : 0;
  const start = windowState?.key === key ? windowState.start : defaultStart;
  const end = windowState?.key === key ? windowState.end : labels.length - 1;
  const setRange = (from: number, to: number) => {
    setWindow({ key, start: from, end: to });
    setActive(null);
  };
  const scope = useContext(SurfaceScope);
  useViewState(
    `${scope}:chart`,
    { view, start: String(start), end: String(end), key },
    (state) => {
      setView(state.view === "columns" ? "columns" : "line");
      if (state.key === key) {
        const savedStart = Math.max(
          0,
          Math.min(labels.length - 1, Number.parseInt(state.start, 10) || 0),
        );
        const savedEnd = Math.max(
          savedStart,
          Math.min(labels.length - 1, Number.parseInt(state.end, 10) || 0),
        );
        setRange(savedStart, savedEnd);
      }
    },
  );
  const visible = labels.slice(start, end + 1);
  const count = visible.length;
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<{
    index: number;
    x: number;
    y: number;
    fromKeyboard: boolean;
  } | null>(null);
  const tooltipId = useId();
  useEffect(() => setActive(null), [key, view]);
  useEffect(() => {
    const clear = () => {
      setActive((current) => current?.fromKeyboard ? current : null);
    };
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setActive(null);
    };
    window.addEventListener("scroll", clear, true);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("scroll", clear, true);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const update = () =>
      setWidth(Math.max(200, element.getBoundingClientRect().width));
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    return () => observer.disconnect();
  }, []);
  const left = 48,
    right = width - 12,
    plotWidth = right - left;
  const values = series.flatMap((s) => s.values.slice(start, end + 1));
  const rawMax = Math.max(1, ...values),
    rawMin = Math.min(0, ...values);
  const rawStep = (rawMax - rawMin) / 3;
  const power = 10 ** Math.floor(Math.log10(rawStep));
  const step = Math.max(
    1,
    ([1, 2, 5, 10].find((factor) => factor * power >= rawStep) ?? 10) * power,
  );
  const maximum = Math.ceil(rawMax / step) * step,
    minimum = Math.floor(rawMin / step) * step;
  const ticks = Array.from(
    { length: Math.round((maximum - minimum) / step) + 1 },
    (_, i) => minimum + i * step,
  );
  const span = maximum - minimum;
  const y = (value: number) => 195 - ((value - minimum) / span) * 165;
  const slot = plotWidth / Math.max(1, count);
  const barWidth = Math.min(24, (slot * 0.82) / Math.max(1, series.length));
  const x = (index: number) =>
    view === "line"
      ? left + (index * plotWidth) / Math.max(1, count - 1)
      : left + (index + 0.5) * slot;
  const show = (index: number, clientX?: number, clientY?: number) => {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect) return;
    setActive({
      index: Math.max(start, Math.min(end, index)),
      x: clientX ?? rect.left + x(index - start),
      y: clientY ?? rect.top + 45,
      fromKeyboard: clientX === undefined,
    });
  };
  const handlePointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - rect.left - left) / plotWidth;
    const index =
      view === "line"
        ? Math.round(position * Math.max(1, count - 1))
        : Math.floor(position * count);
    show(
      start + Math.max(0, Math.min(count - 1, index)),
      event.clientX,
      event.clientY,
    );
  };
  const compact = (value: number) =>
    Math.abs(value) >= 1000000
      ? `${number(Math.round(value / 100000) / 10)}м`
      : Math.abs(value) >= 1000
        ? `${number(Math.round(value / 100) / 10)}к`
        : number(Math.round(value * 10) / 10);
  const date = (label: string) =>
    label.length === 7
      ? `${label.slice(5)}.${label.slice(0, 4)}`
      : label.split("-").reverse().join(".");
  const miniValues = labels.map((_, i) =>
    series
      .filter((s) => !s.dashed)
      .reduce((sum, s) => sum + Math.abs(s.values[i] ?? 0), 0),
  );
  const miniMax = Math.max(1, ...miniValues);
  const shift = (direction: number) => {
    const size = end - start + 1;
    const next = Math.max(
      0,
      Math.min(labels.length - size, start + size * direction),
    );
    setRange(next, next + size - 1);
  };
  return (
    <div className="time-chart" ref={root}>
      <ViewSwitch value={view} onChange={setView} />
      {labels.length ? (
        <>
          <div className="chart-window-caption">
            <span>
              {start || end < labels.length - 1
                ? "Видимый отрезок"
                : "Весь выбранный период"}
              :{" "}
              <b>
                {date(visible[0])}–{date(visible.at(-1)!)}
              </b>
            </span>
            {unit && <span>{unit}</span>}
          </div>
          <svg
            ref={svg}
            className="chart"
            data-comment-anchor="chart"
            data-comment-label="График"
            viewBox={`0 0 ${width} 245`}
            role="img"
            tabIndex={0}
            aria-label={`${view === "line" ? "Линейный график" : "Столбчатый график"}: ${series.map((s) => s.label).join(", ")}. Стрелки влево и вправо показывают значения.`}
            aria-describedby={active ? tooltipId : undefined}
            onPointerMove={handlePointer}
            onPointerDown={handlePointer}
            onPointerLeave={(event) => {
              if (event.pointerType !== "touch") {
                setActive((current) => current?.fromKeyboard ? current : null);
              }
            }}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) show(start);
            }}
            onBlur={() => setActive(null)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setActive(null);
                return;
              }
              if (
                !["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              show(
                event.key === "Home"
                  ? start
                  : event.key === "End"
                    ? end
                    : Math.max(
                        start,
                        Math.min(
                          end,
                          (active?.index ?? start) +
                            (event.key === "ArrowRight" ? 1 : -1),
                        ),
                      ),
              );
            }}
          >
            {ticks.map((value, i) => {
              return (
                <g className="chart-grid" key={i}>
                  <line
                    x1={left}
                    x2={right}
                    y1={y(value)}
                    y2={y(value)}
                    stroke="var(--line-soft)"
                  />
                  <text
                    x={left - 8}
                    y={y(value) + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="var(--muted)"
                  >
                    {compact(value)}
                  </text>
                </g>
              );
            })}
            {minimum < 0 && (
              <line
                x1={left}
                x2={right}
                y1={y(0)}
                y2={y(0)}
                stroke="var(--muted)"
                strokeDasharray="3 3"
              />
            )}
            {series.map((s, seriesIndex) => (
              <g className="chart-series" key={s.label}>
                {view === "line" && (
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.5"
                    strokeDasharray={s.dashed ? "6 4" : undefined}
                    points={s.values
                      .slice(start, end + 1)
                      .map((n, i) => `${x(i)},${y(n)}`)
                      .join(" ")}
                  />
                )}
                {s.values
                  .slice(start, end + 1)
                  .map((n, i) =>
                    view === "line" ? (
                      <circle
                        key={i}
                        cx={x(i)}
                        cy={y(n)}
                        r={count > 60 ? 2 : 3.5}
                        fill={s.color}
                      />
                    ) : (
                      <rect
                        key={i}
                        x={x(i) + (seriesIndex - series.length / 2) * barWidth}
                        y={Math.min(y(n), y(0))}
                        width={barWidth * 0.85}
                        height={Math.abs(y(n) - y(0))}
                        rx="1"
                        fill={s.color}
                        fillOpacity={s.dashed ? 0.4 : 1}
                        stroke={s.dashed ? s.color : "none"}
                        strokeDasharray={s.dashed ? "3 2" : undefined}
                      />
                    ),
                  )}
              </g>
            ))}
            {visible.map(
              (label, i) =>
                i %
                  Math.max(
                    1,
                    Math.ceil(count / Math.max(2, Math.floor(plotWidth / 105))),
                  ) ===
                  0 && (
                  <text
                    key={label}
                    x={x(i)}
                    y="225"
                    textAnchor={
                      i === 0 ? "start" : x(i) > right - 45 ? "end" : "middle"
                    }
                    fill="var(--muted)"
                    fontSize="10"
                  >
                    {date(label)}
                  </text>
                ),
            )}
            {active && (
              <g className="chart-cursor">
                <line
                  x1={x(active.index - start)}
                  x2={x(active.index - start)}
                  y1="24"
                  y2="195"
                  stroke="var(--muted)"
                  strokeDasharray="3 4"
                />
                {series.map((s) => (
                  <circle
                    key={s.label}
                    cx={x(active.index - start)}
                    cy={y(s.values[active.index] ?? 0)}
                    r="5"
                    fill={s.color}
                    stroke="var(--card)"
                    strokeWidth="2"
                  />
                ))}
              </g>
            )}
          </svg>
          <div className="legend">
            {series.map((s) => (
              <span key={s.label}>
                <i
                  className={s.dashed ? "legend-comparison" : ""}
                  style={{ background: s.color }}
                />
                {s.label}
              </span>
            ))}
          </div>
          {labels.length > 2 && (
            <div className="chart-navigator">
              <div className="navigator-heading">
                <span>Масштаб и даты</span>
                <div>
                  {[14, 30, 90]
                    .filter((size) => size < labels.length)
                    .map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          const last = Math.max(end, size - 1);
                          setRange(last - size + 1, last);
                        }}
                      >
                        {size}{" "}
                        {labels[0].length === 7
                          ? "мес."
                          : labels.length > 1 &&
                              Date.parse(labels[1]) - Date.parse(labels[0]) ===
                                604800000
                            ? "нед."
                            : "дней"}
                      </button>
                    ))}
                  <button
                    type="button"
                    disabled={start === 0 && end === labels.length - 1}
                    onClick={() => setRange(0, labels.length - 1)}
                  >
                    Весь период
                  </button>
                </div>
              </div>
              <div className="chart-overview" aria-hidden="true">
                <svg viewBox="0 0 600 36" preserveAspectRatio="none">
                  <polyline
                    points={miniValues
                      .map(
                        (value, i) =>
                          `${(i * 600) / Math.max(1, labels.length - 1)},${32 - (value / miniMax) * 27}`,
                      )
                      .join(" ")}
                    fill="none"
                    stroke="var(--chart-primary)"
                    strokeWidth="1.5"
                  />
                </svg>
                <span
                  style={{
                    left: `${(start / (labels.length - 1)) * 100}%`,
                    width: `${((end - start) / (labels.length - 1)) * 100}%`,
                  }}
                />
              </div>
              <div className="chart-range-dates">
                <span>С {date(labels[start])}</span>
                <span>По {date(labels[end])}</span>
              </div>
              <div className="chart-range-fields">
                <div className="chart-range-track" aria-hidden="true">
                  <span style={{
                    left: `${(start / (labels.length - 1)) * 100}%`,
                    right: `${(1 - end / (labels.length - 1)) * 100}%`,
                  }} />
                </div>
                <input
                  type="range"
                  aria-label="Начало видимого интервала"
                  aria-valuetext={date(labels[start])}
                  min={0}
                  max={labels.length - 1}
                  value={start}
                  onChange={(event) =>
                    setRange(Math.min(Number(event.target.value), end - 1), end)
                  }
                />
                <input
                  type="range"
                  aria-label="Конец видимого интервала"
                  aria-valuetext={date(labels[end])}
                  min={0}
                  max={labels.length - 1}
                  value={end}
                  onChange={(event) =>
                    setRange(start, Math.max(Number(event.target.value), start + 1))
                  }
                />
              </div>
              <div className="navigator-pan">
                <button
                  type="button"
                  disabled={start === 0}
                  onClick={() => shift(-1)}
                >
                  ← Раньше
                </button>
                <span>
                  {count} из {labels.length}{" "}
                  {labels[0].length === 7
                    ? "месяцев"
                    : labels.length > 1 &&
                        Date.parse(labels[1]) - Date.parse(labels[0]) ===
                          604800000
                      ? "недель"
                      : "дней"}
                </span>
                <button
                  type="button"
                  disabled={end === labels.length - 1}
                  onClick={() => shift(1)}
                >
                  Позже →
                </button>
              </div>
            </div>
          )}
          {active &&
            createPortal(
              <div
                id={tooltipId}
                role="tooltip"
                className="chart-tooltip"
                style={{
                  left: Math.max(
                    12,
                    Math.min(
                      active.x + 14,
                      window.innerWidth -
                        Math.min(320, window.innerWidth - 24) -
                        12,
                    ),
                  ),
                  top: Math.max(
                    12,
                    Math.min(
                      active.y + 16,
                      window.innerHeight -
                        Math.min(400, 64 + series.length * 38) -
                        12,
                    ),
                  ),
                }}
              >
                <b>
                  {pointLabels?.[active.index] ?? date(labels[active.index])}
                </b>
                {comparisonDates && (
                  <p className="chart-tooltip-comparison">
                    Сравнение: {comparisonDates[active.index]}
                  </p>
                )}
                {series.map((s) => (
                  <div className="chart-tooltip-row" key={s.label}>
                    <i
                      className={s.dashed ? "legend-comparison" : ""}
                      style={{ background: s.color }}
                    />
                    <span>{s.label}</span>
                    <strong>
                      {number(
                        Math.round((s.values[active.index] ?? 0) * 100) / 100,
                      )}
                      {unit ? ` ${unit}` : ""}
                    </strong>
                  </div>
                ))}
              </div>,
              document.body,
            )}
        </>
      ) : (
        <p className="empty">Нет данных для графика</p>
      )}
    </div>
  );
}
