import {
  emptyCommentStore,
  type CommentDraft,
  type CommentStore,
  type PrototypeComment,
} from "./model";
import {
  isRecord,
  isCommentAnchor,
  isCommentDraft,
  isCommentStore,
  isTimestamp,
} from "./validation";
export const localCommentsKey = "vivi-review-comments-v2";
const legacyKey = "vivi-review-comments-v1";
export interface LocalCommentData {
  store: CommentStore;
  draft: CommentDraft | null;
  pendingDrafts: CommentDraft[];
}
const empty = (): LocalCommentData => ({
  store: emptyCommentStore(),
  draft: null,
  pendingDrafts: [],
});
function valid(value: unknown): value is LocalCommentData {
  return (
    isRecord(value) &&
    isCommentStore(value.store) &&
    (value.draft === null || isCommentDraft(value.draft)) &&
    Array.isArray(value.pendingDrafts) &&
    value.pendingDrafts.every(isCommentDraft)
  );
}
// Keep the v1 source untouched; flatten its surviving messages into separate comments.
export function migrateLegacyComments(value: unknown): LocalCommentData {
  if (
    !isRecord(value) ||
    !isRecord(value.store) ||
    value.store.version !== 1 ||
    !Array.isArray(value.store.threads) ||
    !Array.isArray(value.store.messages)
  )
    throw new Error("Invalid legacy comments");
  const comments: PrototypeComment[] = [];
  const pendingDrafts: CommentDraft[] = [];
  let number =
    value.store.threads.reduce(
      (max: number, thread: unknown) =>
        isRecord(thread) && Number.isSafeInteger(thread.number)
          ? Math.max(max, Number(thread.number))
          : max,
      0,
    ) + 1;
  for (const thread of value.store.threads) {
    if (
      !isRecord(thread) ||
      typeof thread.id !== "string" ||
      !isCommentAnchor(thread.anchor) ||
      !isTimestamp(thread.createdAt) ||
      !isTimestamp(thread.updatedAt) ||
      !Number.isSafeInteger(thread.number) ||
      Number(thread.number) < 1
    )
      throw new Error("Invalid legacy thread");
    if (thread.deletedAt) continue;
    const messages = value.store.messages.filter(
      (message: unknown): message is Record<string, unknown> =>
        isRecord(message) &&
        message.threadId === thread.id &&
        !message.deletedAt,
    );
    messages.forEach((message, index) => {
      if (
        typeof message.id !== "string" ||
        typeof message.text !== "string" ||
        !isTimestamp(message.createdAt) ||
        !isTimestamp(message.updatedAt)
      )
        throw new Error("Invalid legacy message");
      if (!message.text.trim()) return;
      comments.push({
        id:
          index === 0
            ? (thread.id as string)
            : `legacy-message:${thread.id}:${message.id}`,
        number: index === 0 ? Number(thread.number) : number++,
        anchor: structuredClone(thread.anchor) as PrototypeComment["anchor"],
        text: message.text,
        createdAt: message.createdAt,
        updatedAt: message.updatedAt,
      });
    });
    const reply = isRecord(value.replies) ? value.replies[thread.id] : null;
    if (typeof reply === "string" && reply.trim())
      pendingDrafts.push({
        anchor: structuredClone(thread.anchor),
        text: reply,
      });
  }
  const draft = isCommentDraft(value.draft)
    ? value.draft
    : (pendingDrafts.shift() ?? null);
  const data = {
    store: { version: 2 as const, comments },
    draft,
    pendingDrafts,
  };
  if (!valid(data)) throw new Error("Invalid migration");
  return data;
}
export function loadLocalComments(): {
  data: LocalCommentData;
  error: string | null;
} {
  let raw: string | null = null;
  let source = localCommentsKey;
  try {
    raw = localStorage.getItem(localCommentsKey);
    if (raw !== null) {
      const value: unknown = JSON.parse(raw);
      if (!valid(value)) throw new Error("Invalid local comments");
      return { data: value, error: null };
    }
    source = legacyKey;
    raw = localStorage.getItem(legacyKey);
    if (raw === null) return { data: empty(), error: null };
    const data = migrateLegacyComments(JSON.parse(raw));
    return { data, error: saveLocalComments(data) };
  } catch {
    if (raw) {
      try {
        localStorage.setItem(`${source}-recovery`, raw);
      } catch {
        /* Leave the original data untouched when storage is unavailable. */
      }
    }
    return {
      data: empty(),
      error:
        "Не удалось прочитать сохранённые комментарии. Проверьте доступ к хранилищу браузера.",
    };
  }
}
export function saveLocalComments(data: LocalCommentData): string | null {
  try {
    localStorage.setItem(localCommentsKey, JSON.stringify(data));
    return null;
  } catch {
    return "Не удалось сохранить комментарии в браузере. Выгрузите их в JSON, чтобы не потерять изменения.";
  }
}
