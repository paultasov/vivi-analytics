import { inflateRawSync, zstdDecompressSync } from "node:zlib";
import { compileSchema, decodeBinarySchema } from "kiwi-schema";

export const id = (guid) => (guid ? `${guid.sessionID}:${guid.localID}` : null);
export const round = (n) => Math.round(n * 10000) / 10000;
export const hex = (color) =>
  `#${["r", "g", "b"]
    .map((k) =>
      Math.round(Math.max(0, Math.min(1, color[k])) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
export const escapeXml = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );
export function decodeCanvas(bytes) {
  const canvas = Buffer.from(bytes);
  if (canvas.length < 20 || canvas.toString("utf8", 0, 8) !== "fig-kiwi")
    throw new Error("Unsupported Figma canvas header");
  const chunks = [];
  for (let offset = 12; offset < canvas.length;) {
    if (offset + 4 > canvas.length)
      throw new Error("Truncated Figma chunk header");
    const length = canvas.readUInt32LE(offset);
    offset += 4;
    if (length < 4 || offset + length > canvas.length)
      throw new Error("Truncated Figma chunk");
    chunks.push(canvas.subarray(offset, offset + length));
    offset += length;
  }
  if (chunks.length < 2) throw new Error("Figma schema or message is missing");
  const unpack = (chunk) =>
    chunk.readUInt32LE(0) === 0xfd2fb528
      ? zstdDecompressSync(chunk)
      : inflateRawSync(chunk);
  const schema = decodeBinarySchema(unpack(chunks[0]));
  return {
    version: canvas.readUInt32LE(8),
    schema,
    message: compileSchema(schema).decodeMessage(unpack(chunks[1])),
  };
}
export function decodePath(bytes) {
  const b = Buffer.from(bytes);
  const result = [];
  const commands = {
    0: ["Z", 0],
    1: ["M", 2],
    2: ["L", 2],
    3: ["Q", 4],
    4: ["C", 6],
  };
  for (let offset = 0; offset < b.length;) {
    const entry = commands[b[offset++]];
    if (!entry) throw new Error(`Unknown path opcode at ${offset - 1}`);
    const [letter, count] = entry;
    if (offset + count * 4 > b.length) throw new Error("Truncated geometry");
    const params = [];
    for (let i = 0; i < count; i++, offset += 4) {
      const n = b.readFloatLE(offset);
      if (!Number.isFinite(n))
        throw new Error("Non-finite geometry coordinate");
      params.push(round(n));
    }
    result.push(letter + params.join(" "));
  }
  while (result[0] === "Z") result.shift();
  return result.join(" ");
}
