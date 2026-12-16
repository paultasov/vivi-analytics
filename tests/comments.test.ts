import { describe, it, expect, vi, afterEach } from "vitest";
import {
  applyCommentCommand,
  commentAnchorLabel,
  emptyCommentStore,
  exportComments,
  parseCommentFile,
  replaceComments,
  migrateLegacyComments,
  loadLocalComments,
  saveLocalComments,
  localCommentsKey,
  type CommentAnchor,
  type CommentCommand,
} from "../src/entities/comment";
const anchor: CommentAnchor = {
  projectId: "vivi-analytics",
  versionId: "phase-2",
  screenId: "analytics:operational:overview",
  elementId: "operational-funnel",
  containerId: null,
  label: "Воронка",
  x: 0.3,
  y: 0.5,
  context: {
    screenId: "analytics:operational:overview",
    values: { tab: "operational" },
    scopes: {},
  },
};
const create: CommentCommand = {
  type: "create",
  id: "comment-1",
  at: "2026-12-16T10:00:00Z",
  anchor,
  text: "Уточнить формулу",
};
afterEach(() => vi.unstubAllGlobals());
describe("standalone comments and file transfer", () => {
  it("creates, edits and deletes without a text length cap or extra discussion state", () => {
    let state = applyCommentCommand(emptyCommentStore(), create);
    expect(applyCommentCommand(state, create)).toBe(state);
    const original = structuredClone(state);
    const long = "Подробный комментарий. ".repeat(1500);
    state = applyCommentCommand(state, {
      type: "edit",
      id: create.id,
      at: "2026-12-16T10:01:00Z",
      text: long,
    });
    expect(state.comments[0].text).toBe(long.trim());
    expect(original.comments[0].text).toBe("Уточнить формулу");
    expect(state.comments[0].anchor).toEqual(anchor);
    expect(state).not.toHaveProperty("threads");
    expect(state.comments[0]).not.toHaveProperty("status");
    expect(
      applyCommentCommand(state, { ...create, id: "other", text: "  " }),
    ).toBe(state);
    state = applyCommentCommand(state, { type: "delete", id: create.id });
    expect(state.comments).toEqual([]);
  });
  it("exports and imports full text and exact anchors without drafts", () => {
    const state = applyCommentCommand(emptyCommentStore(), {
      ...create,
      text: "x".repeat(25000),
    });
    const file = parseCommentFile(exportComments(state));
    expect(file.comments).toEqual(state.comments);
    expect(file.projectId).toBe("vivi-analytics");
    expect(file).not.toHaveProperty("draft");
    expect(file).not.toHaveProperty("authorId");
  });
  it("replaces the full list with the file snapshot, including an empty snapshot", () => {
    const state = applyCommentCommand(emptyCommentStore(), create);
    const changed = { ...state.comments[0], text: "Из файла" };
    const another = {
      ...state.comments[0],
      id: "second",
      number: 2,
      text: "Другой комментарий",
    };
    const result = replaceComments([changed, another]);
    expect(result.comments).toEqual([changed, another]);
    expect(replaceComments([changed, another])).toEqual(result);
    expect(replaceComments([another]).comments).toEqual([another]);
    expect(replaceComments([])).toEqual(emptyCommentStore());
    result.comments[0].anchor.context.values.tab = "team";
    expect(changed.anchor.context.values.tab).toBe("operational");
    expect(state.comments[0].text).toBe("Уточнить формулу");
  });
  it("rejects broken, foreign, invalid-anchor and duplicate-ID files before import", () => {
    const state = applyCommentCommand(emptyCommentStore(), create);
    const file = JSON.parse(exportComments(state));
    expect(() => parseCommentFile("{broken")).toThrow("JSON");
    expect(() =>
      parseCommentFile(JSON.stringify({ ...file, version: 99 })),
    ).toThrow("формат");
    expect(() =>
      parseCommentFile(JSON.stringify({ ...file, projectId: "other" })),
    ).toThrow("другому проекту");
    expect(() =>
      parseCommentFile(
        JSON.stringify({
          ...file,
          comments: [{ ...file.comments[0], anchor: { ...anchor, x: 2 } }],
        }),
      ),
    ).toThrow("привязки");
    expect(() =>
      parseCommentFile(
        JSON.stringify({
          ...file,
          comments: [file.comments[0], file.comments[0]],
        }),
      ),
    ).toThrow("идентификаторы");
    expect(() =>
      parseCommentFile(
        JSON.stringify({
          ...file,
          comments: [file.comments[0], { ...file.comments[0], id: "second" }],
        }),
      ),
    ).toThrow("номера");
    expect(state.comments).toHaveLength(1);
  });
  it("migrates active legacy messages into comments and retains pending reply text as a draft", () => {
    const time = create.at;
    const legacy = {
      store: {
        version: 1,
        threads: [
          {
            id: "t1",
            number: 1,
            anchor,
            status: "resolved",
            createdAt: time,
            updatedAt: time,
            deletedAt: null,
          },
        ],
        messages: [
          {
            id: "m1",
            threadId: "t1",
            text: "Старый комментарий",
            createdAt: time,
            updatedAt: time,
            deletedAt: null,
          },
          {
            id: "m2",
            threadId: "t1",
            text: "Старый ответ",
            createdAt: time,
            updatedAt: time,
            deletedAt: null,
          },
          {
            id: "m3",
            threadId: "t1",
            text: "Удалённый ответ",
            createdAt: time,
            updatedAt: time,
            deletedAt: time,
          },
        ],
        events: [],
      },
      draft: null,
      replies: { t1: "Несохранённый ответ" },
    };
    const data = migrateLegacyComments(legacy);
    expect(data.store.comments.map((comment) => comment.text)).toEqual([
      "Старый комментарий",
      "Старый ответ",
    ]);
    expect(data.store.comments.every((comment) => !("status" in comment))).toBe(
      true,
    );
    expect(data.draft).toEqual({ anchor, text: "Несохранённый ответ" });
    const values = new Map<string, string>([
      ["vivi-review-comments-v1", JSON.stringify(legacy)],
    ]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    expect(loadLocalComments().data).toEqual(data);
    expect(values.get("vivi-review-comments-v1")).toBe(JSON.stringify(legacy));
    expect(values.has(localCommentsKey)).toBe(true);
    expect(loadLocalComments().data.store.comments).toHaveLength(2);
  });
  it("preserves local state and handles unavailable or corrupt storage", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    const data = {
      store: applyCommentCommand(emptyCommentStore(), create),
      draft: { anchor, text: "Черновик" },
      pendingDrafts: [],
    };
    expect(saveLocalComments(data)).toBeNull();
    expect(loadLocalComments()).toEqual({ data, error: null });
    values.set(localCommentsKey, "{broken");
    expect(loadLocalComments().error).toBeTruthy();
    expect(values.get(`${localCommentsKey}-recovery`)).toBe("{broken");
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("Denied");
      },
      setItem: () => {
        throw new Error("Quota");
      },
    });
    expect(loadLocalComments().data.store.comments).toHaveLength(0);
    expect(saveLocalComments(data)).toContain("JSON");
  });
});

it.each([
  ["filter:period", "Период12 месяцев", "Период · 12 месяцев"],
  ["filter:from", "С даты01.12.2025", "С даты · 01.12.2025"],
  ["filter:to", "По дату30.11.2026", "По дату · 30.11.2026"],
  ["filter:clinic", "КлиникаВсе", "Клиника · Все"],
  ["filter:city", "ГородМосква", "Город · Москва"],
  ["filter:manager", "МенеджерВсе", "Менеджер · Все"],
  [
    "filter:direction",
    "НаправлениеВсе направления",
    "Направление · Все направления",
  ],
  ["filter:operation-type", "Тип операцииВсе типы", "Тип операции · Все типы"],
  ["filter:city", "Город · Москва", "Город · Москва"],
  ["filter:city", "Город", "Город"],
  ["card:example", "Выручка за период", "Выручка за период"],
])(
  "разделяет название и значение привязки %s",
  (elementId, label, expected) => {
    expect(commentAnchorLabel({ elementId, label })).toBe(expected);
  },
);
