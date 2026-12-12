"use client";

import { useState } from "react";
import Link from "next/link";
import LiveEditor from "@/components/LiveEditor";

const SAMPLE = `= ライブプレビューの確認

== 日本語を入力してみる

この行に *太字* と _斜体_ と \`等幅\` があります。ここを タップすると記号が見えます。

* 箇条書きの項目 1
* 箇条書きの項目 2
** 入れ子の項目

. 番号つきの項目
. 次の項目

----
const code = "ソースブロックの中は装飾しません";
----
`;

export default function EditorSpike() {
  const [text, setText] = useState(SAMPLE);
  const [live, setLive] = useState(true);
  const [events, setEvents] = useState<Record<string, number>>({});

  return (
    <main className="mx-auto max-w-2xl space-y-3 p-4">
      <Link href="/" className="text-sm underline">
        ← 戻る
      </Link>
      <h1 className="text-xl font-bold">スパイク2: ライブプレビュー</h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        スマホ(iOS Safari / Android Chrome)で日本語を入力して、文字が壊れたりカーソルが飛んだりしないか確かめるための画面です。
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} className="size-5" />
        ライブプレビュー(記号を隠す)
      </label>
      <LiveEditor
        value={text}
        onChange={setText}
        livePreview={live}
        onCompositionEvent={(n) => setEvents((e) => ({ ...e, [n]: (e[n] ?? 0) + 1 }))}
      />
      <details className="text-sm" open>
        <summary className="cursor-pointer font-semibold">入力イベントの回数(確認用)</summary>
        <pre className="mt-2 rounded bg-neutral-100 p-2 dark:bg-neutral-800">{JSON.stringify(events, null, 2)}</pre>
      </details>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">現在のソース</summary>
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded bg-neutral-100 p-2 dark:bg-neutral-800">{text}</pre>
      </details>
    </main>
  );
}
