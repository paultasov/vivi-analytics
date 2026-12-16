import { expect, test, type Locator, type Page } from "@playwright/test";
async function choose(page: Page, name: string, value: string) {
  await page.getByRole("combobox", { name, exact: true }).click();
  await page
    .getByRole("listbox")
    .locator(`[role="option"][data-value=${JSON.stringify(value)}]`)
    .click();
}
async function unlock(page: Page) {
  await page.getByLabel("PIN", { exact: true }).fill("123");
  await page
    .getByRole("button", { name: "Открыть финансы", exact: true })
    .click();
}
async function clickHelp(scope: Locator, name: string) {
  await scope
    .getByRole("button", { name: `О показателе: ${name}`, exact: true })
    .click();
}

test("stable filters, short period list, exact dates and understandable funnel formulas", async ({
  page,
}) => {
  await page.goto("");
  const reset = page.getByRole("button", { name: "Сбросить", exact: true });
  await reset.hover();
  expect(
    await reset.evaluate((el) => getComputedStyle(el).borderTopWidth),
  ).toBe("0px");
  const before = await page.locator(".filter-grid").boundingBox();
  const fieldsBefore = await page
    .locator(".filter-grid > label")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().width));
  await choose(page, "Направление", "lipo-abdomino-bodylift");
  expect(await page.locator(".filter-grid").boundingBox()).toEqual(before);
  expect(
    await page
      .locator(".filter-grid > label")
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getBoundingClientRect().width),
      ),
  ).toEqual(fieldsBefore);
  await reset.click();
  await page.getByRole("combobox", { name: "Период", exact: true }).click();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(6);
  await page.keyboard.press("Escape");
  await expect(page.locator(".content-intro")).toContainText(
    "01.12.2024–30.11.2025",
  );
  const funnel = page.locator('[data-anchor="operational-funnel"]');
  await clickHelp(funnel, "Воронка пациентов");
  await expect(page.getByRole("tooltip")).toContainText(
    "1 000 ÷ 1 436 × 100% = 69,6%",
  );
  await expect(page.getByRole("tooltip")).toContainText(
    "процент справа — переход с предыдущего этапа",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".conversion > svg")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(
    /когорт|методика ожидает согласования|Organic|Follow-up/,
  );
});

