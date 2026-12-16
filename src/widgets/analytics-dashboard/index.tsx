import { useState } from "react";
import { useViewState } from "../../shared/lib/view-state";
import { ArrowUpRight } from "lucide-react";
import {
  Bars,
  ReportProvider,
  ReportCaption,
  useReportScope,
  Select,
  InfoTooltip,
  Card,
  Chart,
  Metric,
  Table,
  type ChartSeries,
} from "../../shared/ui";
import {
  bucket,
  validRange,
  categoryHelp,
  conversionHelp,
  dateLabel,
  periodLabel,
  comparisonLabel,
  bucketPeriodLabel,
  operationTypeName,
  categories,
  analyticsHelp,
  alignPreviousPeriod,
  cases,
  channels,
  convert,
  directionName,
  operationBreakdown,
  filterCases,
  reportDate,
  timeBuckets,
  filterData,
  financeTotals,
  funnelCounts,
  leads,
  money,
  percent,
  previousPeriod,
  ratio,
  sum,
  type ClinicalCase,
  type Currency,
  type Filters,
  type Lead,
  type Service,
  type Tab,
} from "../../entities/analytics";
export type Detail =
  | { kind: "leads"; title: string; rows: Lead[] }
  | { kind: "cases"; title: string; rows: ClinicalCase[]; scope?: string }
  | { kind: "case"; row: ClinicalCase }
  | { kind: "service"; id: number };
