import type { Extension, Range } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate, WidgetType } from "@codemirror/view";
import { scanDocument } from "./scan";

class BulletWidget extends WidgetType {
  toDOM() {
    const el = document.createElement("span");
    el.className = "adoc-bullet";
    el.textContent = "• ";
    return el;
  }
  eq() {
    return true;
  }
}

const hide = Decoration.replace({});
const bullet = Decoration.replace({ widget: new BulletWidget() });
const marks = {
  bold: Decoration.mark({ class: "adoc-bold" }),
  italic: Decoration.mark({ class: "adoc-italic" }),
  mono: Decoration.mark({ class: "adoc-mono" }),
  marker: Decoration.mark({ class: "adoc-marker" }),
};

function build(view: EditorView): DecorationSet {
  const { state } = view;
  const lines: string[] = [];
  for (let i = 1; i <= state.doc.lines; i++) lines.push(state.doc.line(i).text);
  const scans = scanDocument(lines);

  // 選択範囲が触れている行は、ソースをそのまま見せる
  const active = new Set<number>();
  for (const r of state.selection.ranges) {
    const a = state.doc.lineAt(r.from).number;
    const b = state.doc.lineAt(r.to).number;
    for (let n = a; n <= b; n++) active.add(n);
  }

  const items: Range<Decoration>[] = [];
  scans.forEach((scan, idx) => {
    const line = state.doc.line(idx + 1);
    const cls =
      scan.kind === "heading" ? `adoc-line adoc-h${scan.level}` : scan.kind === "list" ? "adoc-line adoc-li" : scan.kind === "code" || scan.kind === "fence" ? "adoc-line adoc-code" : "";
    if (cls) items.push(Decoration.line({ class: cls }).range(line.from));
    const showSource = active.has(line.number);
    for (const s of scan.spans) {
      const from = line.from + s.from;
      const to = line.from + s.to;
      if (s.kind === "hide") {
        if (!showSource) items.push(hide.range(from, to));
      } else if (s.kind === "bullet") {
        if (!showSource) items.push(bullet.range(from, to));
      } else {
        // 装飾(太字など)は編集中の行でも付けたまま。記号だけ見せる
        items.push(marks[s.kind].range(from, to));
      }
    }
  });
  return Decoration.set(items, true); // true: 位置順に並べ替える
}

const plugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = build(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.selectionSet) this.decorations = build(u.view);
    }
  },
  { decorations: (v) => v.decorations },
);

const theme = EditorView.baseTheme({
  ".adoc-h1": { fontSize: "1.6em", fontWeight: "700" },
  ".adoc-h2": { fontSize: "1.35em", fontWeight: "700" },
  ".adoc-h3": { fontSize: "1.15em", fontWeight: "700" },
  ".adoc-h4, .adoc-h5, .adoc-h6": { fontWeight: "700" },
  ".adoc-bold": { fontWeight: "700" },
  ".adoc-italic": { fontStyle: "italic" },
  ".adoc-mono": { fontFamily: "ui-monospace, Menlo, monospace", background: "rgba(127,127,127,.18)", borderRadius: "3px", padding: "0 2px" },
  ".adoc-marker": { opacity: "0.55" },
  ".adoc-bullet": { opacity: "0.7" },
  ".adoc-code": { fontFamily: "ui-monospace, Menlo, monospace", background: "rgba(127,127,127,.12)", fontSize: "0.92em" },
});

/** AsciiDoc のライブプレビュー(記号を隠す装飾)。 */
export function asciidocLivePreview(): Extension {
  return [plugin, theme];
}
