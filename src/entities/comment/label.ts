import type { CommentAnchor } from "./model";

const filterTitles: Record<string, string> = {
  "filter:period": "Период",
  "filter:from": "С даты",
  "filter:to": "По дату",
  "filter:clinic": "Клиника",
  "filter:city": "Город",
  "filter:manager": "Менеджер",
  "filter:direction": "Направление",
  "filter:operation-type": "Тип операции",
};

export function commentAnchorLabel(
  anchor: Pick<CommentAnchor, "elementId" | "label">,
) {
  const label = anchor.label.replace(/\s+/g, " ").trim();
  const title = filterTitles[anchor.elementId];
  if (!title || !label.startsWith(title)) return label;
  const value = label.slice(title.length).replace(/^[\s·:]+/, "");
  return value ? `${title} · ${value}` : title;
}