interface Props {
  tab: Tab;
  filters: Filters;
  services: Service[];
  currency: Currency;
  setCurrency: (c: Currency) => void;
  unlocked: boolean;
  isSurgeon: boolean;
  onDetail: (d: Detail) => void;
  onFinanceAccess: () => void;
}
type Group = "day" | "week" | "month";
const colors = [
  "var(--chart-primary)",
  "var(--chart-secondary)",
  "var(--chart-tertiary)",
];
const stages = [
  "Новые лиды за период",
  "Записи на консультацию",
  "Проведённые консультации",
  "Выполненные операции",
];
function Groups({
  value,
  onChange,
}: {
  value: Group;
  onChange: (g: Group) => void;
}) {
  return (
    <div className="segmented">
      {(["day", "week", "month"] as const).map((g, i) => (
        <button
          key={g}
          className={value === g ? "active" : ""}
          onClick={() => onChange(g)}
        >
          {["Дни", "Недели", "Месяцы"][i]}
        </button>
      ))}
    </div>
  );
}
function change(current: number, previous: number) {
  return previous
    ? `${current >= previous ? "+" : ""}${percent(((current - previous) / Math.abs(previous)) * 100)} к предыдущему периоду`
    : "Нет базы для сравнения";
}
function LeadChart({
  data,
  group,
  filters,
}: {
  data: Lead[];
  group: Group;
  filters: Filters;
}) {
  const keys = data.length ? timeBuckets(filters, group) : [];
  return (
    <Chart
      labels={keys}
      pointLabels={keys.map((key) => bucketPeriodLabel(key, group, filters))}
      series={["Лиды", "Консультации", "Операции"].map((label, i) => ({
        label,
        color: colors[i],
        values: keys.map(
          (k) =>
            data.filter(
              (x) =>
                bucket(x.date, group) === k &&
                (i === 0 || (i === 1 ? x.consult : x.oper)),
            ).length,
        ),
      }))}
    />
  );
}
export function AnalyticsDashboard(p: Props) {
  const rangeKey = `${p.filters.from}/${p.filters.to}`;
  const [selection, setSelection] = useState<{
    key: string;
    group: Group;
  } | null>(null);
  const days =
    (Date.parse(p.filters.to) - Date.parse(p.filters.from)) / 86400000;
  const group: Group =
    selection?.key === rangeKey
      ? selection.group
      : days > 120
        ? "month"
        : days > 21
          ? "week"
          : "day";
  const setGroup = (next: Group) =>
    setSelection({ key: rangeKey, group: next });
  useViewState("dashboard:group", { group, rangeKey }, (state) => {
    if (
      state.rangeKey === rangeKey &&
      ["day", "week", "month"].includes(state.group)
    )
      setGroup(state.group as Group);
  });
  if (!validRange(p.filters)) return null;
  const scope = [
    p.filters.clinic,
    p.filters.city,
    p.filters.manager,
    directionName(p.filters.directionId),
    operationTypeName(p.filters.operationTypeId),
  ]
    .filter(Boolean)
    .join(" · ");
  const content =
    p.tab === "operational" ? (
      <Operational {...p} group={group} setGroup={setGroup} />
    ) : p.tab === "finance" ? (
      <Finance {...p} group={group} setGroup={setGroup} />
    ) : p.tab === "marketing" ? (
      <Marketing {...p} group={group} setGroup={setGroup} />
    ) : (
      <Team {...p} />
    );
  return (
    <ReportProvider
      value={{
        period: periodLabel(p.filters),
        scope,
        comparison: comparisonLabel(p.filters),
      }}
    >
      {content}
    </ReportProvider>
  );
}
interface GroupProps {
  group: Group;
  setGroup: (g: Group) => void;
}
function Operational(p: Props & GroupProps) {
  const d = filterData(leads, p.filters),
    prev = filterData(leads, previousPeriod(p.filters)),
    n = funnelCounts(d),
    old = funnelCounts(prev),
    ops = filterData(p.services, p.filters).filter(
      (x) => x.kind === "operation",
    );
  const open = (i: number) =>
    p.onDetail({
      kind: "leads",
      title: stages[i],
      rows: d.filter(
        (x) => i === 0 || (i === 1 ? x.book : i === 2 ? x.consult : x.oper),
      ),
    });
  return (
    <>
      <div className="content-intro">
        <div>
          <h2>Обзор</h2>
          <ReportCaption>Новые лиды: {periodLabel(p.filters)}</ReportCaption>
        </div>
        <span className="small muted">
          Сравнение с {comparisonLabel(p.filters)}{" "}
          <InfoTooltip
            label="Сравнение периодов"
            text={`${analyticsHelp.comparison}\nВыбрано: ${periodLabel(p.filters)}. Для сравнения: ${comparisonLabel(p.filters)}.`}
          />
        </span>
      </div>
      <div className="metrics">
        {n.map((v, i) => (
          <Metric
            key={stages[i]}
            label={stages[i]}
            value={v}
            help={analyticsHelp.cohort}
            detail={change(v, old[i])}
            tone={v >= old[i] ? "positive" : "muted"}
            onClick={() => open(i)}
          />
        ))}
      </div>
      <Card
        title="Воронка пациентов"
        help={`${analyticsHelp.cohort}\n${conversionHelp(n[1], n[0], "Записи на консультацию / новые лиды.")}\n${conversionHelp(n[2], n[1], "Состоявшиеся консультации / записи.")}\n${conversionHelp(n[3], n[2], "Пациенты с выполненной операцией / состоявшиеся консультации.")}\nПервый этап — 100%, если лиды есть. Длина каждой полосы показывает долю от всех новых лидов, а процент справа — переход с предыдущего этапа.`}
        id="operational-funnel"
      >
        <div className="funnel">
          {n.map((v, i) => (
            <button
              className="funnel-row"
              key={stages[i]}
              onClick={() => open(i)}
            >
              <span>
                <i>{String(i + 1).padStart(2, "0")}</i>
                {stages[i]}
              </span>
              <div className="funnel-track">
                <div
                  style={{
                    width: `${n[0] ? (v / n[0]) * 100 : 0}%`,
                    background: `var(--funnel-${i + 1})`,
                  }}
                />
              </div>
              <b>{v}</b>
              <span className="muted">
                {i ? percent(ratio(v, n[i - 1])) : n[0] ? "100%" : "—"}
              </span>
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
        <div className="conversion">
          <span>
            Общая конверсия <span className="muted">· лид → операция</span>{" "}
            <InfoTooltip
              label="Общая конверсия"
              text={`${analyticsHelp.conversion}\n${conversionHelp(n[3], n[0], "Пациенты с выполненной операцией / новые лиды.")}`}
            />
            <small className="conversion-basis">
              {n[0]
                ? `${n[3].toLocaleString("ru-RU")} из ${n[0].toLocaleString("ru-RU")} лидов дошли до операции`
                : "За выбранный период лидов нет"}
            </small>
          </span>
          <strong>{percent(ratio(n[3], n[0]))}</strong>
        </div>
      </Card>
      <div className="two-columns">
        <Card
          title="Динамика воронки"
          help={analyticsHelp.cohort}
          id="operational-trend"
          action={<Groups value={p.group} onChange={p.setGroup} />}
        >
          <LeadChart data={d} group={p.group} filters={p.filters} />
        </Card>
        <Card
          title="Частые операции"
          note={`${ops.length} операций за период`}
          help={
            analyticsHelp.events +
            " Обзор — по направлениям. При выборе направления показываются его типы операций."
          }
          id="popular-operations"
        >
          <Bars
            items={operationBreakdown(
              ops,
              p.filters.directionId,
              p.filters.operationTypeId,
            )}
          />
        </Card>
      </div>
      {p.isSurgeon && <Quality {...p} />}
      <Card title="Воронка по менеджерам" id="manager-funnel">
        <Table
          headers={[
            "Менеджер",
            "Лиды",
            "Записи на консультацию",
            "Консультации",
            "Операции",
            "Консультация → операция",
          ]}
          headerHelp={{
            "Консультация → операция":
              "Пациенты менеджера, дошедшие до операции / пациенты менеджера с состоявшейся консультацией × 100%. Берём новых лидов выбранного периода; операции учитываем до 15.12.2026.",
            Лиды: analyticsHelp.cohort,
          }}
          rows={["Мария", "Анна"].map((m) => {
            const a = d.filter((x) => x.manager === m),
              c = funnelCounts(a);
            return [
              <span className="person">
                <span className="avatar tiny">{m[0]}</span>
                {m}
              </span>,
              ...c,
              <span className="value-with-info">
                {percent(ratio(c[3], c[2]))}
                <InfoTooltip
                  label={`Конверсия ${m}`}
                  text={conversionHelp(
                    c[3],
                    c[2],
                    "Пациенты с операцией / пациенты с состоявшейся консультацией.",
                  )}
                />
              </span>,
            ];
          })}
        />
      </Card>
    </>
  );
}
function Quality(p: Props & GroupProps) {
  const [mode, setMode] = useState<"period" | "all">("period");
  const report = useReportScope()!;
  useViewState("quality:mode", { mode }, (state) =>
    setMode(state.mode === "all" ? "all" : "period"),
  );
  const data = filterCases(cases, p.filters, mode === "all");
  const lists = [
    data.filter((x) => x.dissatisfied && !x.dissatisfactionResolved),
    data.filter((x) => x.complication && !x.complicationResolved),
    data.filter((x) => x.revision && !x.revisionResolved),
    data.filter((x) => x.dissatisfied && x.dissatisfactionResolved),
  ];
  const names = [
    "Недовольны результатом",
    "Осложнение или подозрение на него",
    "Нужно исправить результат операции",
    "Решённые случаи недовольства",
  ];
  const history = filterData(
    cases
      .filter((x) => x.dissatisfactionDate !== null)
      .map((x) => ({ ...x, date: x.dissatisfactionDate! })),
    p.filters,
  );
  const keys = history.length ? timeBuckets(p.filters, p.group) : [];
  return (
    <ReportProvider
      value={{
        ...report,
        period: mode === "all" ? "Вся история по 15.12.2026" : report.period,
      }}
    >
      <Card
        title="Результаты и обратная связь"
        help={analyticsHelp.quality + " " + analyticsHelp.qualityPeriod}
        id="clinical-quality"
        action={
          <div className="segmented">
            <button
              className={mode === "period" ? "active" : ""}
              onClick={() => setMode("period")}
            >
              Операции за период
            </button>
            <button
              className={mode === "all" ? "active" : ""}
              onClick={() => setMode("all")}
            >
              За всю историю
            </button>
          </div>
        }
      >
        <p className="small muted">
          {mode === "period"
            ? `Операции с ${dateLabel(p.filters.from)} по ${dateLabel(p.filters.to)}. Состояние случаев на 15.12.2026.`
            : "Все наблюдаемые случаи до 15.12.2026, включая решённые. Фильтры клиники, города, менеджера и операции сохраняются."}
        </p>
        <div className="metrics quality-metrics">
          {names.map((name, i) => (
            <Metric
              key={name}
              label={name}
              value={lists[i].length}
              help={analyticsHelp.qualityTriggers[i]}
              detail="Посмотреть случаи"
              onClick={() =>
                p.onDetail({
                  kind: "cases",
                  title: name,
                  rows: lists[i],
                  scope:
                    mode === "all" ? "За всю историю по 15.12.2026" : undefined,
                })
              }
            />
          ))}
        </div>
        <div className="two-columns quality-grid">
          <div>
            <h3>Новые жалобы на результат</h3>
            <p className="report-caption">
              Впервые зафиксированы: {periodLabel(p.filters)}
            </p>
            <Chart
              labels={keys}
              pointLabels={keys.map((key) =>
                bucketPeriodLabel(key, p.group, p.filters),
              )}
              unit="случ."
              series={[
                {
                  label: "Новые жалобы, включая уже решённые",
                  color: "var(--chart-secondary)",
                  values: keys.map(
                    (k) =>
                      history.filter((x) => bucket(x.date, p.group) === k)
                        .length,
                  ),
                },
              ]}
            />
          </div>
          <div className="quality-summary">
            <div
              className="donut"
              style={{
                background: `conic-gradient(var(--chart-secondary) ${data.length ? (lists[0].length / data.length) * 100 : 0}%, var(--soft) 0)`,
              }}
            >
              <div>
                <strong>{percent(ratio(lists[0].length, data.length))}</strong>
                <span>
                  {lists[0].length} из {data.length} случаев
                </span>
              </div>
            </div>
            <div className="heading-with-info">
              <span className="small muted">Доля случаев с недовольством</span>
              <InfoTooltip
                label="Доля случаев с недовольством"
                text={`${analyticsHelp.qualityShare}\n${conversionHelp(lists[0].length, data.length, "Случаи с нерешённым недовольством / все наблюдаемые случаи операций с учётом выбранных фильтров.")}\n${mode === "all" ? "Берём всю историю по 15.12.2026." : `Дата операций: ${periodLabel(p.filters)}.`} Состояние проблем — на 15.12.2026. Случаи с осложнениями или коррекцией не прибавляем к числителю.`}
              />
            </div>
            <button
              className="primary"
              onClick={() =>
                p.onDetail({
                  kind: "cases",
                  title: "Пациент недоволен результатом",
                  rows: lists[0],
                  scope:
                    mode === "all" ? "За всю историю по 15.12.2026" : undefined,
                })
              }
            >
              Список недовольных пациентов <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
      </Card>
    </ReportProvider>
  );
}
function Finance(p: Props & GroupProps) {
  const [view, setView] = useState("all"),
    [section, setSection] = useState("overview"),
    [compare, setCompare] = useState(false);
  useViewState(
    "finance:controls",
    { view, section, compare: String(compare) },
    (state) => {
      if (["all", "operation", "consult", "assist"].includes(state.view))
        setView(state.view);
      setSection(state.section === "assist" ? "assist" : "overview");
      setCompare(state.compare === "true");
    },
  );
  const all = filterData(p.services, p.filters),
    d = all.filter((x) =>
      section === "assist"
        ? x.kind === "assist"
        : view === "all" || x.kind === view,
    ),
    prev = filterData(p.services, previousPeriod(p.filters)).filter((x) =>
      section === "assist"
        ? x.kind === "assist"
        : view === "all" || x.kind === view,
    ),
    t = financeTotals(d, p.currency),
    old = financeTotals(prev, p.currency);
  const alignedPrevious = alignPreviousPeriod(prev, p.filters);
  const keys =
    d.length + (compare ? alignedPrevious.length : 0) > 0
      ? timeBuckets(p.filters, p.group)
      : [];
  const financialSeries: ChartSeries[] = [];
  for (const [label, color, field] of [
    ["Выручка", "var(--chart-primary)", "revenue"],
    ["Расходы", "var(--chart-secondary)", "cost"],
    ["Прибыль", "var(--chart-tertiary)", "profit"],
  ] as const) {
    if (section === "assist" && field !== "revenue") continue;
    if (field !== "profit" || !t.missing)
      financialSeries.push({
        label,
        color,
        values: keys.map(
          (k) =>
            financeTotals(
              d.filter((x) => bucket(x.date, p.group) === k),
              p.currency,
            )[field] ?? 0,
        ),
      });
    if (compare && (field !== "profit" || !old.missing))
      financialSeries.push({
        label: `${label} · сравнение`,
        color,
        dashed: true,
        values: keys.map(
          (k) =>
            financeTotals(
              alignedPrevious.filter((x) => bucket(x.date, p.group) === k),
              p.currency,
            )[field] ?? 0,
        ),
      });
  }
  const own = d.filter((x) => x.kind === "operation"),
    ownTotals = financeTotals(own, p.currency),
    known = d.filter((x) => x.revenue !== null);
  return (
    <>
      <div className="finance-toolbar">
        <div className="segmented">
          <button
            className={section === "overview" ? "active" : ""}
            onClick={() => setSection("overview")}
          >
            Финансовый обзор
          </button>
          <button
            className={section === "assist" ? "active" : ""}
            onClick={() => setSection("assist")}
          >
            Работа ассистентом
          </button>
        </div>
        <label className="inline-label">
          Валюта <InfoTooltip label="Валюта" text={analyticsHelp.currency} />
          <Select
            label="Валюта"
            value={p.currency}
            onValueChange={(next) => p.setCurrency(next as Currency)}
            options={["RUB", "AED", "USD", "EUR"].map((c) => ({
              value: c,
              label: c,
            }))}
          />
        </label>
      </div>
      {section === "assist" && (
        <div className="heading-with-info">
          <h2>Ассистенции</h2>
          <InfoTooltip label="Ассистенции" text={analyticsHelp.assists} />
        </div>
      )}
      {t.missing > 0 && (
        <div className="notice" role="status">
          Доход не указан в {t.missing} записях. Итоговая прибыль не рассчитана.
        </div>
      )}
      {section === "assist" ? (
        <div className="metrics">
          <Metric label="Ассистенции" value={d.length} />
          <Metric
            label="Указанный доход"
            value={money(t.revenue, p.currency)}
          />
          <Metric
            label="Средний доход"
            value={money(
              known.length ? t.revenue / known.length : null,
              p.currency,
            )}
            detail={`По ${known.length} записям`}
            help={analyticsHelp.knownAverage}
          />
          <Metric label="Доход не указан" value={t.missing} />
          <Metric
            label="Расходы"
            value={money(t.cost, p.currency)}
            help={analyticsHelp.expenses}
          />
          <Metric
            label="Прибыль"
            value={money(t.profit, p.currency)}
            help={`${analyticsHelp.profit}\n${money(t.revenue, p.currency)} − ${money(t.cost, p.currency)} = ${money(t.profit, p.currency)}.`}
          />
        </div>
      ) : (
        <>
          <div className="segmented service-types">
            {[
              ["all", "Все услуги"],
              ["operation", "Собственные операции"],
              ["consult", "Консультации"],
              ["assist", "Ассистенции"],
            ].map(([key, title]) => (
              <button
                key={key}
                className={view === key ? "active" : ""}
                onClick={() => setView(key)}
              >
                {title}
              </button>
            ))}
          </div>
          <div className="metrics">
            <Metric
              label={t.missing ? "Указанная выручка" : "Выручка"}
              value={money(t.revenue, p.currency)}
              detail={change(t.revenue, old.revenue)}
              help={analyticsHelp.revenue}
            />
            <Metric
              label="Расходы"
              value={money(t.cost, p.currency)}
              detail={change(t.cost, old.cost)}
              help={analyticsHelp.expenses}
            />
            <Metric
              label="Прибыль"
              value={money(t.profit, p.currency)}
              detail={changeOptional(t.profit, old.profit)}
              help={`${analyticsHelp.profit}\n${money(t.revenue, p.currency)} − ${money(t.cost, p.currency)} = ${money(t.profit, p.currency)}.`}
            />
            <Metric
              label="Рентабельность"
              value={percent(t.margin)}
              detail={pointChange(t.margin, old.margin)}
              help={`${analyticsHelp.margin}\n${t.profit === null ? "У части услуг не указана выручка." : conversionHelp(t.profit, t.revenue, "Прибыль / выручка.")}`}
            />
            <Metric
              label="ROI"
              value={percent(t.roi)}
              detail={pointChange(t.roi, old.roi)}
              help={`${analyticsHelp.roi}\n${t.profit === null ? "У части услуг не указана выручка." : conversionHelp(t.profit, t.cost, "Прибыль / расходы.")}`}
            />
            <Metric
              label="Средняя прибыль операции"
              help={`${analyticsHelp.averageProfit}\n${own.length && ownTotals.profit !== null ? `${money(ownTotals.profit, p.currency)} ÷ ${own.length} = ${money(ownTotals.profit / own.length, p.currency)}.` : "Недостаточно данных для среднего."}`}
              value={money(
                own.length && ownTotals.profit !== null
                  ? ownTotals.profit / own.length
                  : null,
                p.currency,
              )}
            />
          </div>
        </>
      )}
      <div className="two-columns">
        <Card
          title={
            section === "assist"
              ? "Динамика дохода ассистенций"
              : "Динамика финансов"
          }
          id="finance-trend"
          help={
            analyticsHelp.comparison +
            ` Выбрано: ${periodLabel(p.filters)}. Сравнение: ${comparisonLabel(p.filters)}. Сопоставляем одинаковое число дней от начала каждого периода. Сплошные линии — выбранные даты, пунктир — сравнение. Для столбцов сравнение показано более светлой заливкой и пунктирной границей.`
          }
          action={
            <div className="chart-controls">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={compare}
                  onChange={(e) => setCompare(e.target.checked)}
                />
                Сравнить с {comparisonLabel(p.filters)}
              </label>
              <Groups value={p.group} onChange={p.setGroup} />
            </div>
          }
        >
          <Chart
            labels={keys}
            series={financialSeries}
            unit={p.currency}
            pointLabels={keys.map((key) =>
              bucketPeriodLabel(key, p.group, p.filters),
            )}
            comparisonDates={
              compare
                ? keys.map((key) =>
                    bucketPeriodLabel(key, p.group, p.filters, true),
                  )
                : undefined
            }
          />
        </Card>
        <Card
          title={
            section === "assist" ? "По основным хирургам" : "Структура расходов"
          }
          id="finance-breakdown"
        >
          <Bars
            unit={section === "assist" ? "" : p.currency}
            itemHelp={
              section === "assist"
                ? {}
                : Object.fromEntries(
                    categories.map((name, i) => [name, categoryHelp[i]]),
                  )
            }
            items={
              section === "assist"
                ? ["Алексей Иванов", "Дмитрий Смирнов"].map((s) => [
                    s,
                    d.filter((x) => x.surgeon === s).length,
                  ])
                : categories.map((name, i) => [
                    name,
                    Math.round(
                      sum(d, (x) => convert(x.costs[i], x.cur, p.currency)),
                    ),
                  ])
            }
          />
        </Card>
      </div>
      {section === "assist" && (
        <Card
          title="Доход по хирургам"
          help={analyticsHelp.knownAverage}
          id="assist-surgeons"
        >
          <Table
            headers={[
              "Основной хирург",
              "Ассистенции",
              "Указанный доход",
              "Средний доход",
              "Расходы",
              "Прибыль",
              "Доход не указан",
            ]}
            rows={["Алексей Иванов", "Дмитрий Смирнов"].map((name) => {
              const a = d.filter((x) => x.surgeon === name),
                f = financeTotals(a, p.currency),
                known = a.filter((x) => x.revenue !== null).length;
              return [
                name,
                a.length,
                money(f.revenue, p.currency),
                money(known ? f.revenue / known : null, p.currency),
                money(f.cost, p.currency),
                money(f.profit, p.currency),
                f.missing,
              ];
            })}
          />
        </Card>
      )}
      <Card
        title={
          section === "assist" ? "Ассистенции за период" : "Оказанные услуги"
        }
        help={analyticsHelp.tariff}
        id="finance-services"
      >
        <Table
          headers={[
            "Дата",
            "Пациент / случай",
            "Услуга",
            "Валюта услуги",
            "Выручка",
            "Расходы",
            "Прибыль",
            "",
          ]}
          headerHelp={{
            Расходы: analyticsHelp.tariff,
            Выручка: analyticsHelp.revenue,
            Прибыль: analyticsHelp.profit,
          }}
          rowKeys={d.map((x) => x.id)}
          searchValues={d.map((x) => `${x.patient} ${x.patientId}`)}
          rows={d.map((x) => [
            dateLabel(x.date),
            x.patient,
            <>
              {x.kind === "assist" ? "Ассистенция · " : ""}
              {x.name}
              <span className="cell-caption">
                {directionName(x.directionId)}
              </span>
              {x.kind === "assist" && (
                <span className="cell-caption">
                  {x.surgeon} · {x.scheme}
                  <span className="cell-caption">
                    {x.origin === "external" ? "Вне VIVI MED" : "VIVI MED"}
                  </span>
                </span>
              )}
            </>,
            x.cur,
            money(x.revenue, x.cur),
            money(
              sum(x.costs, (n) => n),
              x.cur,
            ),
            money(
              x.revenue === null ? null : x.revenue - sum(x.costs, (n) => n),
              x.cur,
            ),
            <button
              aria-label={`Открыть услугу ${x.id}`}
              onClick={() => p.onDetail({ kind: "service", id: x.id })}
            >
              <ArrowUpRight size={15} />
            </button>,
          ])}
        />
      </Card>
    </>
  );
}
function Marketing(p: Props & GroupProps) {
  const [source, setSource] = useState("");
  useViewState("marketing:source", { source }, (state) =>
    setSource(channels.includes(state.source) ? state.source : ""),
  );
  const report = useReportScope()!;
  const referrals = source === "Рекомендации";
  const all = filterData(leads, p.filters),
    d = all.filter((x) => !source || x.source === source),
    prev = filterData(leads, previousPeriod(p.filters)).filter(
      (x) => !source || x.source === source,
    );
  const counts = funnelCounts(d),
    old = funnelCounts(prev);
  return (
    <ReportProvider
      value={{
        ...report,
        scope: [report.scope, source].filter(Boolean).join(" · "),
      }}
    >
      <div className="content-intro">
        <div>
          <h2>Источники пациентов</h2>
          <p className="report-caption">
            Новые лиды: {periodLabel(p.filters)}
            {[report.scope, source]
              .filter(Boolean)
              .map((value) => ` · ${value}`)
              .join("")}
          </p>
          <p className="report-caption">
            Сравнение с {comparisonLabel(p.filters)}
          </p>
        </div>
        <label className="inline-label">
          Источник
          <Select
            label="Источник"
            value={source}
            onValueChange={setSource}
            options={[
              { value: "", label: "Все источники" },
              ...channels.map((c) => ({ value: c, label: c })),
            ]}
          />
        </label>
      </div>
      <div className="metrics">
        <Metric
          label="Новые лиды за период"
          help={analyticsHelp.cohort + " " + analyticsHelp.comparison}
          value={counts[0]}
          detail={change(counts[0], old[0])}
        />
        <Metric
          label="Записи на консультацию"
          value={counts[1]}
          help="Пациенты из числа новых лидов, записавшиеся на консультацию. Запись ещё не означает, что консультация состоялась."
        />
        <Metric
          label="Состоявшиеся консультации"
          value={counts[2]}
          help={analyticsHelp.cohort}
        />
        <Metric
          label="Лид → консультация"
          help={conversionHelp(
            counts[2],
            counts[0],
            "Новые лиды, дошедшие до консультации / все новые лиды выбранного периода и источника. Учитываем фильтры и консультации до 15.12.2026, даже если они были после выбранного периода.",
          )}
          value={percent(ratio(counts[2], counts[0]))}
        />
      </div>
      <Card
        title="Эффективность каналов"
        help={analyticsHelp.source}
        note={`Сравнение с ${comparisonLabel(p.filters)}`}
        id="marketing-channels"
        action={
          <button
            className="secondary"
            aria-pressed={referrals}
            onClick={() => setSource(referrals ? "" : "Рекомендации")}
          >
            {referrals ? "Показать все каналы" : "Только рекомендации"}
          </button>
        }
      >
        <Table
          key={`channels-${source}`}
          searchLabel="Поиск по источнику"
          searchValues={channels.filter(
            (channel) => !source || channel === source,
          )}
          headers={[
            "Источник",
            "Лиды",
            "Δ лидов",
            "Записи на консультацию",
            "Консультации",
            "Лид → запись",
            "Δ лид → запись, п. п.",
            "Запись → консультация",
            "Δ запись → консультация, п. п.",
            "",
          ]}
          headerHelp={{
            "Лид → запись":
              "Пациенты этого источника, записавшиеся на консультацию / все новые лиды этого источника × 100%.",
            "Запись → консультация":
              "Пациенты с состоявшейся консультацией / пациенты, записавшиеся на консультацию, × 100%.",
            "Δ лидов":
              "Изменение числа новых лидов: (сейчас − в сравниваемом периоде) / в сравниваемом периоде × 100%. Даты сравнения указаны над показателями.",
            "Δ лид → запись, п. п.":
              "Текущая конверсия минус конверсия сравниваемого периода. Разница указана в процентных пунктах: 50% − 40% = +10 п. п.",
            "Δ запись → консультация, п. п.":
              "Текущая конверсия минус конверсия сравниваемого периода. Например, 60% − 50% = +10 процентных пунктов.",
          }}
          rows={channels
            .filter((c) => !source || c === source)
            .map((c) => {
              const a = d.filter((x) => x.source === c),
                n = funnelCounts(a),
                b = prev.filter((x) => x.source === c);
              return [
                <b>{c}</b>,
                n[0],
                <span style={{ whiteSpace: "nowrap" }}>
                  {b.length
                    ? change(n[0], b.length).replace(" к предыдущему периоду", "")
                    : <abbr title="Нет базы для сравнения">—</abbr>}
                </span>,
                n[1],
                n[2],
                <span className="value-with-info">
                  {percent(ratio(n[1], n[0]))}
                  <InfoTooltip
                    label={`Лид → запись: ${c}`}
                    text={conversionHelp(
                      n[1],
                      n[0],
                      "Записи на консультацию / новые лиды этого источника.",
                    )}
                  />
                </span>,
                pointDelta(
                  ratio(n[1], n[0]),
                  ratio(b.filter((x) => x.book).length, b.length),
                ),
                <span className="value-with-info">
                  {percent(ratio(n[2], n[1]))}
                  <InfoTooltip
                    label={`Запись → консультация: ${c}`}
                    text={conversionHelp(
                      n[2],
                      n[1],
                      "Состоявшиеся консультации / записи этого источника.",
                    )}
                  />
                </span>,
                pointDelta(
                  ratio(n[2], n[1]),
                  ratio(
                    b.filter((x) => x.consult).length,
                    b.filter((x) => x.book).length,
                  ),
                ),
                <button
                  disabled={!a.length}
                  onClick={() =>
                    p.onDetail({
                      kind: "leads",
                      title: `Источник: ${c}`,
                      rows: a,
                    })
                  }
                >
                  Подробнее <ArrowUpRight size={13} />
                </button>,
              ];
            })}
        />
      </Card>
      <div className="two-columns">
        <Card
          title="Динамика источников"
          id="marketing-trend"
          action={<Groups value={p.group} onChange={p.setGroup} />}
        >
          <SourceChart data={d} group={p.group} filters={p.filters} />
        </Card>
        <Card
          title="Причины потери лидов"
          help={analyticsHelp.loss}
          id="marketing-losses"
        >
          <Bars
            items={[
              "Не отвечает",
              "Отказался",
              "Выбрал другого врача",
              "Отложил решение",
              "Не пришёл",
            ].map((s) => [s, d.filter((x) => x.loss === s).length])}
          />
        </Card>
      </div>
      <Card title="Рекомендации пациентов" id="marketing-referrals">
        <Table
          headers={["Рекомендующий пациент", "Лиды", "Консультации", ""]}
          rows={[...new Set(d.filter((x) => x.ref).map((x) => x.ref))].map(
            (ref) => {
              const a = d.filter((x) => x.ref === ref);
              return [
                ref,
                a.length,
                a.filter((x) => x.consult).length,
                <button
                  onClick={() =>
                    p.onDetail({
                      kind: "leads",
                      title: `Рекомендации · ${ref}`,
                      rows: a,
                    })
                  }
                >
                  Открыть <ArrowUpRight size={13} />
                </button>,
              ];
            },
          )}
        />
      </Card>
    </ReportProvider>
  );
}
function Team(p: Props) {
  const d = filterData(leads, p.filters);
  return (
    <>
      <div className="content-intro">
        <div>
          <h2>Показатели команды</h2>
        </div>
      </div>
      <Card title="Менеджеры" help={analyticsHelp.team} id="team-managers">
        <Table
          headers={[
            "Менеджер",
            "Лиды",
            "Контакты с пациентами",
            "Консультации",
            "С депозитом",
            "Консультация → депозит",
            "Привлечённая выручка",
          ]}
          headerHelp={{
            "Контакты с пациентами": analyticsHelp.contacts,
            "Консультация → депозит": analyticsHelp.deposit,
            "Привлечённая выручка": analyticsHelp.team,
          }}
          rows={["Мария", "Анна"].map((m) => {
            const a = d.filter((x) => x.manager === m),
              c = a.filter((x) => x.consult).length,
              s = filterData(p.services, p.filters).filter(
                (x) => x.manager === m && x.kind !== "assist",
              );
            return [
              m,
              a.length,
              sum(a, (x) => x.follow),
              c,
              a.filter((x) => x.consult && x.deposit).length,
              <span className="value-with-info">
                {percent(
                  ratio(a.filter((x) => x.consult && x.deposit).length, c),
                )}
                <InfoTooltip
                  label={`Консультация → депозит: ${m}`}
                  text={conversionHelp(
                    a.filter((x) => x.consult && x.deposit).length,
                    c,
                    "Пациенты с консультацией и депозитом / пациенты с состоявшейся консультацией.",
                  )}
                />
              </span>,
              p.unlocked ? (
                money(financeTotals(s, p.currency).revenue, p.currency)
              ) : (
                <button
                  className="finance-access-link"
                  onClick={p.onFinanceAccess}
                >
                  Ввести PIN для просмотра выручки
                </button>
              ),
            ];
          })}
        />
      </Card>
      <div className="two-columns">
        <Card
          title="Консультация → депозит"
          note="Пациенты, внёсшие депозит после консультации"
          help={analyticsHelp.deposit}
          id="team-deposits"
        >
          <Bars
            items={["Мария", "Анна"].map((m) => [
              m,
              d.filter((x) => x.manager === m && x.consult && x.deposit).length,
            ])}
          />
        </Card>
        <Card
          title="Контакты с пациентами"
          note="Сколько раз менеджеры связывались с новыми пациентами выбранного периода"
          help={analyticsHelp.contacts}
          id="team-followup"
        >
          <Bars
            items={["Мария", "Анна"].map((m) => [
              m,
              sum(
                d.filter((x) => x.manager === m),
                (x) => x.follow,
              ),
            ])}
          />
        </Card>
      </div>
      <Card
        title="Участие ассистентов"
        help={analyticsHelp.assistants}
        id="team-assistants"
      >
        <Table
          headers={["Ассистент", "Проведённые операции", "Случаи с осмотром"]}
          rows={["Анна Кузнецова", "Ольга Белова"].map((m) => {
            const operations = filterData(p.services, p.filters).filter(
              (x) => x.kind === "operation" && x.assistant === m,
            );
            const examined = filterData(cases, p.filters).filter(
              (x) =>
                x.assistant === m &&
                x.followUpDates.some((date) => date <= reportDate),
            ).length;
            return [m, operations.length, examined];
          })}
        />
      </Card>
    </>
  );
}

function SourceChart({
  data,
  group,
  filters,
}: {
  data: Lead[];
  group: Group;
  filters: Filters;
}) {
  const keys = data.length ? timeBuckets(filters, group) : [];
  const sources = [...new Set(data.map((x) => x.source))];
  return (
    <Chart
      labels={keys}
      pointLabels={keys.map((key) => bucketPeriodLabel(key, group, filters))}
      series={sources.map((label) => ({
        label,
        color: `var(--chart-${(channels.indexOf(label) % 10) + 1})`,
        values: keys.map(
          (k) =>
            data.filter(
              (x) => x.source === label && bucket(x.date, group) === k,
            ).length,
        ),
      }))}
    />
  );
}

function changeOptional(current: number | null, previous: number | null) {
  return current === null || previous === null
    ? undefined
    : change(current, previous);
}
function pointChange(current: number | null, previous: number | null) {
  return current === null || previous === null
    ? undefined
    : `${current >= previous ? "+" : ""}${(current - previous).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} п. п. к предыдущему периоду`;
}

function pointDelta(current: number | null, previous: number | null) {
  return current === null || previous === null
    ? "—"
    : `${current >= previous ? "+" : ""}${(current - previous).toLocaleString("ru-RU", { maximumFractionDigits: 1 })}`;
}
