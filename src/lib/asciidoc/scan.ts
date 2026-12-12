// AsciiDoc の「記号を隠して見た目だけ表示する」ライブプレビュー用の簡易スキャナ。
// 対象は 見出し・太字・斜体・等幅・箇条書き・ソースブロック だけ(PoC の範囲)。
// DOM や CodeMirror に依存しない純粋な関数にして、試験しやすくしている。

export type SpanKind = "hide" | "bold" | "italic" | "mono" | "bullet" | "marker";

export type Span = {
  /** 行頭からの相対位置 */
  from: number;
  to: number;
  kind: SpanKind;
};

export type LineKind = "paragraph" | "heading" | "list" | "fence" | "code";

export type LineScan = {
  kind: LineKind;
  /** 見出しのレベル(1〜6)。見出し以外は 0 */
  level: number;
  spans: Span[];
};

export type ScanState = { fence: string | null };
export const initialState: ScanState = { fence: null };

const HEADING = /^(={1,6})(\s+)\S/;
const LIST = /^(\s*)(\*{1,5}|-|\.{1,5})(\s+)\S/;
const FENCE = /^(-{4,}|\.{4,}|={4,}|\+{4,})\s*$/;

// 括弧つきの太字(**x**)と、前後が単語でない場合の *x* を対象にする(AsciiDoc の constrained / unconstrained)。
const INLINE: { re: RegExp; kind: SpanKind; mark: number }[] = [
  { re: /\*\*([^*\n]+?)\*\*/g, kind: "bold", mark: 2 },
  { re: /(?<![\w*])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?![\w*])/g, kind: "bold", mark: 1 },
  { re: /__([^_\n]+?)__/g, kind: "italic", mark: 2 },
  { re: /(?<![\w_])_([^\s_](?:[^_\n]*[^\s_])?)_(?![\w_])/g, kind: "italic", mark: 1 },
  { re: /(?<![\w`])`([^`\n]+)`(?![\w`])/g, kind: "mono", mark: 1 },
];

export function scanLine(text: string, state: ScanState): { scan: LineScan; next: ScanState } {
  // ソースブロックの中
  if (state.fence !== null) {
    if (text.trim() === state.fence) {
      return { scan: { kind: "fence", level: 0, spans: [] }, next: { fence: null } };
    }
    return { scan: { kind: "code", level: 0, spans: [] }, next: state };
  }
  const f = FENCE.exec(text);
  if (f) return { scan: { kind: "fence", level: 0, spans: [] }, next: { fence: text.trim() } };

  const spans: Span[] = [];
  let kind: LineKind = "paragraph";
  let level = 0;
  let inlineStart = 0;

  const h = HEADING.exec(text);
  if (h) {
    kind = "heading";
    level = h[1].length;
    const markerEnd = h[1].length + h[2].length;
    spans.push({ from: 0, to: markerEnd, kind: "hide" });
    inlineStart = markerEnd;
  } else {
    const l = LIST.exec(text);
    if (l) {
      kind = "list";
      const from = l[1].length;
      const to = from + l[2].length + l[3].length;
      // 「*」「-」は黒丸に置き換え、「.」(番号つき)は記号のまま薄く表示する
      spans.push({ from, to, kind: l[2][0] === "." ? "marker" : "bullet" });
      inlineStart = to;
    }
  }

  const body = text.slice(inlineStart);
  for (const { re, kind: k, mark } of INLINE) {
    re.lastIndex = 0;
    for (let m = re.exec(body); m; m = re.exec(body)) {
      const start = inlineStart + m.index;
      const end = start + m[0].length;
      if (spans.some((s) => s.kind !== "hide" && s.from < end && start < s.to)) continue; // すでに装飾済みの範囲と重なる
      spans.push({ from: start, to: start + mark, kind: "hide" });
      spans.push({ from: start + mark, to: end - mark, kind: k });
      spans.push({ from: end - mark, to: end, kind: "hide" });
    }
  }
  return { scan: { kind, level, spans }, next: state };
}

export function scanDocument(lines: string[]): LineScan[] {
  let state = initialState;
  return lines.map((t) => {
    const { scan, next } = scanLine(t, state);
    state = next;
    return scan;
  });
}
