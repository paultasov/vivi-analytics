import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { unzipSync } from "fflate";
import {
  decodeCanvas,
  decodePath,
  escapeXml as esc,
  hex,
  id,
  round,
} from "./format.mjs";

const input = process.argv[2];
if (!input)
  throw new Error("Usage: npm run ui-kit:extract -- /path/to/UI-KIT.fig");
const source = await readFile(input);
const archive = unzipSync(source);
if (!archive["canvas.fig"]) throw new Error("canvas.fig is missing");
const { version, schema, message } = decodeCanvas(archive["canvas.fig"]);
const nodes = message.nodeChanges;
const byId = new Map(nodes.map((n) => [id(n.guid), n]));
const byKey = new Map(nodes.filter((n) => n.key).map((n) => [n.key, n]));
const children = new Map();
for (const n of nodes) {
  const key = id(n.parentIndex?.guid);
  if (!children.has(key)) children.set(key, []);
  children.get(key).push(n);
}
for (const list of children.values())
  list.sort((a, b) =>
    (a.parentIndex?.position || "") < (b.parentIndex?.position || "") ? -1 : 1,
  );
function ancestors(node) {
  const chain = [],
    seen = new Set();
  while (node && !seen.has(id(node.guid))) {
    chain.unshift(node);
    seen.add(id(node.guid));
    node = byId.get(id(node.parentIndex?.guid));
  }
  return chain;
}
const reference = (ref) =>
  ref?.guid ? byId.get(id(ref.guid)) : byKey.get(ref?.assetRef?.key);
function resolveVariable(node, modeId, seen = new Set()) {
  if (!node)
    return {
      resolved: false,
      reason: "Referenced variable is absent from file",
    };
  const key = `${id(node.guid)}@${modeId}`;
  if (seen.has(key)) return { resolved: false, reason: "Alias cycle" };
  seen = new Set(seen).add(key);
  const entries = node.variableDataValues?.entries || [];
  const entry = entries.find((e) => id(e.modeID) === modeId) || entries[0];
  const v = entry?.variableData?.value;
  if (!v) return { resolved: false, reason: "No value" };
  if (v.alias) {
    const target = reference(v.alias);
    if (!target)
      return {
        resolved: false,
        alias: v.alias,
        reason: "External alias is absent from file",
      };
    const collection = reference(target.variableSetID);
    const desired = nodes
      .find(
        (n) =>
          n.type === "VARIABLE_SET" &&
          n.variableSetModes?.some((m) => id(m.id) === modeId),
      )
      ?.variableSetModes?.find((m) => id(m.id) === modeId)?.name;
    const targetMode = collection?.variableSetModes?.find(
      (m) => m.name.toLowerCase() === desired?.toLowerCase(),
    )?.id;
    const result = resolveVariable(
      target,
      targetMode ? id(targetMode) : modeId,
      seen,
    );
    return { ...result, aliasId: id(target.guid) };
  }
  if (v.expressionValue?.expressionFunction === "COMPOSE_COLOR") {
    const args = v.expressionValue.expressionArguments || [];
    const baseValue = args[0]?.value;
    const base = baseValue?.alias
      ? resolveVariable(reference(baseValue.alias), modeId, seen)
      : baseValue?.colorValue
        ? { resolved: true, type: "color", value: hex(baseValue.colorValue) }
        : { resolved: false, reason: "Unsupported COMPOSE_COLOR base" };
    const alpha = args[1]?.value?.floatValue;
    if (!base.resolved) return base;
    if (
      base.type !== "color" ||
      !Number.isFinite(alpha) ||
      alpha < 0 ||
      alpha > 100
    )
      return { resolved: false, reason: "Invalid COMPOSE_COLOR arguments" };
    return { ...base, alpha: round(alpha / 100), expression: "COMPOSE_COLOR" };
  }
  if (v.colorValue)
    return {
      resolved: true,
      type: "color",
      value: hex(v.colorValue),
      alpha: round(v.colorValue.a ?? 1),
    };
  if ("floatValue" in v)
    return { resolved: true, type: "number", value: v.floatValue };
  if ("textValue" in v)
    return { resolved: true, type: "string", value: v.textValue };
  if ("boolValue" in v)
    return { resolved: true, type: "boolean", value: v.boolValue };
  return { resolved: false, reason: "Unsupported value type", raw: v };
}
const collections = nodes
  .filter((n) => n.type === "VARIABLE_SET")
  .map((n) => ({
    id: id(n.guid),
    name: n.name,
    key: n.key,
    modes: (n.variableSetModes || []).map((m) => ({
      id: id(m.id),
      name: m.name,
    })),
  }));
