import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, ArrowUpRight } from "lucide-react";
import { InfoTooltip } from "./info-tooltip";
import { ReportCaption, useReportScope } from "./report-context";
import { SearchInput } from "./search-input";
export { InfoTooltip } from "./info-tooltip";
export function Card({
  title,
  note,
  children,
  id,
  action,
  help,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  id?: string;
  action?: ReactNode;
  help?: string;
}) {
  return (
    <section className="card" data-anchor={id}>
      <div className="section-heading">
        <div>
          <div className="heading-with-info">
            <h2>{title}</h2>
            {help && <InfoTooltip label={title} text={help} />}
          </div>
          {note && <p className="muted small">{note}</p>}
          <ReportCaption />
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Metric({
  label,
  value,
  detail,
  onClick,
  tone,
  help,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  onClick?: () => void;
  tone?: string;
  help?: string;
}) {
  const report = useReportScope();
  const content = (
    <>
      <strong>{value}</strong>
      {detail && (
        <span className={tone || "muted"}>
          {detail.replace(
            "к предыдущему периоду",
            report ? `к ${report.comparison}` : "к предыдущему периоду",
          )}
        </span>
      )}
      {onClick && <ArrowUpRight size={15} />}
    </>
  );
  return (
    <div className={`metric${onClick ? " metric-clickable" : ""}`}>
      <div className="metric-label">
        <span className="muted small">{label}</span>
        {help && <InfoTooltip label={label} text={help} />}
      </div>
      {onClick ? (
        <button className="metric-main" aria-label={label} onClick={onClick}>
          {content}
        </button>
      ) : (
        <div className="metric-main">{content}</div>
      )}
    </div>
  );
}
export function Table({
  headers,
  rows,
  searchValues,
  searchLabel,
  headerHelp = {},
}: {
  headers: string[];
  rows: ReactNode[][];
  searchValues?: string[];
  searchLabel?: string;
  headerHelp?: Record<string, string>;
}) {
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [jump, setJump] = useState("1");
  const pageSize = 20;
  const dataKey = searchValues?.join("|") ?? String(rows.length);
  useEffect(() => {
    setPage(0);
    setJump("1");
  }, [dataKey, query]);
  const normalized = query.trim().toLocaleLowerCase("ru-RU");
  const filtered =
    searchValues && normalized
      ? rows.filter((_, i) =>
          searchValues[i]?.toLocaleLowerCase("ru-RU").includes(normalized),
        )
      : rows;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visibleRows = filtered.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );
  const go = (next: number) => {
    setPage(next);
    setJump(String(next + 1));
  };
  return (
    <div className="table-container">
      {searchValues && (
        <div className="table-search">
          <SearchInput label={searchLabel} value={query} onChange={setQuery} />
          <span className="muted small" role="status">
            Найдено: {filtered.length.toLocaleString("ru-RU")}
          </span>
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {headers.map((header, i) => (
                <th key={i}>
                  <span className="table-heading-label">
                    {header}
                    {headerHelp[header] && (
                      <InfoTooltip label={header} text={headerHelp[header]} />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length ? (
              visibleRows.map((row, i) => (
                <tr key={i}>
                  {row.map((value, j) => (
                    <td key={j}>{value}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={headers.length} className="empty">
                  {normalized
                    ? "По вашему запросу ничего не найдено"
                    : "За выбранный период данных нет"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="table-pagination">
          <span>
            {currentPage * pageSize + 1}–
            {Math.min((currentPage + 1) * pageSize, filtered.length)} из{" "}
            {filtered.length.toLocaleString("ru-RU")}
          </span>
          <div>
            <button
              aria-label="Предыдущая страница"
              disabled={currentPage === 0}
              onClick={() => go(currentPage - 1)}
            >
              Назад
            </button>
            <form
              className="page-jump"
              onSubmit={(event) => {
                event.preventDefault();
                const next = Number(jump);
                if (Number.isInteger(next) && next >= 1 && next <= pages)
                  go(next - 1);
              }}
            >
              <label>
                Страница
                <input
                  aria-label="Номер страницы"
                  type="number"
                  min="1"
                  max={pages}
                  required
                  value={jump}
                  onChange={(event) => setJump(event.target.value)}
                />
              </label>
              <span>из {pages}</span>
              <button type="submit">Перейти</button>
            </form>
            <button
              aria-label="Следующая страница"
              disabled={currentPage === pages - 1}
              onClick={() => go(currentPage + 1)}
            >
              Далее
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
export function Drawer({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const active = document.activeElement as HTMLElement;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const nodes = ref.current?.querySelectorAll<HTMLElement>(
          'button,input,select,textarea,[tabindex="0"]',
        );
        if (!nodes?.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === ref.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", handler);
      active?.focus();
    };
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="drawer"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="section-heading">
          <h2>{title}</h2>
          <button aria-label="Закрыть" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export { Bars, Chart, type ChartSeries } from "./charts";

export {
  KitNavigationIcon,
  type KitNavigationName,
} from "./kit-navigation-icon";

export { Select, type SelectOption } from "./select";

export { DateInput } from "./date-input";

export {
  ReportProvider,
  ReportCaption,
  useReportScope,
} from "./report-context";
export { SearchInput } from "./search-input";
