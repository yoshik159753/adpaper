import { describe, expect, it } from "vitest";
import { ASCIIDOC_EXT, headerSafeJson, isConflictBody } from "@/lib/dropbox/files";

describe("Dropbox Files", () => {
  it("非 ASCII のパスもヘッダーに入れられる形になる", () => {
    const h = headerSafeJson({ path: "/メモ/設計.adoc" });
    expect(h).toMatch(/^[\x20-\x7e]*$/);
    expect(JSON.parse(h).path).toBe("/メモ/設計.adoc");
  });
  it("競合エラーを判定する(想定する形)", () => {
    expect(isConflictBody({ error: { ".tag": "path", reason: { ".tag": "conflict", conflict: { ".tag": "file" } } } })).toBe(true);
    expect(isConflictBody({ error: { ".tag": "path", reason: { ".tag": "malformed_path" } } })).toBe(false);
    expect(isConflictBody({})).toBe(false);
  });
  it("AsciiDoc の拡張子", () => {
    for (const n of ["a.adoc", "b.ASCIIDOC", "c.asc"]) expect(ASCIIDOC_EXT.test(n)).toBe(true);
    expect(ASCIIDOC_EXT.test("d.md")).toBe(false);
  });
});