const variables = nodes
  .filter((n) => n.type === "VARIABLE")
  .map((n) => {
    const set = reference(n.variableSetID);
    return {
      id: id(n.guid),
      name: n.name,
      type: n.variableResolvedType,
      collectionId: id(set?.guid),
      collection: set?.name,
      modes: (n.variableDataValues?.entries || []).map((e) => ({
        id: id(e.modeID),
        name:
          set?.variableSetModes?.find((m) => id(m.id) === id(e.modeID))?.name ||
          id(e.modeID),
        raw: e.variableData.value,
        ...resolveVariable(n, id(e.modeID)),
      })),
    };
  });
const styles = nodes
  .filter((n) => n.styleType)
  .map((n) => ({
    id: id(n.guid),
    name: n.name,
    type: n.styleType,
    font: n.fontName,
    fontSize: n.fontSize,
    lineHeight: n.lineHeight,
    letterSpacing: n.letterSpacing,
    fills: n.fillPaints,
    effects: n.effects,
  }));
const allFonts = {};
for (const n of nodes)
  if (n.fontName?.family)
    allFonts[n.fontName.family] = (allFonts[n.fontName.family] || 0) + 1;
const extracted = ".temp/ui-kit-extracted";
await mkdir(`${extracted}/svg`, { recursive: true });
await mkdir(`${extracted}/images`, { recursive: true });
await mkdir("design", { recursive: true });
await writeFile(`${extracted}/raw.json`, JSON.stringify(message));
await writeFile(`${extracted}/schema.json`, JSON.stringify(schema));
const images = [];
for (const [name, bytes] of Object.entries(archive)) {
  if (!/^images\/[a-f0-9]+$/i.test(name)) continue;
  const b = Buffer.from(bytes);
  const extension = b
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? "png"
    : b[0] === 255 && b[1] === 216
      ? "jpg"
      : b.toString("ascii", 0, 4) === "RIFF"
        ? "webp"
        : "bin";
  const target = `images/${path.basename(name)}.${extension}`;
  await writeFile(`${extracted}/${target}`, bytes);
  images.push({ hash: path.basename(name), file: target, bytes: bytes.length });
}
if (archive["thumbnail.png"])
  await writeFile(`${extracted}/thumbnail.png`, archive["thumbnail.png"]);
