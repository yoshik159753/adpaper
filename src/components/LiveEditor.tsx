"use client";

import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, drawSelection, keymap } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { useEffect, useRef } from "react";
import { asciidocLivePreview } from "@/lib/asciidoc/livePreview";

type Props = {
  value: string;
  onChange: (v: string) => void;
  livePreview: boolean;
  /** 日本語入力(IME)の確認用に、composition イベントを通知する */
  onCompositionEvent?: (name: string) => void;
};

export default function LiveEditor({ value, onChange, livePreview, onCompositionEvent }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const live = useRef(new Compartment());
  const cb = useRef({ onChange, onCompositionEvent });
  useEffect(() => {
    cb.current = { onChange, onCompositionEvent };
  });

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          drawSelection(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.lineWrapping,
          live.current.of(livePreview ? asciidocLivePreview() : []),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cb.current.onChange(u.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            compositionstart: () => void cb.current.onCompositionEvent?.("compositionstart"),
            compositionupdate: () => void cb.current.onCompositionEvent?.("compositionupdate"),
            compositionend: () => void cb.current.onCompositionEvent?.("compositionend"),
          }),
          EditorView.theme({
            "&": { fontSize: "16px" }, // 16px 未満だと iOS Safari が入力時に拡大する
            ".cm-content": { padding: "12px 0", lineHeight: "1.7" },
            "&.cm-focused": { outline: "none" },
          }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    view.current?.dispatch({ effects: live.current.reconfigure(livePreview ? asciidocLivePreview() : []) });
  }, [livePreview]);

  // 外から値が差し替えられたとき(ファイルを開いたときなど)だけ反映する
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={host} className="rounded-lg border bg-white p-3 dark:bg-neutral-900" />;
}
