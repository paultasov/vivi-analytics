import {
  surgicalDirections,
  operationTypeName,
  directionName,
  type DirectionId,
} from "./catalog";
import { billedMinutes } from "./calculations";
import {
  channels,
  historyStart,
  reportDate,
  type Lead,
  type Service,
  type ClinicalCase,
  type Currency,
} from "./model";

// Synthetic records only. A fixed seed keeps reviews, reloads and tests reproducible.
let seed = 0x56495649;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const integer = (min: number, max: number) =>
  min + Math.floor(random() * (max - min + 1));
function weighted<T>(items: readonly T[], weights: number[]): T {
  let ticket = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) {
    ticket -= weights[i];
    if (ticket <= 0) return items[i];
  }
  return items[items.length - 1];
}
const pick = <T>(items: readonly T[]) => items[integer(0, items.length - 1)];
const dayMs = 86400000;
const dateOf = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (date: string, days: number) =>
  dateOf(new Date(Date.parse(date + "T00:00:00Z") + days * dayMs));
const daysBetween = (a: string, b: string) =>
  Math.floor(
    (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / dayMs,
  );
const roundTo = (n: number, step = 500) => Math.round(n / step) * step;
const femaleFirst = [
  "Елена",
  "Анна",
  "Ольга",
  "Мария",
  "Ирина",
  "Наталья",
  "Екатерина",
  "Анастасия",
  "Светлана",
  "Юлия",
  "Татьяна",
  "Виктория",
  "Дарья",
  "Полина",
  "Ксения",
  "Алина",
  "Вероника",
  "Валерия",
  "Софья",
  "Евгения",
];
const femaleLast = [
  "Соколова",
  "Петрова",
  "Орлова",
  "Волкова",
  "Морозова",
  "Кузнецова",
  "Смирнова",
  "Лебедева",
  "Новикова",
  "Козлова",
  "Попова",
  "Семёнова",
  "Васильева",
  "Павлова",
  "Фёдорова",
  "Алексеева",
  "Романова",
  "Михайлова",
  "Захарова",
  "Виноградова",
  "Беляева",
  "Макарова",
  "Тихонова",
  "Фомина",
];
const maleNames = [
  "Александр Соколов",
  "Андрей Петров",
  "Дмитрий Орлов",
  "Михаил Волков",
  "Сергей Морозов",
  "Алексей Новиков",
  "Илья Лебедев",
  "Никита Романов",
];
interface Procedure {
  directionId: DirectionId;
  operationTypeId: string | null;
}
function pickProcedure(): Procedure {
  const direction = weighted(
    surgicalDirections,
    [0.19, 0.33, 0.2, 0.16, 0.09, 0.03],
  );
  return {
    directionId: direction.id,
    operationTypeId:
      direction.operations.length === 1
        ? direction.operations[0].id
        : direction.operations.length
          ? pick<{ readonly id: string; readonly name: string }>(
              direction.operations,
            ).id
          : null,
  };
}
const patientName = (procedure: Procedure) =>
  procedure.operationTypeId?.endsWith("gynecomastia") ||
  (["rhinoplasty", "face-neck"].includes(procedure.directionId) &&
    random() < 0.14)
    ? pick(maleNames)
    : `${pick(femaleFirst)} ${pick(femaleLast)}`;
const clinicFor = (city: string) =>
  city === "Дубай" ? "SOHO Clinic" : "Olympus Clinic";
const cityOn = (date: string) =>
  date >= "2025-03-01" &&
  [2, 4, 8, 10].includes(Number(date.slice(5, 7)) - 1) &&
  Number(date.slice(8)) >= 10 &&
  Number(date.slice(8)) <= 17
    ? "Дубай"
    : "Москва";
const bookedSlots = new Map<string, number>();
function appointmentAfter(earliest: string, city: string, operation: boolean) {
  let date = earliest;
  for (let i = 0; i < 400; i++, date = addDays(date, 1)) {
    const weekday = new Date(date + "T00:00:00Z").getUTCDay();
    const vacation =
      (date.slice(5, 10) >= "07-12" && date.slice(5, 10) <= "07-25") ||
      date.slice(5, 10) <= "01-08";
    const operatingDay =
      city === "Дубай"
        ? [1, 3, 6].includes(weekday)
        : [2, 4, 6].includes(weekday);
    if (
      vacation ||
      cityOn(date) !== city ||
      weekday === 0 ||
      (operation && !operatingDay)
    )
      continue;
    const key = `${operation ? "operation" : "consult"}:${date}`,
      used = bookedSlots.get(key) ?? 0;
    if (used >= (operation ? 2 : 6)) continue;
    bookedSlots.set(key, used + 1);
    return date;
  }
  throw new Error(
    `No appointment slot found: ${earliest}, ${city}, ${operation}, ${bookedSlots.size} reserved dates`,
  );
}

const dataLeads: Lead[] = [],
  dataServices: Service[] = [],
  dataCases: ClinicalCase[] = [];
let serviceId = 0,
  patientId = 10000;
const seenBefore = (date: string | null): date is string =>
  date !== null && date <= reportDate;
function createService(
  kind: Service["kind"],
  date: string,
  person: { id: string; name: string },
  city: string,
  procedure: Procedure,
  manager: string,
  leadId: string | null,
): Service {
  const year = Number(date.slice(0, 4)),
    index = surgicalDirections.findIndex((d) => d.id === procedure.directionId),
    abroad = city === "Дубай";
  const cur: Currency = abroad
    ? weighted(["AED", "USD", "EUR"] as const, [0.88, 0.08, 0.04])
    : "RUB";
  const currencyRate = { RUB: 1, AED: 25, USD: 92, EUR: 100 }[cur];
  const toCurrency = (rub: number, step = cur === "RUB" ? 100 : 5) =>
    roundTo(rub / currencyRate, step);
  const inflation = 1 + (year - 2024) * 0.105;
  const operationValue = toCurrency(
    [420000, 360000, 410000, 290000, 340000, 190000][index] *
      inflation *
      (abroad ? 1.42 : 1) *
      (0.86 + random() * 0.35),
  );
  const planned = roundTo(
    [160, 175, 195, 120, 165, 75][index] * (0.85 + random() * 0.35),
    15,
  );
  const actual = Math.max(40, planned + integer(-30, 60));
  const missingProtocol = kind === "operation" && random() < 0.07;
  const protocolStart = `${date}T${integer(8, 14).toString().padStart(2, "0")}:00:00Z`;
  const protocolEnd = new Date(
    Date.parse(protocolStart) + actual * 60000,
  ).toISOString();
  const step = abroad ? 30 : year === 2024 ? 60 : random() < 0.75 ? 15 : 30;
  const first = toCurrency((abroad ? 35000 : 24000) * inflation),
    next = toCurrency((abroad ? 16000 : 11500) * inflation);
  const minutes = missingProtocol ? null : actual;
  const rent =
    first + ((billedMinutes(minutes ?? planned, step) - 60) / 60) * next;
  let revenue: number | null = operationValue;
  const costs = Array<number>(9).fill(0);
  let scheme = "";
  let surgeon = "Николай Григоряк";
  let assistanceRate: number | undefined;
  if (kind === "operation") {
    const implants = [
      "mammoplasty-augmentation",
      "mammoplasty-lift-with-implants",
      "mammoplasty-implant-replacement",
    ].includes(procedure.operationTypeId ?? "")
      ? toCurrency(integer(70000, 125000) * inflation)
      : 0;
    costs.splice(
      0,
      9,
      rent,
      implants,
      toCurrency(
        procedure.directionId === "face-neck" ? 0 : integer(7000, 16000),
      ),
      toCurrency(integer(6000, 15000)),
      toCurrency(integer(3500, 10000)),
      toCurrency(operationValue * currencyRate * (0.06 + random() * 0.025)),
      toCurrency(integer(1500, 6500)),
      toCurrency(integer(900, 2500)),
      random() < 0.18 ? toCurrency(integer(3000, 12000)) : 0,
    );
  } else if (kind === "consult") {
    revenue =
      random() < 0.04
        ? 0
        : toCurrency(
            (abroad ? 14000 : 6500) * inflation * (0.85 + random() * 0.25),
            cur === "RUB" ? 500 : 10,
          );
    costs[3] = toCurrency(integer(100, 400));
    costs[5] = toCurrency(integer(500, 1200));
  } else {
    surgeon = weighted(["Алексей Иванов", "Дмитрий Смирнов"], [0.58, 0.42]);
    const percentage = random() < 0.42;
    assistanceRate = percentage ? pick([7, 8, 10, 12]) : undefined;
    revenue = percentage
      ? roundTo(
          (operationValue * assistanceRate!) / 100,
          cur === "RUB" ? 100 : 5,
        )
      : toCurrency(integer(20000, 38000) * inflation);
    scheme = percentage
      ? `${assistanceRate}% от стоимости операции`
      : "Фиксированная ставка";
    if (date >= "2026-12-01" && random() < 0.32) revenue = null;
    costs[8] = toCurrency(abroad ? integer(2000, 6500) : integer(500, 2500));
  }
  return {
    id: ++serviceId,
    assistant: serviceId % 3 === 0 ? "Ольга Белова" : "Анна Кузнецова",
    patientId: person.id,
    leadId,
    origin: kind === "assist" && random() < 0.6 ? "external" : "vivi",
    date,
    kind,
    name:
      kind === "consult"
        ? "Консультация"
        : operationTypeName(procedure.operationTypeId) ||
          directionName(procedure.directionId),
    patient: `${person.name} · ${person.id}`,
    clinic: clinicFor(city),
    city,
    manager,
    ...procedure,
    surgeon,
    cur,
    revenue,
    costs: costs.map((n) => Math.round(n * 100) / 100),
    minutes: kind === "consult" ? integer(25, 60) : minutes,
    planned,
    first,
    next,
    step,
    scheme,
    protocolStartedAt: kind === "operation" ? protocolStart : null,
    protocolEndedAt:
      kind === "operation" && !missingProtocol ? protocolEnd : null,
    ...(kind === "assist" ? { operationValue, assistanceRate } : {}),
  };
}

// Contacts arrive daily, including weekends; holidays and summer reduce intake.
const season = [
  0.74, 0.94, 1.12, 1.1, 1.03, 0.86, 0.65, 0.82, 1.15, 1.19, 1.1, 0.8,
];
for (let date = historyStart; date <= reportDate; date = addDays(date, 1)) {
  const year = Number(date.slice(0, 4)),
    month = Number(date.slice(5, 7)) - 1;
  const monthIndex = (year - 2024) * 12 + month,
    weekday = new Date(date + "T00:00:00Z").getUTCDay();
  const expected =
    (((64 + monthIndex * 2.35) * season[month]) / 30.44) *
    (weekday === 0 ? 0.68 : weekday === 6 ? 0.82 : 1.1) *
    (date.slice(5, 10) <= "01-08" ? 0.3 : 1);
  // Daily variation rather than an identical number of records on fixed dates.
  let arrivals = 0,
    product = 1;
  do {
    arrivals++;
    product *= random();
  } while (product > Math.exp(-expected));
  arrivals--;
  for (let i = 0; i < arrivals; i++) {
    const id = `PID-${++patientId}`,
      leadId = `L-${patientId}`,
      procedure = pickProcedure();
    const city =
      date >= "2025-03-01" && random() < 0.055 + (monthIndex - 14) * 0.0018
        ? "Дубай"
        : "Москва";
    const manager = random() < (year === 2024 ? 0.63 : 0.54) ? "Мария" : "Анна";
    const recommendationShare = 0.09 + monthIndex * 0.004;
    const source = weighted(channels, [
      0.33 - monthIndex * 0.002,
      0.03 + monthIndex * 0.0005,
      0.14,
      0.12,
      recommendationShare,
      0.08,
      0.04,
      0.025,
      0.035,
      0.035,
    ]);
    const name = patientName(procedure),
      sourceQuality =
        source === "Рекомендации"
          ? 0.17
          : source === "Клиника"
            ? 0.1
            : source === "TikTok"
              ? -0.12
              : 0;
    const booked =
      random() <
      0.59 +
        monthIndex * 0.002 +
        sourceQuality +
        (manager === "Мария" ? 0.025 : 0);
    const bookedProposal = booked ? addDays(date, integer(0, 6)) : null;
    const consultationProposal = booked
      ? appointmentAfter(addDays(bookedProposal!, integer(2, 17)), city, false)
      : null;
    const attended = booked && random() < 0.77 + sourceQuality / 3;
    const consultedAt =
      attended && seenBefore(consultationProposal)
        ? consultationProposal
        : null;
    const acceptsOperation =
      attended && random() < 0.29 + sourceQuality / 2 + monthIndex * 0.001;
    const operationProposal = acceptsOperation
      ? appointmentAfter(
          addDays(consultationProposal!, integer(21, 95)),
          city,
          true,
        )
      : null;
    const operatedAt = seenBefore(operationProposal) ? operationProposal : null;
    const depositProposal = acceptsOperation
      ? addDays(consultationProposal!, integer(1, 14))
      : consultedAt && random() < 0.045
        ? addDays(consultedAt, integer(2, 8))
        : null;
    const depositAt = seenBefore(depositProposal) ? depositProposal : null;
    const bookedAt = seenBefore(bookedProposal) ? bookedProposal : null;
    const mature = daysBetween(date, reportDate) > 21;
    const lost = !consultedAt && mature && random() < (booked ? 0.63 : 0.76);
    const lostAt = lost ? addDays(date, integer(7, 20)) : null;
    const eligibleReferrers =
      source === "Рекомендации"
        ? dataServices.filter((s) => s.kind === "operation" && s.date < date)
        : [];
    const ref = eligibleReferrers.length
      ? pick(eligibleReferrers).patientId
      : "";
    const detail =
      source === "Instagram" || source === "TikTok"
        ? random() < (year === 2024 ? 0.6 : 0.42)
          ? "Ads"
          : "Organic"
        : source === "Google"
          ? random() < 0.48
            ? "Ads"
            : "Поиск"
          : source === "Рекомендации"
            ? "Пациент"
            : source === "Блогер"
              ? pick([
                  "@beauty_notes",
                  "@anna.aesthetic",
                  "@new.form",
                  "@doctor_diary",
                ])
              : source === "Мероприятие"
                ? pick(["День открытых дверей", "Профильная конференция"])
                : "—";
    dataLeads.push({
      id: leadId,
      patientId: id,
      name: `${name} · ${id}`,
      date,
      clinic: clinicFor(city),
      city,
      manager,
      ...procedure,
      source,
      detail,
      ref,
      book: bookedAt !== null,
      consult: consultedAt !== null,
      oper: operatedAt !== null,
      deposit: depositAt !== null,
      bookedAt,
      consultedAt,
      operatedAt,
      depositAt,
      lostAt,
      loss: lost
        ? booked && !attended
          ? "Не пришёл"
          : weighted(
              [
                "Не отвечает",
                "Отказался",
                "Выбрал другого врача",
                "Отложил решение",
              ],
              [0.38, 0.22, 0.15, 0.25],
            )
        : "",
      follow: Math.min(
        integer(0, 2) +
          (bookedAt ? integer(1, 3) : 0) +
          (consultedAt ? integer(1, 3) : 0),
        Math.max(0, daysBetween(date, reportDate) + 1),
      ),
    });
    if (consultedAt)
      dataServices.push(
        createService(
          "consult",
          consultedAt,
          { id, name },
          city,
          procedure,
          manager,
          leadId,
        ),
      );
    if (operatedAt)
      dataServices.push(
        createService(
          "operation",
          operatedAt,
          { id, name },
          city,
          procedure,
          manager,
          leadId,
        ),
      );
  }
}
// External and in-workspace assistances share the operating calendar capacity.
for (let date = historyStart; date <= reportDate; date = addDays(date, 1)) {
  const year = Number(date.slice(0, 4));
  if (random() > (year === 2024 ? 0.075 : year === 2025 ? 0.105 : 0.135))
    continue;
  const city = cityOn(date),
    scheduled = appointmentAfter(date, city, true);
  if (scheduled > reportDate) continue;
  const procedure = pickProcedure(),
    name = patientName(procedure),
    id = `PID-${++patientId}`;
  dataServices.push(
    createService(
      "assist",
      scheduled,
      { id, name },
      city,
      procedure,
      pick(["Мария", "Анна"]),
      null,
    ),
  );
}

// A recent incomplete fee exercises the unknown-income state without spoiling completed-year totals.
const recentAssistanceDate = appointmentAfter("2026-12-01", "Москва", true);
if (recentAssistanceDate <= reportDate) {
  const procedure = pickProcedure(),
    name = patientName(procedure),
    id = `PID-${++patientId}`;
  const pending = createService(
    "assist",
    recentAssistanceDate,
    { id, name },
    "Москва",
    procedure,
    "Мария",
    null,
  );
  pending.revenue = null;
  dataServices.push(pending);
} else {
  const pending = dataServices
    .filter((s) => s.kind === "operation")
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (pending && pending.date >= "2026-12-01") pending.revenue = null;
}

for (const service of dataServices.filter((s) => s.kind === "operation")) {
  const firstVisit = addDays(service.date, integer(5, 10));
  if (firstVisit > reportDate) continue;
  const followUpDates = [
    firstVisit,
    addDays(service.date, integer(18, 25)),
    addDays(service.date, integer(38, 52)),
    addDays(service.date, integer(85, 110)),
    addDays(service.date, integer(170, 200)),
  ].filter((date) => date <= reportDate);
  const history: ClinicalCase["statusHistory"] = [];
  const complication = random() < 0.045,
    revision = random() < (complication ? 0.22 : 0.045),
    dissatisfied = random() < (revision ? 0.28 : 0.065);
  function mark(
    flag: ClinicalCase["statusHistory"][number]["flag"],
    delay: number,
    chanceResolved: number,
  ) {
    const opened = addDays(service.date, delay);
    if (opened > reportDate) return;
    history.push({
      flag,
      action: "opened",
      date: opened,
      author: "Николай Григоряк",
    });
    if (random() < chanceResolved) {
      const closed = addDays(opened, integer(28, 110));
      if (closed <= reportDate)
        history.push({
          flag,
          action: "resolved",
          date: closed,
          author: "Николай Григоряк",
        });
    }
  }
  if (complication) mark("complication", integer(3, 18), 0.92);
  if (dissatisfied) mark("dissatisfied", integer(30, 95), 0.68);
  if (revision) mark("revision", integer(45, 150), 0.75);
  history.sort((a, b) => a.date.localeCompare(b.date));
  const has = (
    flag: ClinicalCase["statusHistory"][number]["flag"],
    action: ClinicalCase["statusHistory"][number]["action"],
  ) => history.some((x) => x.flag === flag && x.action === action);
  const dissatisfactionDate =
    history.find((x) => x.flag === "dissatisfied" && x.action === "opened")
      ?.date ?? null;
  const flagDate = history[0]?.date ?? firstVisit;
  const lastContact = [...followUpDates, ...history.map((x) => x.date)]
    .sort()
    .at(-1)!;
  const next = addDays(
    lastContact,
    has("complication", "opened") && !has("complication", "resolved")
      ? 7
      : has("revision", "opened") && !has("revision", "resolved")
        ? 14
        : 90,
  );
  dataCases.push({
    ...service,
    caseId: `CASE-${service.id}`,
    flagDate,
    dissatisfactionDate,
    dissatisfied: has("dissatisfied", "opened"),
    complication: has("complication", "opened"),
    revision: has("revision", "opened"),
    dissatisfactionResolved: has("dissatisfied", "resolved"),
    complicationResolved: has("complication", "resolved"),
    revisionResolved: has("revision", "resolved"),
    reason: dissatisfactionDate
      ? pick([
          "Не устраивает симметрия",
          "Ожидала другой объём",
          "Не устраивает внешний вид рубца",
          "Результат отличается от ожиданий",
        ])
      : has("complication", "opened")
        ? pick([
            "Отёк сохраняется дольше ожидаемого",
            "Замедленное заживление",
            "Требуется контроль состояния тканей",
          ])
        : has("revision", "opened")
          ? "Обсуждается плановая коррекция"
          : "Жалоб на результат нет",
    assistant: service.assistant,
    lastContact,
    nextVisit: next < reportDate ? "Не назначен" : next,
    followUpDates,
    statusHistory: history,
  });
}

export const leads = dataLeads.sort(
  (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
);
export const services = dataServices.sort(
  (a, b) => b.date.localeCompare(a.date) || a.id - b.id,
);
export const cases = dataCases.sort(
  (a, b) => b.flagDate.localeCompare(a.flagDate) || a.id - b.id,
);