const blob = (index) => message.blobs[index]?.bytes;
const warnings = [];
function geometry(n, kind, paint) {
  if (!paint || paint.visible === false) return "";
  if (paint.type !== "SOLID" || !paint.color) {
    warnings.push({
      nodeId: id(n.guid),
      reason: `Unsupported ${kind} paint ${paint.type}`,
    });
    return "";
  }
  const opacity = round((paint.opacity ?? 1) * (paint.color.a ?? 1));
  return (n[kind] || [])
    .map((g) => {
      const bytes = blob(g.commandsBlob);
      if (!bytes) throw new Error(`Missing geometry blob ${g.commandsBlob}`);
      return `<path d="${decodePath(bytes)}" fill="${hex(paint.color)}" fill-opacity="${opacity}" fill-rule="${g.windingRule === "ODD" ? "evenodd" : "nonzero"}"/>`;
    })
    .join("");
}
function render(n, root = false, seen = new Set()) {
  if (n.visible === false || n.opacity === 0) return "";
  if (seen.has(id(n.guid))) throw new Error("Recursive component reference");
  seen = new Set(seen).add(id(n.guid));
  const matrix = n.transform;
  const transform =
    root || !matrix
      ? ""
      : ` transform="matrix(${[matrix.m00, matrix.m10, matrix.m01, matrix.m11, matrix.m02, matrix.m12].map(round).join(" ")})"`;
  let body = "";
  for (const p of n.fillPaints || []) body += geometry(n, "fillGeometry", p);
  for (const p of n.strokePaints || [])
    body += geometry(n, "strokeGeometry", p);
  if (n.type === "TEXT") {
    const fills = (n.fillPaints || []).filter(
      (p) => p.visible !== false && p.type === "SOLID",
    );
    const paint = fills[0];
    const glyphs = n.derivedTextData?.glyphs;
    if (paint && glyphs?.length)
      body += glyphs
        .map(
          (g) =>
            `<path fill="${hex(paint.color)}" fill-opacity="${round((paint.opacity ?? 1) * (paint.color.a ?? 1))}" transform="translate(${round(g.position.x)} ${round(g.position.y)}) rotate(${round(((g.rotation ?? 0) * 180) / Math.PI)}) scale(${g.fontSize} ${-g.fontSize})" d="${decodePath(blob(g.commandsBlob))}"/>`,
        )
        .join("");
    else if (n.textData?.characters) {
      warnings.push({
        nodeId: id(n.guid),
        reason: "Text has no outline; font files are not embedded",
      });
      body += `<text fill="${paint ? hex(paint.color) : "#000"}" font-family="${esc(n.fontName?.family)}" font-size="${n.fontSize || 16}" y="${n.fontSize || 16}">${esc(n.textData.characters)}</text>`;
    }
  }
  if (
    n.isMask ||
    n.mask ||
    n.effects?.some((e) => e.visible !== false) ||
    n.clipsContent
  )
    warnings.push({
      nodeId: id(n.guid),
      reason: "Mask/clipping/effects may differ from Figma",
    });
  const kids = children.get(id(n.guid)) || [];
  if (kids.length) body += kids.map((c) => render(c, false, seen)).join("");
  else if (n.type === "INSTANCE" && n.symbolData?.symbolID) {
    const target = byId.get(id(n.symbolData.symbolID));
    if (target) {
      warnings.push({
        nodeId: id(n.guid),
        reason: "Instance master fallback; overrides may differ",
      });
      body += render(target, true, seen);
    } else
      warnings.push({ nodeId: id(n.guid), reason: "Instance master missing" });
  }
  return `<g${transform}${n.opacity !== undefined && n.opacity !== 1 ? ` opacity="${round(n.opacity)}"` : ""}>${body}</g>`;
}
const components = [];
for (const n of nodes.filter((n) => n.type === "SYMBOL")) {
  const chain = ancestors(n),
    page = chain.find((a) => a.type === "CANVAS");
  const nestedText = [];
  function collectText(x) {
    if (x.type === "TEXT")
      nestedText.push({
        id: id(x.guid),
        text: x.textData?.characters,
        font: x.fontName,
        size: x.fontSize,
        lineHeight: x.lineHeight,
      });
    for (const c of children.get(id(x.guid)) || []) collectText(c);
  }
  collectText(n);
  const component = {
    id: id(n.guid),
    name: n.name,
    page: page?.name,
    path: chain.map((a) => a.name),
    internal: page?.name === "Internal Only Canvas",
    size: n.size,
    radius: n.cornerRadius,
    padding: {
      left: n.stackHorizontalPadding,
      top: n.stackVerticalPadding,
      right: n.stackPaddingRight,
      bottom: n.stackPaddingBottom,
    },
    gap: n.stackSpacing,
    layout: n.stackMode,
    fills: n.fillPaints,
    strokes: n.strokePaints,
    text: nestedText,
  };
  if (!component.internal) {
    const start = warnings.length;
    try {
      const body = render(n, true);
      if (body.replace(/<\/?g[^>]*>/g, "").trim()) {
        component.svg = `svg/${id(n.guid).replace(":", "-")}.svg`;
        await writeFile(
          `${extracted}/${component.svg}`,
          `<svg xmlns="http://www.w3.org/2000/svg" width="${n.size.x}" height="${n.size.y}" viewBox="0 0 ${n.size.x} ${n.size.y}" role="img"><title>${esc(n.name)}</title>${body}</svg>\n`,
        );
      } else
        warnings.push({ nodeId: id(n.guid), reason: "No renderable geometry" });
    } catch (e) {
      warnings.push({ nodeId: id(n.guid), reason: e.message });
    }
    component.exportWarnings = warnings.slice(start);
  }
  components.push(component);
}
const pages = nodes
  .filter((n) => n.type === "CANVAS")
  .map((n) => ({ id: id(n.guid), name: n.name }));
