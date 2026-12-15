import { describe, expect, it } from "vitest";
import {
  decodeCanvas,
  decodePath,
  escapeXml,
  hex,
} from "../scripts/ui-kit/format.mjs";
import { existsSync, readFileSync } from "node:fs";

interface KitExport {
  components: {
    id: string;
    page: string;
    internal: boolean;
    radius?: number;
    size: { x: number; y: number };
    text: { font: { family: string } }[];
  }[];
  variables: {
    id: string;
    modes: {
      name: string;
      value: unknown;
      resolved: boolean;
      alpha?: number;
    }[];
  }[];
}
// Full exports stay local; parser checks below also run in a clean checkout.
const exportPath = new URL("../design/ui-kit.json", import.meta.url);
const kit: KitExport | undefined = existsSync(exportPath)
  ? JSON.parse(readFileSync(exportPath, "utf8"))
  : undefined;

describe("offline Figma extraction", () => {
  it("decodes geometry including closed paths and cubic curves", () => {
    const bytes: number[] = [];
    const command = (opcode: number, values: number[]) => {
      bytes.push(opcode);
      for (const n of values) {
        const b = Buffer.alloc(4);
        b.writeFloatLE(n);
        bytes.push(...b);
      }
    };
    command(1, [2, 3]);
    command(2, [4, 5]);
    command(4, [1, 2, 3, 4, 5, 6]);
    command(0, []);
    expect(decodePath(bytes)).toBe("M2 3 L4 5 C1 2 3 4 5 6 Z");
    expect(decodePath([0, ...bytes])).toBe("M2 3 L4 5 C1 2 3 4 5 6 Z");
  });
  it("rejects truncated archives and unknown geometry", () => {
    expect(() => decodeCanvas(Buffer.from("not-a-fig-file"))).toThrow("header");
    expect(() => decodePath([255])).toThrow("opcode");
    expect(() => decodePath([1, 0])).toThrow("Truncated");
  });
  it("escapes layer names and converts precise colors", () => {
    expect(escapeXml('<script a="x">&')).toBe(
      "&lt;script a=&quot;x&quot;&gt;&amp;",
    );
    expect(hex({ r: 1, g: 92 / 255, b: 70 / 255 })).toBe("#ff5c46");
  });
  it.skipIf(!kit)(
    "keeps canonical components distinct from internal copies",
    () => {
      const button = kit!.components.find((c) => c.id === "52:203")!;
      expect(button.page).toBe("UI kit");
      expect(button.internal).toBe(false);
      expect(button.radius).toBe(999);
      expect(button.size).toEqual({ x: 84, y: 48 });
      expect(button.text[0].font.family).toBe("Manrope");
      expect(kit!.components.find((c) => c.id === "1928:6961")?.internal).toBe(
        true,
      );
    },
  );
  it.skipIf(!kit)(
    "preserves modes and alpha and resolves aliases and composed alpha",
    () => {
      const bg = kit!.variables.find((v) => v.id === "26:1345")!;
      expect(bg.modes.find((m) => m.name === "Light")?.value).toBe("#faf7f5");
      expect(bg.modes.find((m) => m.name === "Dark")?.value).not.toBe(
        "#faf7f5",
      );
      expect(
        kit!.variables
          .flatMap((v) => v.modes)
          .some(
            (m) => m.resolved && typeof m.alpha === "number" && m.alpha < 1,
          ),
      ).toBe(true);
      const unresolved = kit!.variables
        .flatMap((v) => v.modes)
        .filter((m) => !m.resolved);
      expect(unresolved).toEqual([]);
      expect(unresolved.every((m) => "reason" in m)).toBe(true);
    },
  );
});
