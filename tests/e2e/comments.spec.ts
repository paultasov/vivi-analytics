import { readFile } from "node:fs/promises";
import { test, expect, type Page, type Locator } from "@playwright/test";
const panel = (page: Page) => page.locator("#review-panel");
async function place(page: Page, target: Locator, text: string) {
  await page
    .getByRole("button", { name: "Оставить комментарий", exact: true })
    .click();
  await target.click();
  await expect(panel(page)).toBeVisible();
  await panel(page)
    .getByLabel("Текст нового комментария", { exact: true })
    .fill(text);
  await panel(page)
    .getByRole("button", { name: "Сохранить комментарий", exact: true })
    .click();
  await expect(panel(page).locator(".review-message-text").first()).toHaveText(
    text,
  );
}
async function closePanel(page: Page) {
  await panel(page)
    .getByRole("button", { name: "Закрыть комментарии", exact: true })
    .click();
}
async function choose(page: Page, label: string, value: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page
    .getByRole("listbox")
    .locator(`[data-value=${JSON.stringify(value)}][role="option"]`)
    .click();
}

test("comments are standalone, unlimited in length, editable and removable", async ({
  page,
}) => {
  await page.goto("");
  const longText = "Длинный комментарий. ".repeat(600).trim();
  await place(
    page,
    page.getByRole("button", { name: "Новые лиды за период", exact: true }),
    longText,
  );
  await expect(
    page.getByRole("button", { name: "Назад к аналитике" }),
  ).toHaveCount(0);
  await expect(panel(page).getByLabel("Текст ответа")).toHaveCount(0);
  await expect(
    panel(page).getByRole("button", { name: /Выполнено|История|Повторно/ }),
  ).toHaveCount(0);
  await panel(page)
    .getByRole("button", { name: "Редактировать комментарий", exact: true })
    .click();
  const editor = panel(page).getByLabel("Редактировать текст комментария");
  await expect(editor).not.toHaveAttribute("maxlength");
  await editor.fill("Исправленный комментарий");
  await panel(page)
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
  await expect(panel(page).locator(".review-message-text")).toHaveText(
    "Исправленный комментарий",
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await panel(page).locator(".review-comment-row").click();
  await expect(panel(page).locator(".review-message-text")).toHaveText(
    "Исправленный комментарий",
  );
  await panel(page)
    .getByRole("button", { name: "Удалить комментарий", exact: true })
    .click();
  await panel(page)
    .locator(".review-confirm")
    .getByRole("button", { name: "Удалить", exact: true })
    .click();
  await expect(
    panel(page).getByRole("heading", {
      name: "Комментариев пока нет",
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await expect(panel(page).locator(".review-comment-row")).toHaveCount(0);
});

test("comments return to the saved screen, filters and chart window, and pins follow resize and scroll", async ({
  page,
}) => {
  await page.goto("");
  const chart = page.locator('[data-anchor="operational-trend"]');
  await chart.getByRole("button", { name: "Дни", exact: true }).click();
  await chart.getByRole("button", { name: "14 дней", exact: true }).click();
  await chart.getByRole("button", { name: "← Раньше", exact: true }).click();
  await chart.getByRole("button", { name: "Столбцы", exact: true }).click();
  const savedCaption = await chart.locator(".chart-window-caption").innerText();
  await place(page, chart.locator("svg.chart"), "Проверить этот интервал");
  await closePanel(page);
  await chart.getByRole("button", { name: "Месяцы", exact: true }).click();
  await page
    .getByRole("button", { name: "Маркетинговая", exact: true })
    .click();
  await choose(page, "Город", "Дубай");
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await panel(page)
    .getByRole("button", { name: "К списку", exact: true })
    .click();
  await panel(page).locator(".review-comment-row").click();
  await expect(
    page.getByRole("combobox", { name: "Город", exact: true }),
  ).toHaveAttribute("data-value", "");
  await expect(
    chart.getByRole("button", { name: "Дни", exact: true }),
  ).toHaveClass("active");
  await expect(chart.locator(".chart-window-caption")).toHaveText(savedCaption);
  await expect(
    chart.getByRole("button", { name: "Столбцы", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page).getByRole("status")).toContainText("Место");
  await closePanel(page);
  await chart.locator("svg.chart").scrollIntoViewIfNeeded();
  await expect(
    page.getByRole("button", { name: "Открыть комментарий 1", exact: true }),
  ).toBeVisible();
  const verifyPin = async () => {
    const stored = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("vivi-review-comments-v2")!).store
          .comments[0].anchor,
    );
    const element = await chart.locator("svg.chart").boundingBox();
    const pin = await page
      .getByRole("button", { name: "Открыть комментарий 1", exact: true })
      .evaluate((el) => ({
        x: parseFloat((el as HTMLElement).style.left),
        y: parseFloat((el as HTMLElement).style.top),
      }));
    expect(
      Math.abs(pin.x - (element!.x + element!.width * stored.x)),
    ).toBeLessThan(2);
    expect(
      Math.abs(pin.y - (element!.y + element!.height * stored.y)),
    ).toBeLessThan(2);
  };
  await verifyPin();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({
    width: viewport.width > 1000 ? 1200 : 430,
    height: viewport.height,
  });
  await chart.locator("svg.chart").scrollIntoViewIfNeeded();
  await expect
    .poll(async () =>
      page
        .getByRole("button", { name: "Открыть комментарий 1", exact: true })
        .count(),
    )
    .toBe(1);
  await verifyPin();
});

test("a table comment restores the same patient row and page", async ({
  page,
}) => {
  await page.goto("");
  await page
    .getByRole("button", { name: "Новые лиды за период", exact: true })
    .click();
  await page
    .getByRole("spinbutton", { name: "Номер страницы", exact: true })
    .fill("3");
  await page.getByRole("button", { name: "Перейти", exact: true }).click();
  const cell = page.locator("tbody tr:visible td").first();
  const patient = await cell.innerText();
  await place(page, cell, "Проверить строку пациента");
  await closePanel(page);
  await page
    .getByRole("button", { name: "Назад к аналитике", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await panel(page)
    .getByRole("button", { name: "К списку", exact: true })
    .click();
  await panel(page).locator(".review-comment-row").click();
  await expect(
    page.getByRole("spinbutton", { name: "Номер страницы", exact: true }),
  ).toHaveValue("3");
  await expect(page.locator("tbody tr:visible td").first()).toHaveText(patient);
  await expect(panel(page).getByRole("status")).toContainText("Место");
});

test("drafts survive reload, placement can be cancelled and missing anchors keep their discussion", async ({
  page,
}) => {
  await page.goto("");
  await page
    .getByRole("button", { name: "Оставить комментарий", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Оставить комментарий", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  if (await panel(page).isVisible()) await closePanel(page);
  await page
    .getByRole("button", { name: "Оставить комментарий", exact: true })
    .click();
  await page.locator('[data-anchor="operational-funnel"] h2').click();
  await panel(page)
    .getByLabel("Текст нового комментария")
    .fill("Черновик замечания");
  await page.reload();
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await expect(panel(page).getByLabel("Текст нового комментария")).toHaveValue(
    "Черновик замечания",
  );
  await panel(page)
    .getByRole("button", { name: "Сохранить комментарий", exact: true })
    .click();
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("vivi-review-comments-v2")!);
    data.store.comments[0].anchor.elementId = "removed-element";
    localStorage.setItem("vivi-review-comments-v2", JSON.stringify(data));
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await panel(page).locator(".review-comment-row").click();
  await expect(panel(page).getByRole("status")).toContainText("не найдено");
  await expect(panel(page).locator(".review-message-text")).toHaveText(
    "Черновик замечания",
  );
});

test("comments can be placed inside a patient drawer without closing it", async ({
  page,
}) => {
  await page.goto("");
  await page
    .getByRole("button", { name: "Список недовольных пациентов", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Открыть", exact: true })
    .first()
    .click();
  const drawer = page.getByRole("dialog", {
    name: "Случай пациента",
    exact: true,
  });
  await place(page, drawer.locator(".case-reason"), "Причину сделать заметнее");
  await expect(drawer).toBeVisible();
  await panel(page)
    .getByRole("button", { name: "Редактировать комментарий", exact: true })
    .click();
  await panel(page)
    .getByLabel("Редактировать текст комментария")
    .fill("Новая формулировка");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(drawer).toBeVisible();
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await expect(
    panel(page).getByLabel("Редактировать текст комментария"),
  ).toHaveValue("Новая формулировка");
});

test("returning to a financial comment still requires the finance PIN", async ({
  page,
}) => {
  await page.goto("");
  await page.getByRole("button", { name: "Финансовая", exact: true }).click();
  await page.getByLabel("PIN", { exact: true }).fill("123");
  await page
    .getByRole("button", { name: "Открыть финансы", exact: true })
    .click();
  await page
    .getByRole("button", { name: /Открыть услугу/ })
    .first()
    .click();
  await place(
    page,
    page
      .getByRole("dialog", { name: "Расчёт услуги" })
      .locator('[data-comment-anchor="expense:0"]'),
    "Пояснить аренду",
  );
  await closePanel(page);
  await page
    .getByRole("dialog", { name: "Расчёт услуги" })
    .getByRole("button", { name: "Закрыть", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Заблокировать финансы", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await panel(page)
    .getByRole("button", { name: "К списку", exact: true })
    .click();
  await panel(page).locator(".review-comment-row").click();
  await expect(page.getByRole("dialog", { name: "Расчёт услуги" })).toHaveCount(
    0,
  );
  await expect(panel(page).getByRole("status")).toContainText("PIN");
  await closePanel(page);
  await expect(page.getByLabel("PIN", { exact: true })).toBeVisible();
  await page.getByLabel("PIN", { exact: true }).fill("123");
  await page
    .getByRole("button", { name: "Открыть финансы", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Расчёт услуги" }),
  ).toBeVisible();
});

test("keyboard placement and submit work without activating the underlying control", async ({
  page,
}) => {
  await page.goto("");
  await page.locator("main").focus();
  await page.keyboard.press("c");
  await page.getByRole("combobox", { name: "Роль", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(
    panel(page).getByLabel("Текст нового комментария"),
  ).toBeFocused();
  await panel(page)
    .getByLabel("Текст нового комментария")
    .fill("Комментарий с клавиатуры");
  await panel(page)
    .getByLabel("Текст нового комментария")
    .press("Control+Enter");
  await expect(panel(page).locator(".review-message-text")).toHaveText(
    "Комментарий с клавиатуры",
  );
});

test("JSON import replaces the full list, restores anchors and accepts an empty snapshot", async ({
  page,
  browser,
}) => {
  await page.goto("");
  await place(
    page,
    page.locator('[data-anchor="operational-funnel"] h2'),
    "Комментарий для передачи",
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    panel(page)
      .getByRole("button", { name: "Выгрузить JSON", exact: true })
      .click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^vivi-comments-.*\.json$/);
  const raw = await readFile((await download.path())!, "utf8");
  const exported = JSON.parse(raw);
  expect(exported.format).toBe("vivi-comments");
  expect(exported.comments).toHaveLength(1);
  expect(exported.comments[0].anchor.elementId).toBe("operational-funnel");
  const receiverContext = await browser.newContext({
    viewport: page.viewportSize()!,
  });
  const receiver = await receiverContext.newPage();
  try {
    await receiver.goto(page.url());
    await receiver
      .getByRole("button", { name: "Комментарии к макету", exact: true })
      .click();
    await expect(panel(receiver).locator(".review-comment-row")).toHaveCount(0);
    await closePanel(receiver);
    await place(
      receiver,
      receiver.locator('[data-anchor="operational-funnel"] h2'),
      "Старый локальный комментарий",
    );
    await closePanel(receiver);
    await receiver
      .getByRole("button", { name: "Оставить комментарий", exact: true })
      .click();
    await receiver.locator('[data-anchor="operational-funnel"] h2').click();
    await panel(receiver)
      .getByLabel("Текст нового комментария")
      .fill("Старый черновик");
    const upload = async () => {
      await panel(receiver)
        .getByLabel("Файл комментариев JSON")
        .setInputFiles({
          name: "comments.json",
          mimeType: "application/json",
          buffer: Buffer.from(raw),
        });
      await expect(
        panel(receiver).locator(".review-import-preview"),
      ).toBeVisible();
    };
    await upload();
    await panel(receiver)
      .locator(".review-import-preview")
      .getByRole("button", { name: "Отмена", exact: true })
      .click();
    await expect(
      panel(receiver).getByLabel("Текст нового комментария"),
    ).toHaveValue("Старый черновик");
    expect(
      await receiver.evaluate(
        () =>
          JSON.parse(localStorage.getItem("vivi-review-comments-v2")!).store
            .comments[0].text,
      ),
    ).toBe("Старый локальный комментарий");
    await upload();
    await panel(receiver)
      .locator(".review-import-preview")
      .getByRole("button", { name: "Импортировать", exact: true })
      .click();
    await expect(panel(receiver).locator(".review-comment-row")).toHaveCount(1);
    const stored = await receiver.evaluate(
      () =>
        JSON.parse(localStorage.getItem("vivi-review-comments-v2")!).store
          .comments[0],
    );
    expect(stored.anchor).toEqual(exported.comments[0].anchor);
    expect(
      await receiver.evaluate(() => {
        const data = JSON.parse(
          localStorage.getItem("vivi-review-comments-v2")!,
        );
        return { draft: data.draft, pendingDrafts: data.pendingDrafts };
      }),
    ).toEqual({ draft: null, pendingDrafts: [] });
    await panel(receiver).locator(".review-comment-row").click();
    await expect(
      panel(receiver).locator(".review-location-message"),
    ).toContainText("Место");
    await expect(panel(receiver).locator(".review-message-text")).toHaveText(
      "Комментарий для передачи",
    );
    await panel(receiver)
      .getByRole("button", { name: "Редактировать комментарий", exact: true })
      .click();
    await panel(receiver)
      .getByLabel("Редактировать текст комментария")
      .fill("Локальная правка получателя");
    await panel(receiver)
      .getByRole("button", { name: "Сохранить", exact: true })
      .click();
    await upload();
    await expect(panel(receiver).getByRole("checkbox")).toHaveCount(0);
    await expect(
      panel(receiver).locator(".review-import-preview"),
    ).toContainText("Текущие комментарии и черновики будут удалены");

    await panel(receiver)
      .locator(".review-import-preview")
      .getByRole("button", { name: "Импортировать", exact: true })
      .click();
    await expect(panel(receiver).locator(".review-comment-row")).toContainText(
      "Комментарий для передачи",
    );
    await upload();
    await panel(receiver)
      .locator(".review-import-preview")
      .getByRole("button", { name: "Импортировать", exact: true })
      .click();
    await expect(panel(receiver).locator(".review-comment-row")).toHaveCount(1);
    await receiver.reload();
    await receiver
      .getByRole("button", { name: "Комментарии к макету", exact: true })
      .click();
    await expect(panel(receiver).locator(".review-comment-row")).toHaveCount(1);
    await panel(receiver)
      .getByLabel("Файл комментариев JSON")
      .setInputFiles({
        name: "empty.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({ ...exported, comments: [] })),
      });
    await panel(receiver)
      .locator(".review-import-preview")
      .getByRole("button", { name: "Импортировать", exact: true })
      .click();
    await expect(panel(receiver).locator(".review-comment-row")).toHaveCount(0);
    await receiver.reload();
    await receiver
      .getByRole("button", { name: "Комментарии к макету", exact: true })
      .click();
    await expect(panel(receiver).locator(".review-comment-row")).toHaveCount(0);
  } finally {
    await receiverContext.close();
  }
});

test("invalid JSON files do not alter existing comments", async ({ page }) => {
  await page.goto("");
  await place(
    page,
    page.locator('[data-anchor="operational-funnel"] h2'),
    "Сохранённый комментарий",
  );
  const original = await page.evaluate(() =>
    localStorage.getItem("vivi-review-comments-v2"),
  );
  const input = panel(page).getByLabel("Файл комментариев JSON");
  await input.setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("{broken"),
  });
  await expect(panel(page).getByRole("alert")).toContainText("JSON");
  const foreign = {
    format: "vivi-comments",
    version: 2,
    projectId: "other",
    exportedAt: new Date().toISOString(),
    comments: [],
  };
  await input.setInputFiles({
    name: "foreign.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(foreign)),
  });
  await expect(panel(page).getByRole("alert")).toContainText("другому проекту");
  expect(
    await page.evaluate(() => localStorage.getItem("vivi-review-comments-v2")),
  ).toBe(original);
  await expect(panel(page).locator(".review-message-text")).toHaveText(
    "Сохранённый комментарий",
  );
});

test("a comment in the profile menu reopens that menu and keeps its anchor", async ({
  page,
}) => {
  await page.goto("");
  const profile = page.getByRole("button", { name: "Профиль", exact: true });
  await profile.click();
  const menu = page.getByRole("dialog", { name: "Меню профиля" });
  await place(
    page,
    menu.locator(".profile-menu-divider"),
    "Проверить меню профиля",
  );
  await closePanel(page);
  await profile.click();
  await expect(menu).toHaveCount(0);
  await page
    .getByRole("button", { name: "Комментарии к макету", exact: true })
    .click();
  await panel(page)
    .getByRole("button", { name: "К списку", exact: true })
    .click();
  await panel(page).locator(".review-comment-row").click();
  await expect(menu).toBeVisible();
  await expect(panel(page).locator(".review-location-message")).toContainText(
    "Место",
  );
  await closePanel(page);
  await expect(
    page.getByRole("button", { name: "Открыть комментарий 1", exact: true }),
  ).toBeVisible();
});

test("closing the comments panel keeps a draft on the same analytics tab", async ({ page }) => {
  await page.goto("");
  const teamTab = page
    .getByRole("navigation", { name: "Разделы аналитики" })
    .getByRole("button", { name: "Команда", exact: true });
  await teamTab.click();
  const before = await teamTab.boundingBox();
  await page.getByRole("button", { name: "Оставить комментарий", exact: true }).click();
  await teamTab.click();
  await expect(panel(page)).toBeVisible();
  expect(await teamTab.boundingBox()).toEqual(before);
  const pin = page.getByRole("button", { name: "Место нового комментария", exact: true });
  const coordinates = () => pin.evaluate((element) => {
    const { left, top } = (element as HTMLElement).style;
    return { left, top };
  });
  const opened = await coordinates();
  await closePanel(page);
  await expect(pin).toBeVisible();
  expect(await coordinates()).toEqual(opened);
  expect(await teamTab.boundingBox()).toEqual(before);
});