const fontUsageByPage = {};
for (const n of nodes)
  if (n.fontName?.family) {
    const page = ancestors(n).find((x) => x.type === "CANVAS")?.name || "none";
    fontUsageByPage[page] ??= {};
    fontUsageByPage[page][n.fontName.family] =
      (fontUsageByPage[page][n.fontName.family] || 0) + 1;
  }
const report = {
  source: path.basename(input),
  sha256: createHash("sha256").update(source).digest("hex"),
  formatVersion: version,
  nodeCount: nodes.length,
  pages,
  collections,
  variables,
  styles,
  fonts: allFonts,
  fontUsageByPage,
  components,
  images,
  export: {
    svgCount: components.filter((c) => c.svg).length,
    warnings,
    limitations: [
      "SVG previews use decoded geometry; instance overrides, masks, gradients and effects may differ.",
      "Font names and outlines are extracted; installable font files are not embedded.",
      "Internal Only Canvas definitions are retained for references, not promoted as current UI components.",
    ],
  },
};
await writeFile("design/ui-kit.json", JSON.stringify(report, null, 2) + "\n");
const css = [
  "/* Generated by npm run ui-kit:extract. Collection IDs prevent name collisions. Not a product theme. */",
];
const slug = (s) =>
  s
    .replace(/[^a-zA-Z0-9-]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
for (const collection of collections)
  for (const mode of collection.modes) {
    const lines = variables
      .filter((v) => v.collectionId === collection.id)
      .flatMap((v) => {
        const m = v.modes.find((x) => x.id === mode.id);
        if (!m?.resolved) return [];
        const name = `--kit-${collection.id.replace(":", "-")}-${slug(v.name)}`;
        const value =
          m.type === "color"
            ? m.alpha === 1
              ? m.value
              : `rgb(${parseInt(m.value.slice(1, 3), 16)} ${parseInt(m.value.slice(3, 5), 16)} ${parseInt(m.value.slice(5, 7), 16)} / ${m.alpha})`
            : m.type === "string"
              ? JSON.stringify(m.value)
              : String(m.value);
        return [`  ${name}: ${value};`];
      });
    css.push(
      `/* ${collection.name} / ${mode.name} */\n[data-kit-${collection.id.replace(":", "-")}="${esc(mode.name)}"] {\n${lines.join("\n")}\n}`,
    );
  }
await writeFile(
  "src/shared/config/ui-kit.generated.css",
  css.join("\n\n") + "\n",
);
const gallery = components.filter((c) => c.svg);
const cards = gallery
  .map(
    (c) =>
      `<article data-search="${esc((c.page + " " + c.path.join(" / ")).toLowerCase())}" data-page="${esc(c.page)}"><div class="preview"><img loading="lazy" src="${c.svg}" alt="${esc(c.name)}"/></div><b>${esc(c.name)}</b><p>${esc(c.page)} · ${esc(c.id)} · ${c.size.x} × ${c.size.y}</p><small>${esc(c.path.slice(2, -1).join(" / "))}</small>${c.exportWarnings?.length ? '<p class="warning">Приблизительное превью — см. JSON</p>' : ""}</article>`,
  )
  .join("");
const colors = variables
  .filter((v) => v.type === "COLOR")
  .flatMap((v) =>
    v.modes
      .filter((m) => m.resolved)
      .map(
        (m) =>
          `<div class="swatch"><i style="background:${m.value};opacity:${m.alpha}"></i><b>${esc(v.name)}</b><small>${esc(v.collection)} / ${esc(m.name)} · ${m.value} · α ${m.alpha}</small></div>`,
      ),
  )
  .join("");
await writeFile(
  `${extracted}/index.html`,
  `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VIVI MED · Извлечённый UI kit</title><style>body{margin:0;padding:32px;background:#faf7f5;color:#1f1817;font:14px/1.5 Arial,sans-serif}h1{font-size:28px}input,select{padding:10px;border:1px solid #ccc;border-radius:8px}header{position:sticky;top:0;background:#faf7f5;padding:12px 0;z-index:2;display:flex;gap:12px;flex-wrap:wrap}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}article,.swatch{padding:16px;border:1px solid #e8dfd8;border-radius:12px;background:white;min-width:0}article b{word-break:break-word}p,small{font-size:11px;color:#777}.preview{min-height:90px;display:flex;align-items:center;justify-content:center;overflow:auto;background:repeating-conic-gradient(#f5f5f5 0% 25%,#fff 0% 50%) 0 0/16px 16px;margin-bottom:12px}img{max-width:100%;max-height:220px}article[data-page="Icons"] img{width:48px;height:48px}.warning{color:#a86f22}.swatch i{display:block;width:60px;height:40px;border:1px solid #eee;border-radius:7px}.swatch small{display:block}details{margin:24px 0}.notice{padding:12px;background:#fff2dd;border-radius:8px}</style><h1>VIVI MED · UI kit</h1><p>${esc(report.source)} · ${nodes.length} слоёв · ${variables.length} переменных · ${components.length} определений · ${gallery.length} SVG</p><div class="notice">Это офлайн-экспорт геометрии, а не рендер Figma. Маски, эффекты и overrides могут отличаться. Скрытые внутренние копии не включены в галерею.</div><details><summary>Палитра: все коллекции и режимы</summary><div class="grid">${colors}</div></details><header><input id="search" type="search" placeholder="Поиск компонентов" aria-label="Поиск компонентов"><select id="page" aria-label="Страница"><option value="">Все страницы</option>${[...new Set(gallery.map((c) => c.page))].map((p) => `<option>${esc(p)}</option>`).join("")}</select><span id="count"></span></header><div class="grid" id="components">${cards}</div><script>const cards=[...document.querySelectorAll('article')];function filter(){let n=0;cards.forEach(c=>{c.hidden=!(c.dataset.search.includes(document.querySelector('#search').value.toLowerCase())&&(!document.querySelector('#page').value||c.dataset.page===document.querySelector('#page').value));if(!c.hidden)n++});document.querySelector('#count').textContent=n+' компонентов'}document.querySelector('#search').oninput=filter;document.querySelector('#page').onchange=filter;filter();</script></html>`,
);
console.log(
  JSON.stringify(
    {
      nodes: nodes.length,
      collections: collections.length,
      variables: variables.length,
      components: components.length,
      currentUiKit: components.filter((c) => c.page === "UI kit").length,
      icons: components.filter((c) => c.page === "Icons").length,
      svg: gallery.length,
      images: images.length,
      unresolvedVariableValues: variables
        .flatMap((v) => v.modes)
        .filter((m) => !m.resolved).length,
      warnings: warnings.length,
      gallery: `${extracted}/index.html`,
    },
    null,
    2,
  ),
);
