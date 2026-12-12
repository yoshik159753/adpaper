import { describe, expect, it } from "vitest";
import { scanDocument, scanLine, initialState } from "@/lib/asciidoc/scan";

const one = (t: string) => scanLine(t, initialState).scan;
const text = (t: string, from: number, to: number) => t.slice(from, to);

describe("AsciiDoc ライブプレビューのスキャナ", () => {
  it("見出しの記号を隠す", () => {
    const s = one("== 日本語の見出し");
    expect(s.kind).toBe("heading");
    expect(s.level).toBe(2);
    expect(s.spans).toEqual([{ from: 0, to: 3, kind: "hide" }]);
  });
  it("= の直後に空白がなければ見出しにしない", () => {
    expect(one("==見出しでない").kind).toBe("paragraph");
  });
  it("*太字* と _斜体_ と `等幅`", () => {
    const t = "a *太字* b _斜体_ c `code`";
    const s = one(t);
    const by = (k: string) => s.spans.filter((x) => x.kind === k).map((x) => text(t, x.from, x.to));
    expect(by("bold")).toEqual(["太字"]);
    expect(by("italic")).toEqual(["斜体"]);
    expect(by("mono")).toEqual(["code"]);
    expect(by("hide")).toEqual(["*", "*", "_", "_", "`", "`"]);
  });
  it("単語の途中のアンダースコアは斜体にしない", () => {
    expect(one("snake_case_name").spans).toEqual([]);
  });
  it("箇条書きと番号つきリスト", () => {
    const a = one("** 入れ子");
    expect(a.kind).toBe("list");
    expect(a.spans[0]).toEqual({ from: 0, to: 3, kind: "bullet" });
    expect(one(". 番号").spans[0].kind).toBe("marker");
  });
  it("ソースブロックの中は装飾しない", () => {
    const r = scanDocument(["----", "*not bold*", "== not heading", "----", "*bold*"]);
    expect(r.map((x) => x.kind)).toEqual(["fence", "code", "code", "fence", "paragraph"]);
    expect(r[1].spans).toEqual([]);
    expect(r[4].spans.some((s) => s.kind === "bold")).toBe(true);
  });
});
