import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChartNoAxesCombined,
  LockKeyhole,
} from "lucide-react";
import {
  initialFilters,
  leads,
  cases,
  type Filters,
  analyticsHelp,
  dateLabel,
  periodLabel,
  sourceDetailLabel,
  directionName,
  operationTypeName,
  services as fixtures,
  validRange,
  type Adjustment,
  type Currency,
  type Role,
  type Service,
  type Tab,
} from "../../entities/analytics";
import { useCommentScreen } from "../../features/commenting";
import { AnalyticsFilters } from "../../features/analytics-filters";
import { FinanceAccess } from "../../features/finance-access";
import { ServiceAdjustment } from "../../features/service-adjustment";
import {
  AnalyticsDashboard,
  type Detail,
} from "../../widgets/analytics-dashboard";
import { Card, Drawer, Table, Select } from "../../shared/ui";
const tabs: [Tab, string][] = [
  ["operational", "Операционная"],
  ["finance", "Финансовая"],
  ["marketing", "Маркетинговая"],
  ["team", "Команда"],
];
export function AnalyticsPage() {
  const [tab, setTab] = useState<Tab>("operational"),
    [role, setRole] = useState<Role>("Хирург"),
    [filters, setFilters] = useState({ ...initialFilters }),
    [unlocked, setUnlocked] = useState(false),
    [currency, setCurrency] = useState<Currency>("RUB"),
    [services, setServices] = useState<Service[]>(() =>
      structuredClone(fixtures),
    ),
    [history, setHistory] = useState<Adjustment[]>([]),
    [detail, setDetail] = useState<Detail | null>(null),
    [notification, setNotification] = useState("");
  const previousList = useRef<Detail | null>(null);
  const origin = useRef<{ y: number; focus: HTMLElement | null }>({
    y: 0,
    focus: null,
  });
  const [financeReturn, setFinanceReturn] = useState(false);
  const financeOrigin = useRef(0);
  const openDetail = useCallback(
    (next: Detail) => {
      if (next.kind === "leads" || next.kind === "cases") {
        origin.current = {
          y: window.scrollY,
          focus: document.activeElement as HTMLElement,
        };
        previousList.current = null;
      } else if (detail?.kind === "leads" || detail?.kind === "cases")
        previousList.current = detail;
      setDetail(next);
    },
    [detail],
  );
  const close = useCallback(() => {
    if (previousList.current) {
      setDetail(previousList.current);
      previousList.current = null;
      return;
    }
    const returningFromList =
      detail?.kind === "leads" || detail?.kind === "cases";
    setDetail(null);
    if (returningFromList)
      requestAnimationFrame(() => {
        window.scrollTo({ top: origin.current.y, behavior: "instant" });
        origin.current.focus?.focus({ preventScroll: true });
      });
  }, [detail]);
  const lastActivity = useRef(Date.now());
  useEffect(() => {
    if (!unlocked) return;
    lastActivity.current = Date.now();
    const active = () => {
      lastActivity.current = Date.now();
    };
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity.current > 180000) {
        setUnlocked(false);
        setDetail(null);
        setNotification("Финансы заблокированы после 3 минут бездействия");
      }
    }, 5000);
    window.addEventListener("pointerdown", active);
    window.addEventListener("keydown", active);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointerdown", active);
      window.removeEventListener("keydown", active);
    };
  }, [unlocked]);
  const changeRole = (next: Role) => {
    setRole(next);
    previousList.current = null;
    setFinanceReturn(false);
    setUnlocked(false);
    setDetail(null);
    setTab("operational");
    setNotification("");
  };
  const changeTab = (next: Tab) => {
    setTab(next);
    setDetail(null);
    previousList.current = null;
    setFinanceReturn(false);
  };
  const list =
    detail && (detail.kind === "leads" || detail.kind === "cases")
      ? detail
      : previousList.current &&
          (previousList.current.kind === "leads" ||
            previousList.current.kind === "cases")
        ? previousList.current
        : null;
  const showingList = !!list;
  useLayoutEffect(() => {
    if (showingList) window.scrollTo({ top: 0, behavior: "instant" });
  }, [showingList]);
  useCommentScreen(
    {
      screenId: `analytics:${tab}:${detail?.kind ?? "overview"}`,
      values: {
        tab,
        role,
        currency,
        ...filters,
        detailKind: detail?.kind ?? "",
        detailId:
          detail?.kind === "service"
            ? String(detail.id)
            : detail?.kind === "case"
              ? detail.row.caseId
              : "",
        listKind: list?.kind ?? "",
        listTitle: list?.title ?? "",
        listScope: list?.kind === "cases" ? (list.scope ?? "") : "",
        listIds: list ? JSON.stringify(list.rows.map((row) => row.id)) : "",
      },
    },
    (values) => {
      const nextTab = tabs.some(([id]) => id === values.tab)
        ? (values.tab as Tab)
        : "operational";
      const nextRole = ["Хирург", "Менеджер", "Ассистент"].includes(values.role)
        ? (values.role as Role)
        : "Хирург";
      if (role !== nextRole) setUnlocked(false);
      setRole(nextRole);
      setTab(nextTab);
      setFinanceReturn(false);
      if (["RUB", "AED", "USD", "EUR"].includes(values.currency))
        setCurrency(values.currency as Currency);
      const nextFilters = Object.fromEntries(
        Object.keys(initialFilters).map((key) => [
          key,
          values[key] ?? initialFilters[key as keyof Filters],
        ]),
      ) as unknown as Filters;
      if (validRange(nextFilters)) setFilters(nextFilters);
      let ids: unknown[] = [];
      try {
        const parsed = JSON.parse(values.listIds || "[]");
        if (Array.isArray(parsed)) ids = parsed;
      } catch {
        /* Missing list context stays on the report. */
      }
      let restoredList: Detail | null = null;
      if (values.listKind === "leads")
        restoredList = {
          kind: "leads",
          title: values.listTitle,
          rows: leads.filter((row) => ids.includes(row.id)),
        };
      if (values.listKind === "cases")
        restoredList = {
          kind: "cases",
          title: values.listTitle,
          scope: values.listScope || undefined,
          rows: cases.filter((row) => ids.includes(row.id)),
        };
      previousList.current = null;
      if (values.detailKind === "leads" || values.detailKind === "cases")
        setDetail(restoredList);
      else if (values.detailKind === "case") {
        const row = cases.find((item) => item.caseId === values.detailId);
        previousList.current = restoredList;
        setDetail(row ? { kind: "case", row } : null);
      } else if (values.detailKind === "service") {
        const id = Number(values.detailId);
        setDetail(
          services.some((item) => item.id === id)
            ? { kind: "service", id }
            : null,
        );
      } else setDetail(null);
    },
  );
  return (
    <>
      <header
        className="page-header"
        data-comment-anchor="analytics-header"
        data-comment-label="Заголовок аналитики"
      >
        <div className="page-title">
          <span className="title-icon">
            <ChartNoAxesCombined size={22} />
          </span>
          <div>
            <h1>Аналитика</h1>
          </div>
        </div>
        <div className="header-meta">
          <label>
            Роль
            <Select
              label="Роль"
              value={role}
              onValueChange={(next) => changeRole(next as Role)}
              options={["Хирург", "Менеджер", "Ассистент"].map((r) => ({
                value: r,
                label: r,
              }))}
            />
          </label>

          {unlocked && (
            <button
              onClick={() => {
                setUnlocked(false);
                setDetail(null);
              }}
            >
              <LockKeyhole size={14} />
              Заблокировать финансы
            </button>
          )}
        </div>
      </header>
      {notification && (
        <div className="notice" role="status">
          {notification}
        </div>
      )}
      {role === "Ассистент" ? (
        <Card title="Аналитика недоступна для этой роли">
          <p className="muted">
            Доступ к аналитике для ассистента не предоставлен.
          </p>
        </Card>
      ) : (
        <>
          {!list && (
            <>
              <nav
                data-comment-anchor="analytics-tabs"
                className="tab-nav"
                aria-label="Разделы аналитики"
              >
                {tabs
                  .filter(([id]) => role === "Хирург" || id === "operational")
                  .map(([id, title]) => (
                    <button
                      key={id}
                      data-comment-anchor={`analytics-tab:${id}`}
                      data-comment-label={title}
                      className={tab === id ? "active" : ""}
                      aria-current={tab === id ? "page" : undefined}
                      onClick={() => changeTab(id)}
                    >
                      {title}
                      {id === "finance" && <LockKeyhole size={13} />}
                    </button>
                  ))}
              </nav>
              <AnalyticsFilters
                value={filters}
                onChange={(f) => {
                  setFilters(f);
                  setDetail(null);
                }}
              />
            </>
          )}
          {!validRange(filters) ? (
            <div role="alert" className="notice">
              Укажите обе даты. Дата начала должна быть не позже даты окончания.
            </div>
          ) : list ? (
            <>
              <button className="back-button" onClick={close}>
                <ArrowLeft size={16} />
                Назад к аналитике
              </button>
              <p className="eyebrow">АНАЛИТИКА / СПИСОК ПАЦИЕНТОВ</p>
              <h2 className="detail-title">{list.title}</h2>
              <p className="muted small">
                {list.kind === "cases" && list.scope
                  ? list.scope
                  : periodLabel(filters)}
                {[
                  filters.clinic,
                  filters.city,
                  filters.manager,
                  directionName(filters.directionId),
                  operationTypeName(filters.operationTypeId),
                ]
                  .filter(Boolean)
                  .map((v) => ` · ${v}`)
                  .join("")}{" "}
                · {list.rows.length} записей
              </p>
              <Card
                title={
                  list.kind === "leads"
                    ? "Пациенты, обратившиеся за выбранный период"
                    : "Клинические случаи"
                }
              >
                {list.kind === "leads" ? (
                  <Table
                    rowKeys={list.rows.map((x) => x.id)}
                    searchValues={list.rows.map(
                      (x) => `${x.name} ${x.patientId}`,
                    )}
                    headerHelp={{
                      "Уточнение источника":
                        "Как пациент пришёл из этого источника: без платной рекламы, по рекламному объявлению, по рекомендации пациента или через поиск.",
                    }}
                    headers={[
                      "Пациент / ID",
                      "Источник",
                      "Уточнение источника",
                      "Менеджер",
                      "Направление",
                      "Тип операции",
                      "Текущий этап",
                      "Причина потери",
                    ]}
                    rows={list.rows.map((x) => [
                      x.name,
                      <>
                        {x.source}
                        <span className="cell-caption">{x.ref}</span>
                      </>,
                      sourceDetailLabel(x.detail),
                      x.manager,
                      directionName(x.directionId),
                      operationTypeName(x.operationTypeId) || "Не указан",
                      x.loss
                        ? "Потерян"
                        : x.oper
                          ? "Операция выполнена"
                          : x.consult
                            ? "Консультация проведена"
                            : x.book
                              ? "Записан"
                              : "Лид",
                      x.loss || "—",
                    ])}
                  />
                ) : (
                  <Table
                    rowKeys={list.rows.map((x) => x.id)}
                    searchValues={list.rows.map(
                      (x) => `${x.patient} ${x.patientId}`,
                    )}
                    headerHelp={{
                      "Проблема впервые зафиксирована": analyticsHelp.flagDate,
                    }}
                    headers={[
                      "Пациент / ID",
                      "Операция",
                      "Направление",
                      "Дата операции",
                      "Проблема впервые зафиксирована",
                      "Признаки",
                      "Причина",
                      "Менеджер",
                      "Последний контакт",
                      "Следующий осмотр",
                      "",
                    ]}
                    rows={list.rows.map((x) => [
                      x.patient,
                      x.name,
                      directionName(x.directionId),
                      dateLabel(x.date),
                      x.statusHistory.length ? dateLabel(x.flagDate) : "—",
                      <>
                        {x.dissatisfied && (
                          <span className="badge amber">
                            {x.dissatisfactionResolved
                              ? "Недовольство: решено"
                              : "Недоволен результатом"}
                          </span>
                        )}
                        {x.complication && (
                          <span className="badge amber">
                            {x.complicationResolved
                              ? "Осложнение: решено"
                              : "Осложнение или подозрение на него"}
                          </span>
                        )}
                        {x.revision && (
                          <span className="badge amber">
                            {x.revisionResolved
                              ? "Коррекция: выполнена"
                              : "Нужно исправить результат"}
                          </span>
                        )}
                      </>,
                      x.reason,
                      x.manager,
                      dateLabel(x.lastContact),
                      dateLabel(x.nextVisit),
                      <button
                        onClick={() => openDetail({ kind: "case", row: x })}
                      >
                        Открыть <ArrowUpRight size={13} />
                      </button>,
                    ])}
                  />
                )}
              </Card>
            </>
          ) : null}
          {validRange(filters) && !list && tab === "finance" && !unlocked && (
            <FinanceAccess
              onUnlock={() => {
                setUnlocked(true);
                if (financeReturn) {
                  setTab("team");
                  setFinanceReturn(false);
                  requestAnimationFrame(() =>
                    window.scrollTo({
                      top: financeOrigin.current,
                      behavior: "instant",
                    }),
                  );
                }
              }}
            />
          )}
          <div
            hidden={
              !!list || !validRange(filters) || (tab === "finance" && !unlocked)
            }
          >
            <AnalyticsDashboard
              tab={tab}
              filters={filters}
              services={services}
              currency={currency}
              setCurrency={setCurrency}
              unlocked={unlocked}
              isSurgeon={role === "Хирург"}
              onDetail={openDetail}
              onFinanceAccess={() => {
                financeOrigin.current = window.scrollY;
                setFinanceReturn(true);
                setTab("finance");
                window.scrollTo({ top: 0, behavior: "instant" });
              }}
            />
          </div>
        </>
      )}
      {detail?.kind === "service" && unlocked && role === "Хирург" && (
        <Drawer title="Расчёт услуги" onClose={close}>
          <ServiceAdjustment
            service={services.find((x) => x.id === detail.id)!}
            history={history}
            onSave={(s, a) => {
              setServices((old) => old.map((x) => (x.id === s.id ? s : x)));
              setHistory((old) => [a, ...old]);
            }}
          />
        </Drawer>
      )}
      {detail?.kind === "case" && role === "Хирург" && (
        <Drawer title="Случай пациента" onClose={close}>
          <p className="eyebrow">{detail.row.patient}</p>
          <h3>{detail.row.name}</h3>
          <p className="muted">{directionName(detail.row.directionId)}</p>
          <p className="muted">
            Операция: {dateLabel(detail.row.date)}
            {detail.row.statusHistory.length > 0 && (
              <>
                {" "}
                · Проблема впервые зафиксирована:{" "}
                {dateLabel(detail.row.flagDate)}
              </>
            )}
          </p>
          <div className="case-reason">
            <span>
              {detail.row.dissatisfied
                ? "Причина недовольства"
                : detail.row.complication
                  ? "Описание проблемы после операции"
                  : "Причина дополнительного вмешательства"}
            </span>
            <p>{detail.row.reason}</p>
          </div>
          <Card title="Что зафиксировал хирург" help={analyticsHelp.quality}>
            <p>
              Пациент недоволен результатом:{" "}
              {detail.row.dissatisfied
                ? detail.row.dissatisfactionResolved
                  ? "решено"
                  : "вопрос ещё не решён"
                : "нет"}
            </p>
            <p>
              Осложнение или подозрение на него:{" "}
              {detail.row.complication
                ? detail.row.complicationResolved
                  ? "решено"
                  : "вопрос ещё не решён"
                : "нет"}
            </p>
            <p>
              Дополнительное вмешательство для исправления результата:{" "}
              {detail.row.revision
                ? detail.row.revisionResolved
                  ? "выполнена"
                  : "да"
                : "нет"}
            </p>
          </Card>
          {detail.row.statusHistory.length > 0 && (
            <Card title="История изменений">
              {detail.row.statusHistory.map((event, i) => (
                <div className="history" key={i}>
                  <p>
                    {dateLabel(event.date)} · {event.author}
                  </p>
                  <p>
                    {event.action === "opened"
                      ? {
                          dissatisfied:
                            "Зафиксировано недовольство пациента результатом",
                          complication:
                            "Хирург зафиксировал осложнение или подозрение на него",
                          revision:
                            "Хирург указал, что результат нужно исправить дополнительным вмешательством",
                        }[event.flag]
                      : {
                          dissatisfied:
                            "Хирург подтвердил: вопрос с недовольством пациента решён",
                          complication:
                            "Хирург подтвердил: проблема с осложнением решена",
                          revision:
                            "Хирург подтвердил: коррекция результата выполнена",
                        }[event.flag]}
                  </p>
                </div>
              ))}
            </Card>
          )}
          <Card title="Сопровождение пациента">
            <p>Менеджер: {detail.row.manager}</p>
            <p>Последний контакт: {dateLabel(detail.row.lastContact)}</p>
            <p>Следующий осмотр: {dateLabel(detail.row.nextVisit)}</p>
          </Card>
        </Drawer>
      )}
    </>
  );
}
