import {
  surgicalDirections,
  operationBreakdown,
  filterData,
  services,
  initialFilters,
} from "../../src/entities/analytics";
import { test, expect, type Locator } from "@playwright/test";
async function chooseOption(control: Locator, value: string) {
  await control.click();
  await control
    .page()
    .getByRole("listbox")
    .locator(`[role="option"][data-value=${JSON.stringify(value)}]`)
    .click();
}

test("navigation, drill-down, filters and roles", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("");
  await expect(
    page.getByRole("heading", { name: "Аналитика", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Календарь", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Новые лиды за период", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Новые лиды за период" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Назад к аналитике" }).click();
  await page
    .getByRole("button", { name: "Маркетинговая", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Эффективность каналов" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Команда", exact: true }).click();
  await expect(
    page.getByText("Ввести PIN для просмотра выручки").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Операционная", exact: true }).click();
  await page
    .getByRole("button", { name: "Список недовольных пациентов" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Клинические случаи" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Назад к аналитике" }).click();
  const period = page.getByRole("combobox", { name: "Период", exact: true });
  await chooseOption(period, "custom");
  await expect(period).toHaveAttribute("data-value", "custom");
  await expect(page.getByLabel("С даты", { exact: true })).toHaveValue(
    "01.12.2025",
  );
  for (const [days, from] of [
    [30, "16.11.2026"],
    [90, "17.09.2026"],
  ] as const) {
    await chooseOption(period, String(days));
    await expect(page.getByLabel("С даты", { exact: true })).toHaveValue(from);
  }
  await chooseOption(period, "month");
  await expect(page.getByLabel("С даты", { exact: true })).toHaveValue(
    "01.11.2026",
  );
  await page.getByLabel("С даты", { exact: true }).fill("");
  await expect(page.getByRole("alert")).toContainText("Укажите обе даты");
  await page.getByRole("button", { name: "Сбросить" }).click();
  await chooseOption(page.getByLabel("Город", { exact: true }), "Дубай");
  await chooseOption(
    page.getByLabel("Клиника", { exact: true }),
    "Olympus Clinic",
  );
  await expect(page.getByText("Нет данных для графика").first()).toBeVisible();
  await page.getByRole("button", { name: "Сбросить" }).click();
  await chooseOption(page.getByLabel("Роль", { exact: true }), "Менеджер");
  await expect(
    page.getByRole("button", { name: "Финансовая", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Результаты и обратная связь" }),
  ).toHaveCount(0);
  await chooseOption(page.getByLabel("Роль", { exact: true }), "Ассистент");
  await expect(
    page.getByRole("heading", { name: "Аналитика недоступна для этой роли" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("financial access, adjustments, assists and lock", async ({ page }) => {
  await page.clock.install();
  await page.goto("");
  await page.getByRole("button", { name: "Финансовая", exact: true }).click();
  await expect(
    page.getByText("Для демонстрации используйте PIN", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("PIN можно задать в настройках.", { exact: false }),
  ).toBeVisible();
  await page.getByLabel("PIN", { exact: true }).fill("000");
  await page.getByRole("button", { name: "Открыть финансы" }).click();
  await expect(page.getByRole("alert")).toContainText("Неверный PIN");
  await page.getByLabel("PIN", { exact: true }).fill("123");
  await page.getByRole("button", { name: "Открыть финансы" }).click();
  await expect(
    page.getByRole("heading", { name: "Оказанные услуги" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Открыть услугу/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(
    dialog.getByRole("button", { name: "Сохранить корректировку" }),
  ).toBeDisabled();
  await dialog.getByLabel(/Выручка, /).fill("100000");
  await dialog.getByLabel("Причина корректировки").fill("Согласовано на ревью");
  await dialog.getByRole("button", { name: "Сохранить корректировку" }).click();
  await expect(dialog.getByText("Корректировка сохранена")).toBeVisible();
  await expect(dialog.getByText("Согласовано на ревью")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page
    .getByRole("button", { name: "Работа ассистентом", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Ассистенции за период" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Финансовый обзор", exact: true })
    .click();
  await chooseOption(page.getByLabel("Валюта", { exact: true }), "AED");
  await page.getByRole("button", { name: "Заблокировать финансы" }).click();
  await expect(
    page.getByRole("heading", { name: "Подтвердите доступ" }),
  ).toBeVisible();
  await page.getByLabel("PIN", { exact: true }).fill("123");
  await page.getByRole("button", { name: "Открыть финансы" }).click();
  await page.clock.fastForward(181000);
  await expect(
    page.getByRole("heading", { name: "Подтвердите доступ" }),
  ).toBeVisible();
});
test("layout stays within viewport", async ({ page }, info) => {
  await page.goto("");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `test-results/${info.project.name}.png`,
    fullPage: true,
  });
});

test("menu toggle, calm copy and requirement tooltips", async ({ page }) => {
  await page.goto("");
  const expand = page.getByRole("button", {
    name: "Развернуть меню",
    exact: true,
  });
  await expect(expand).toBeVisible();
  await expand.click();
  await expect(
    page.getByRole("button", { name: "Свернуть меню", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(expand).toBeVisible();
  await expect(
    page.getByText(
      /интерактивный прототип|демонстрационные данные|вся картина|практика в цифрах|от первого обращения/i,
    ),
  ).toHaveCount(0);
  const help = page.getByRole("button", {
    name: "О показателе: Воронка пациентов",
    exact: true,
  });
  await help.hover();
  await expect(page.getByRole("tooltip")).toContainText("впервые обратившиеся");
  await page.mouse.move(0, 0);
  await help.focus();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await page.getByRole("button", { name: "Финансовая", exact: true }).click();
  await page.getByLabel("PIN", { exact: true }).fill("123");
  await page.getByRole("button", { name: "Открыть финансы" }).click();
  const expenses = page.locator('[data-anchor="finance-breakdown"]');
  await expect(
    expenses.getByText("Компрессионное бельё", { exact: true }),
  ).toBeVisible();
  await expect(
    expenses.getByText("Медикаменты", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "О показателе: ROI", exact: true })
    .focus();
  await expect(page.getByRole("tooltip")).toContainText("ROI =");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("multi-year dynamics and paginated lists", async ({ page }) => {
  await page.goto("");
  const period = page.getByRole("combobox", { name: "Период", exact: true });
  await expect(period).toHaveAttribute("data-value", "last12");
  const trend = page.locator('[data-anchor="operational-trend"]');
  await expect(
    trend.getByRole("button", { name: "Месяцы", exact: true }),
  ).toHaveClass("active");
  await expect(
    trend.locator("svg.chart .chart-series").first().locator("circle"),
  ).toHaveCount(12);
  await chooseOption(period, "all");
  await expect(page.getByLabel("С даты", { exact: true })).toHaveValue(
    "01.01.2024",
  );
  await expect(
    trend.locator("svg.chart .chart-series").first().locator("circle"),
  ).toHaveCount(36);
  await page
    .getByRole("button", { name: "Новые лиды за период", exact: true })
    .first()
    .click();
  const rows = page.locator("tbody tr:visible");
  await expect(rows).toHaveCount(20);
  const first = await rows.first().innerText();
  await page.getByRole("button", { name: "Следующая страница" }).click();
  await expect(rows.first()).not.toHaveText(first);
  await page.getByRole("button", { name: "Назад к аналитике" }).click();
  await page.getByLabel("С даты", { exact: true }).fill("01.01.2024");
  await page.getByLabel("По дату", { exact: true }).fill("31.12.2024");
  await expect(
    trend.locator("svg.chart .chart-series").first().locator("circle"),
  ).toHaveCount(12);
  await expect(page.getByLabel("По дату", { exact: true })).toHaveValue(
    "31.12.2024",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("direction and operation type filters follow the updated catalog", async ({
  page,
}) => {
  await page.goto("");
  const direction = page.getByRole("combobox", {
    name: "Направление",
    exact: true,
  });
  const operation = page.getByRole("combobox", {
    name: "Тип операции",
    exact: true,
  });
  await direction.click();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(7);
  await page.keyboard.press("Escape");
  await chooseOption(direction, "mammoplasty");
  await operation.click();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(7);
  await page.keyboard.press("Escape");
  await chooseOption(operation, "mammoplasty-gynecomastia");
  await page
    .getByRole("button", { name: "Новые лиды за период", exact: true })
    .click();
  await expect(
    page.getByText("Гинекомастия", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Маммопластика", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Назад к аналитике" }).click();
  await chooseOption(direction, "body");
  await expect(operation).toHaveAttribute("data-value", "");
  await operation.click();
  await expect(
    page
      .getByRole("listbox")
      .locator('[role="option"][data-value="mammoplasty-gynecomastia"]'),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("listbox")
      .locator('[role="option"][data-value="body-gynecomastia"]'),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
  await chooseOption(direction, "intimate");
  await expect(operation).toBeEnabled();
  await chooseOption(operation, "intimate-general");
  await expect(operation).toHaveAttribute("data-value", "intimate-general");
  await expect(
    page
      .locator('[data-anchor="popular-operations"] .bar-row')
      .getByText("Интимная пластика", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Сбросить" }).click();
  await expect(direction).toHaveAttribute("data-value", "");
  await expect(operation).toBeEnabled();
  await expect(operation).toHaveAttribute("data-value", "");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("operation chart uses current categories and actual filtered counts", async ({
  page,
}) => {
  await page.goto("");
  const card = page.locator('[data-anchor="popular-operations"]');
  const expected = operationBreakdown(filterData(services, initialFilters));
  await expect(card.locator(".bar-row")).toHaveCount(6);
  for (const [name, count] of expected) {
    const row = card
      .locator(".bar-row")
      .filter({ has: page.getByText(name, { exact: true }) });
    await expect(row.locator("b")).toHaveText(String(count));
  }
  const total = expected.reduce((n, [, count]) => n + count, 0);
  await expect(
    card.getByText(`${total} операций за период`, { exact: true }),
  ).toBeVisible();
  await expect(card.getByText(/Липоскульптура|Веки \/ СМАС/)).toHaveCount(0);
  await chooseOption(
    page.getByRole("combobox", { name: "Направление", exact: true }),
    "mammoplasty",
  );
  for (const op of surgicalDirections.find((d) => d.id === "mammoplasty")!
    .operations)
    await expect(card.getByText(op.name, { exact: true })).toBeVisible();
});

test("sidebar follows kit dimensions and moves smoothly between Mini and Full", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("");
  const before = await page
    .locator("#main-navigation button")
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        const icon = node.querySelector("img")!.getBoundingClientRect();
        return {
          y: r.y,
          height: r.height,
          iconX: icon.x,
          iconY: icon.y,
          iconWidth: icon.width,
          iconHeight: icon.height,
        };
      }),
    );
  expect(
    before.every(
      (r) => r.height === 80 && r.iconWidth === 32 && r.iconHeight === 32,
    ),
  ).toBe(true);
  const motion = await page.evaluate(async () => {
    const sidebar = document.querySelector<HTMLElement>(".sidebar")!;
    const event = new Promise<string>((resolve) => {
      const onRun = (e: TransitionEvent) => {
        if (e.target === sidebar && e.propertyName === "width") {
          sidebar.removeEventListener("transitionrun", onRun);
          resolve(e.propertyName);
        }
      };
      sidebar.addEventListener("transitionrun", onRun);
    });
    document.querySelector<HTMLButtonElement>(".sidebar-toggle")!.click();
    const property = await event;
    const duration = getComputedStyle(sidebar).transitionDuration;
    await Promise.all(
      document.getAnimations().map((a) => a.finished.catch(() => {})),
    );
    return {
      property,
      duration,
      width: sidebar.getBoundingClientRect().width,
      scrollbar: sidebar.scrollHeight > sidebar.clientHeight,
    };
  });
  expect(motion.property).toBe("width");
  expect(motion.duration).toBe("0.3s");
  expect(motion.width).toBe(120);
  expect(motion.scrollbar).toBe(false);
  const after = await page
    .locator("#main-navigation button")
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        const icon = node.querySelector("img")!.getBoundingClientRect();
        return {
          y: r.y,
          height: r.height,
          iconX: icon.x,
          iconY: icon.y,
          iconWidth: icon.width,
          iconHeight: icon.height,
        };
      }),
    );
  expect(after).toEqual(
    before.map((row) => ({
      ...row,
      iconX: row.iconX + 20,
      iconY: row.iconY - 10,
    })),
  );
  if (info.project.name === "mobile")
    await page
      .getByRole("button", { name: "Закрыть меню", exact: true })
      .click();
  else {
    await page
      .getByRole("button", { name: "Свернуть меню", exact: true })
      .focus();
    await page.keyboard.press("Escape");
  }
  await expect(
    page.getByRole("button", { name: "Развернуть меню", exact: true }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page
    .getByRole("button", { name: "Развернуть меню", exact: true })
    .click();
  expect(
    await page.locator(".sidebar").evaluate((el) => ({
      width: el.getBoundingClientRect().width,
      duration: getComputedStyle(el).transitionDuration,
    })),
  ).toEqual({ width: 120, duration: "0s" });
});

test("inputs have one focus contour and neutral chart fills", async ({
  page,
}) => {
  await page.goto("");
  const role = page.getByRole("combobox", { name: "Роль", exact: true });
  await role.focus();
  const focusedSelect = await role.evaluate((el) => ({
    outline: getComputedStyle(el).outlineStyle,
    shadow: getComputedStyle(el).boxShadow,
  }));
  expect(focusedSelect.outline).toBe("none");
  expect(focusedSelect.shadow).toContain("inset");
  const active = page.getByRole("button", { name: "Аналитика", exact: true });
  expect(
    await active.evaluate((el) => getComputedStyle(el).backgroundColor),
  ).not.toBe("rgb(255, 92, 70)");
  expect(
    await page
      .locator('[data-anchor="popular-operations"] .bar-track i')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).not.toBe("rgb(255, 92, 70)");
  await page.getByRole("button", { name: "Финансовая", exact: true }).click();
  const pin = page.getByLabel("PIN", { exact: true });
  await pin.focus();
  const contour = await pin.evaluate((el) => ({
    outline: getComputedStyle(el).outlineStyle,
    shadow: getComputedStyle(el).boxShadow,
    border: getComputedStyle(el).borderTopColor,
  }));
  expect(contour.outline).toBe("none");
  expect(contour.shadow).toContain("inset");
  expect(contour.border).not.toBe("rgb(255, 92, 70)");
});

test("UI kit dropdowns support pointer, keyboard, groups and viewport positioning", async ({
  page,
}) => {
  await page.goto("");
  await page.evaluate(() => document.fonts.ready);
  const role = page.getByRole("combobox", { name: "Роль", exact: true });
  await role.click();
  const menu = page.getByRole("listbox");
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("option", { name: "Хирург", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  const rect = await menu.boundingBox();
  const viewport = page.viewportSize()!;
  expect(rect!.x).toBeGreaterThanOrEqual(0);
  expect(rect!.x + rect!.width).toBeLessThanOrEqual(viewport.width);
  expect(
    await menu.evaluate((el) => getComputedStyle(el).borderTopLeftRadius),
  ).toBe("32px");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(role).toBeFocused();
  await role.press("ArrowDown");
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("option", { name: "Хирург", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("End");
  await expect(
    menu.getByRole("option", { name: "Ассистент", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(role).toHaveAttribute("data-value", "Ассистент");
  await expect(
    page.getByRole("heading", { name: "Аналитика недоступна для этой роли" }),
  ).toBeVisible();
  await chooseOption(role, "Хирург");
  const operations = page.getByRole("combobox", {
    name: "Тип операции",
    exact: true,
  });
  await operations.click();
  await expect(
    menu.getByRole("group", { name: "Маммопластика", exact: true }),
  ).toBeVisible();
  await expect(
    menu.getByRole("group", { name: "Тело", exact: true }),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
  const primary = page.getByRole("button", {
    name: "Список недовольных пациентов",
  });
  expect(
    await primary.evaluate((el) => getComputedStyle(el).borderTopWidth),
  ).toBe("0px");
  await primary.hover();
  expect(
    await primary.evaluate((el) => getComputedStyle(el).borderTopWidth),
  ).toBe("0px");
});

test("chart views preserve filtered values and show category shares", async ({
  page,
}) => {
  await page.goto("");
  const card = page.locator('[data-anchor="popular-operations"]');
  const expected = operationBreakdown(filterData(services, initialFilters));
  const fills = await card
    .locator(".bar-track i")
    .evaluateAll((elements) =>
      elements.map((el) => getComputedStyle(el).backgroundColor),
    );
  expect(new Set(fills).size).toBeGreaterThan(3);
  await card.getByRole("button", { name: "Круговая", exact: true }).click();
  await expect(
    card.getByRole("button", { name: "Круговая", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    card.getByRole("img", { name: "Круговая диаграмма распределения" }),
  ).toBeVisible();
  await expect(card.locator(".pie-legend li")).toHaveCount(expected.length);
  for (const [name, count] of expected) {
    const row = card
      .locator(".pie-legend li")
      .filter({ has: page.getByText(name, { exact: true }) });
    await expect(row.locator("b")).toHaveText(count.toLocaleString("ru-RU"));
  }
  await chooseOption(
    page.getByRole("combobox", { name: "Направление", exact: true }),
    "intimate",
  );
  await expect(card.locator(".pie-legend li")).toHaveCount(1);
  await expect(card.locator(".pie-legend li")).toContainText("100%");
  await expect(card.locator(".pie-chart circle")).toHaveCount(1);
  await card.getByRole("button", { name: "Полосы", exact: true }).click();
  await expect(card.locator(".bar-row")).toHaveCount(1);
  const trend = page.locator('[data-anchor="operational-trend"]');
  await trend.getByRole("button", { name: "Столбцы", exact: true }).click();
  await expect(trend.locator("svg.chart rect").first()).toBeVisible();
  await expect(trend.locator("svg.chart polyline")).toHaveCount(0);
  await trend.getByRole("button", { name: "Линии", exact: true }).click();
  await expect(trend.locator("svg.chart polyline").first()).toBeVisible();
  await page.getByLabel("С даты", { exact: true }).fill("2027-01-01");
  await page.getByLabel("По дату", { exact: true }).fill("2027-01-31");
  await card.getByRole("button", { name: "Круговая", exact: true }).click();
  await expect(
    card.getByText("Нет данных для диаграммы", { exact: true }),
  ).toBeVisible();
});

test("UI kit calendar selects dates, navigates, validates input and restores focus", async ({
  page,
}) => {
  await page.goto("");
  const from = page.getByLabel("С даты", { exact: true });
  const trigger = page.getByRole("button", {
    name: "Открыть календарь: С даты",
    exact: true,
  });
  await trigger.click();
  const calendar = page.getByRole("dialog", {
    name: "Календарь: С даты",
    exact: true,
  });
  await expect(calendar).toBeVisible();
  await expect(calendar.locator(".rdp-caption_label")).toContainText(
    "декабрь 2025",
  );
  await expect(calendar.locator(".rdp-selected button")).toBeFocused();
  expect(
    await calendar.evaluate((el) => getComputedStyle(el).borderTopLeftRadius),
  ).toBe("32px");
  const rect = await calendar.boundingBox();
  expect(rect!.x).toBeGreaterThanOrEqual(0);
  expect(rect!.x + rect!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await calendar
    .getByRole("button", { name: "Следующий месяц", exact: true })
    .click();
  await expect(calendar.locator(".rdp-caption_label")).toContainText(
    "январь 2026",
  );
  await calendar.locator('[data-day="2026-01-15"] button').click();
  await expect(calendar).toHaveCount(0);
  await expect(from).toHaveValue("15.01.2026");
  await expect(trigger).toBeFocused();
  await expect(
    page.getByRole("combobox", { name: "Период", exact: true }),
  ).toHaveAttribute("data-value", "custom");
  await trigger.click();
  await expect(calendar.locator(".rdp-selected")).toHaveAttribute(
    "data-day",
    "2026-01-15",
  );
  await page.keyboard.press("Escape");
  await expect(calendar).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await from.fill("31.02.2026");
  await expect(from).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("alert")).toContainText("Укажите обе даты");
  await from.fill("28.02.2026");
  await expect(from).not.toHaveAttribute("aria-invalid", "true");
  await from.press("Alt+ArrowDown");
  await expect(calendar).toBeVisible();
  await expect(calendar.locator(".rdp-selected button")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(from).toHaveValue("01.03.2026");
  await trigger.click();
  await calendar.getByRole("button", { name: "Очистить", exact: true }).click();
  await expect(from).toHaveValue("");
  await expect(calendar).toHaveCount(0);
  await trigger.click();
  await calendar.getByRole("button", { name: "Сегодня", exact: true }).click();
  const today = await page.evaluate(() =>
    new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow" }).format(
      new Date(),
    ),
  );
  await expect(from).toHaveValue(today);
});

test("lead to operation conversion explains the cohort and respects filters", async ({
  page,
}) => {
  await page.goto("");
  const conversion = page.locator(".conversion");
  await expect(conversion.locator("strong")).toHaveText("14,2%");
  await expect(conversion.locator(".conversion-basis")).toHaveText(
    "204 из 1 436 лидов дошли до операции",
  );
  await conversion
    .getByRole("button", { name: "О показателе: Общая конверсия", exact: true })
    .click();
  await expect(page.getByRole("tooltip")).toContainText(
    "204 ÷ 1 436 × 100% = 14,2%",
  );
  await page.keyboard.press("Escape");
  await page.getByLabel("С даты", { exact: true }).fill("09.12.2026");
  await page.getByLabel("По дату", { exact: true }).fill("15.12.2026");
  await expect(conversion.locator("strong")).toHaveText("0%");
  await expect(conversion.locator(".conversion-basis")).toContainText("0 из");
  await page.getByLabel("С даты", { exact: true }).fill("01.01.2027");
  await page.getByLabel("По дату", { exact: true }).fill("31.01.2027");
  await expect(conversion.locator("strong")).toHaveText("—");
  await expect(conversion.locator(".conversion-basis")).toHaveText(
    "За выбранный период лидов нет",
  );
});

test("profile uses kit assets and its menu stays accessible at narrow and short sizes", async ({
  page,
}) => {
  await page.goto("");
  const profile = page.getByRole("button", { name: "Профиль", exact: true });
  expect(
    await page
      .locator(".sidebar")
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBe(80);
  expect(
    await profile.locator("img").evaluate((el) => ({
      width: el.getBoundingClientRect().width,
      height: el.getBoundingClientRect().height,
      loaded: (el as HTMLImageElement).naturalWidth > 0,
    })),
  ).toEqual({ width: 40, height: 40, loaded: true });
  await profile.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("dialog", { name: "Меню профиля" });
  await expect(menu).toBeVisible();
  for (const name of ["Уведомления", "Настройки", "Выйти"])
    await expect(
      menu.getByRole("button", { name, exact: true }),
    ).toBeDisabled();
  expect(
    await menu.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        inside:
          r.left >= 0 &&
          r.right <= innerWidth &&
          r.top >= 0 &&
          r.bottom <= innerHeight,
        radius: getComputedStyle(el).borderRadius,
      };
    }),
  ).toEqual({ inside: true, radius: "32px" });
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(profile).toBeFocused();
  await page
    .getByRole("button", { name: "Развернуть меню", exact: true })
    .click();
  await profile.click();
  await expect(menu).toBeVisible();
  const outside = page.getByRole("button", { name: "Закрыть меню", exact: true });
  if (await outside.isVisible()) {
    await outside.click({ position: { x: 8, y: 8 } });
  } else {
    await page.getByRole("button", { name: "Операционная", exact: true }).click();
  }
  await expect(menu).toHaveCount(0);
  await page.setViewportSize({
    width: page.viewportSize()!.width,
    height: 540,
  });
  await expect(profile).toBeInViewport();
  await page
    .locator('#main-navigation button[aria-current="page"]')
    .scrollIntoViewIfNeeded();
  await expect(profile).toBeInViewport();
  await profile.click();
  await expect(menu).toBeVisible();
  expect(
    await menu.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.left >= 0 &&
        r.right <= innerWidth &&
        r.top >= 0 &&
        r.bottom <= innerHeight
      );
    }),
  ).toBe(true);
});