test("patient search runs before pagination and return restores the clinical block and mode", async ({
  page,
}) => {
  await page.goto("");
  await page
    .getByRole("button", { name: "Новые лиды за период", exact: true })
    .click();
  const search = page.getByRole("searchbox", { name: "Поиск по имени или ID" });
  await expect(page.locator("tbody tr:visible")).toHaveCount(20);
  await page
    .getByRole("spinbutton", { name: "Номер страницы", exact: true })
    .fill("3");
  await page.getByRole("button", { name: "Перейти", exact: true }).click();
  await expect(
    page.getByRole("spinbutton", { name: "Номер страницы", exact: true }),
  ).toHaveValue("3");
  const patient = await page.locator("tbody tr:visible td").first().innerText();
  const id = patient.match(/PID-\d+/)![0];
  await search.fill(id);
  await expect(page.locator("tbody tr:visible")).toHaveCount(1);
  await expect(page.locator("tbody tr:visible")).toContainText(id);
  await expect(page.getByText("Organic", { exact: true })).toHaveCount(0);
  await search.fill("неттакогопациента");
  await expect(
    page.getByText("По вашему запросу ничего не найдено"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Назад к аналитике" }).click();
  const clinical = page.locator('[data-anchor="clinical-quality"]');
  await clinical
    .getByRole("button", { name: "За всю историю", exact: true })
    .click();
  const open = clinical.getByRole("button", {
    name: "Список недовольных пациентов",
  });
  await open.scrollIntoViewIfNeeded();
  const originY = await page.evaluate(() => window.scrollY);
  await open.click();
  await page
    .getByRole("button", { name: "Открыть", exact: true })
    .first()
    .click();
  const drawer = page.getByRole("dialog", { name: "Случай пациента" });
  await expect(
    drawer.getByText("Причина недовольства", { exact: true }),
  ).toBeVisible();
  await expect(
    drawer.getByRole("heading", { name: "Сопровождение пациента" }),
  ).toBeVisible();
  await expect(drawer).toContainText(
    "Зафиксировано недовольство пациента результатом",
  );
  await drawer.getByRole("button", { name: "Закрыть", exact: true }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.getByRole("button", { name: "Назад к аналитике" }).click();
  await expect(
    clinical.getByRole("button", { name: "За всю историю", exact: true }),
  ).toHaveClass("active");
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(originY, 0);
  await expect(open).toBeFocused();
});

test("marketing source shortcut really changes the table and formula follows filters", async ({
  page,
}) => {
  await page.goto("");
  await page
    .getByRole("button", { name: "Маркетинговая", exact: true })
    .click();
  const card = page.locator('[data-anchor="marketing-channels"]');
  await expect(card.locator("tbody tr")).toHaveCount(10);
  await card
    .getByRole("button", { name: "Только рекомендации", exact: true })
    .click();
  await expect(card.locator("tbody tr")).toHaveCount(1);
  await expect(
    page.getByRole("combobox", { name: "Источник", exact: true }),
  ).toHaveAttribute("data-value", "Рекомендации");
  await card
    .getByRole("button", { name: "Показать все каналы", exact: true })
    .click();
  await expect(card.locator("tbody tr")).toHaveCount(10);
  await choose(page, "Источник", "Рекомендации");
  await choose(page, "Город", "Дубай");
  await expect(page.locator(".content-intro")).toContainText(
    "Дубай · Рекомендации",
  );
  await clickHelp(page.locator(".metrics"), "Лид → консультация");
  await expect(page.getByRole("tooltip")).toContainText(
    "17 ÷ 35 × 100% = 48,6%",
  );
});

test("daily charts can zoom, pan and expose readable values with pointer and keyboard", async ({
  page,
}) => {
  await page.goto("");
  const card = page.locator('[data-anchor="operational-trend"]');
  await card.getByRole("button", { name: "Дни", exact: true }).click();
  await expect(
    card.locator(".chart-series").first().locator("circle"),
  ).toHaveCount(30);
  await expect(card.locator(".report-caption")).toContainText(
    "01.12.2025–30.11.2026",
  );
  const end = card.getByRole("slider", {
    name: "Конец видимого интервала",
    exact: true,
  });
  await end.focus();
  await end.press("ArrowLeft");
  await expect(
    card.locator(".chart-series").first().locator("circle"),
  ).toHaveCount(29);
  await card.getByRole("button", { name: "14 дней", exact: true }).click();
  await expect(
    card.locator(".chart-series").first().locator("circle"),
  ).toHaveCount(14);
  const dateBefore = await card.locator(".chart-window-caption").innerText();
  await card.getByRole("button", { name: "← Раньше", exact: true }).click();
  await expect(card.locator(".chart-window-caption")).not.toHaveText(
    dateBefore,
  );
  const svg = card.locator("svg.chart");
  await svg.focus();
  await svg.press("Home");
  await expect(page.locator(".chart-tooltip")).toContainText("Лиды");
  const tooltipBefore = await page.locator(".chart-tooltip > b").innerText();
  await svg.press("ArrowRight");
  await expect(page.locator(".chart-tooltip > b")).not.toHaveText(
    tooltipBefore,
  );
  await svg.press("Escape");
  await expect(page.locator(".chart-tooltip")).toHaveCount(0);
  await svg.hover({ position: { x: 100, y: 80 } });
  await expect(page.locator(".chart-tooltip")).toBeVisible();
  await card.getByRole("button", { name: "Весь период", exact: true }).click();
  await expect(
    card.locator(".chart-series").first().locator("circle"),
  ).toHaveCount(365);
});

test("financial access returns to team, corrections show units and comparison shows actual dates", async ({
  page,
}) => {
  await page.goto("");
  await page.getByRole("button", { name: "Команда", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Ввести PIN для просмотра выручки",
      exact: true,
    })
    .first()
    .click();
  await expect(page.getByLabel("PIN", { exact: true })).toBeVisible();
  await unlock(page);
  await expect(
    page.getByRole("heading", { name: "Менеджеры", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Ввести PIN для просмотра выручки",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Финансовая", exact: true }).click();
  const chart = page.locator('[data-anchor="finance-trend"]');
  await chart
    .getByRole("checkbox", {
      name: "Сравнить с 01.12.2024–30.11.2025",
      exact: true,
    })
    .check();
  const plot = chart.locator("svg.chart");
  await plot.scrollIntoViewIfNeeded();
  await plot.press("Home");
  await expect(page.locator(".chart-tooltip")).toContainText(
    "Сравнение: 01.12.2024–31.12.2024",
  );
  await expect(page.locator(".chart-tooltip")).toContainText("RUB");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: /Открыть услугу/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Расчёт услуги" });
  await expect(
    dialog.getByText("Все суммы ниже", { exact: false }),
  ).toBeVisible();
  await expect(
    dialog.getByLabel(/Аренда операционной, [A-Z]{3}/),
  ).toBeVisible();
  await expect(
    dialog.getByLabel(/Причина корректировки — обязательно/),
  ).toHaveAttribute("required", "");
  await expect(
    dialog.getByRole("button", { name: "Сохранить корректировку" }),
  ).toBeDisabled();
});

test("finance notice, required reason badge and channel search are clear", async ({
  page,
}) => {
  await page.goto("");
  await page.getByRole("button", { name: "Финансовая", exact: true }).click();
  await expect(
    page.getByText(
      "После 3 минут бездействия доступ автоматически блокируется.",
      { exact: false },
    ),
  ).toBeVisible();
  await unlock(page);
  await page
    .getByRole("button", { name: /Открыть услугу/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Расчёт услуги" });
  await expect(dialog.locator(".required-field-badge")).toHaveText(
    "Обязательно",
  );
  await expect(dialog.locator(".required-field-badge")).toBeVisible();
  await expect(
    dialog.getByLabel("Причина корректировки — обязательно", { exact: true }),
  ).toHaveAttribute("required", "");
  await expect(
    dialog.getByRole("button", { name: "Сохранить корректировку" }),
  ).toBeDisabled();
  await dialog
    .getByLabel("Причина корректировки — обязательно", { exact: true })
    .fill("Уточнена стоимость расходных материалов");
  await expect(
    dialog.getByRole("button", { name: "Сохранить корректировку" }),
  ).toBeEnabled();
  await dialog.getByRole("button", { name: "Закрыть", exact: true }).click();
  await page
    .getByRole("button", { name: "Маркетинговая", exact: true })
    .click();
  const card = page.locator('[data-anchor="marketing-channels"]');
  const search = card.getByRole("searchbox", {
    name: "Поиск по источнику",
    exact: true,
  });
  await search.fill("  gOoGle  ");
  await expect(card.locator("tbody tr")).toHaveCount(1);
  await expect(card.locator("tbody tr")).toContainText("Google");
  await card
    .getByRole("button", { name: "Только рекомендации", exact: true })
    .click();
  await expect(search).toHaveValue("");
  await expect(card.locator("tbody tr")).toHaveCount(1);
  await expect(card.locator("tbody tr")).toContainText("Рекомендации");
  await search.fill("несуществующийисточник");
  await expect(
    card.getByText("По вашему запросу ничего не найдено"),
  ).toBeVisible();
  await card
    .getByRole("button", { name: "Очистить поиск", exact: true })
    .click();
  await expect(card.locator("tbody tr")).toHaveCount(1);
  for (const tab of [
    "Операционная",
    "Финансовая",
    "Маркетинговая",
    "Команда",
  ]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(
      /\bAI\b|\bИИ\b|OpenAI|ChatGPT|нейросет|прототип|когорт|Follow-up|Organic|Ads|методика ожидает согласования/i,
    );
  }
});
