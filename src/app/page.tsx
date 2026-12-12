import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-xl p-4">
      <h1 className="text-2xl font-bold">adpaper</h1>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        Dropbox 上の AsciiDoc をブラウザから編集するアプリです。いまは PoC(リスクごとの調査)の段階です。
      </p>
      <ul className="mt-6 space-y-3">
        <li>
          <Link className="block rounded-lg border p-4 active:bg-neutral-100 dark:active:bg-neutral-800" href="/spikes/dropbox/">
            <span className="font-semibold">スパイク1: Dropbox 連携</span>
            <span className="block text-sm text-neutral-600 dark:text-neutral-400">
              PKCE ログイン、rev 付き保存と競合検知、トークン期限(最終利用から3日)
            </span>
          </Link>
        </li>
        <li>
          <Link className="block rounded-lg border p-4 active:bg-neutral-100 dark:active:bg-neutral-800" href="/spikes/editor/">
            <span className="font-semibold">スパイク2: ライブプレビュー</span>
            <span className="block text-sm text-neutral-600 dark:text-neutral-400">
              CodeMirror 6 で AsciiDoc の記号を隠す。スマホの日本語入力の確認用
            </span>
          </Link>
        </li>
      </ul>
    </main>
  );
}
