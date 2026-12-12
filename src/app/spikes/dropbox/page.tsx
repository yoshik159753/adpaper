"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { appKey, finishLogin, getAccessToken, logout, startLogin } from "@/lib/dropbox/auth";
import { ASCIIDOC_EXT, downloadFile, listFolder, saveOverwrite, saveWithRev, type Entry } from "@/lib/dropbox/files";
import { expiresAt, SESSION_TTL_MS, type StoredSession } from "@/lib/dropbox/session";
import { clearDraft, loadDraft, loadSession, saveDraft, saveSession } from "@/lib/dropbox/store";

const redirectUri = () => `${window.location.origin}/spikes/dropbox/`;
const fmt = (t: number) => new Date(t).toLocaleString("ja-JP");

export default function DropboxSpike() {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [folder, setFolder] = useState("/");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [path, setPath] = useState<string | null>(null);
  const [rev, setRev] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [conflict, setConflict] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const handled = useRef(false);

  const say = useCallback((m: string) => setLog((l) => [`${new Date().toLocaleTimeString("ja-JP")} ${m}`, ...l].slice(0, 40)), []);
  const key = appKey();

  const refreshSession = useCallback(async () => setSession((await loadSession()) ?? null), []);

  // ログイン後に戻ってきたときの処理(一度だけ)
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const q = new URLSearchParams(window.location.search);
    const code = q.get("code");
    const state = q.get("state");
    const err = q.get("error_description") ?? q.get("error");
    (async () => {
      if (err) say(`ログインに失敗: ${err}`);
      else if (code && state) {
        try {
          await finishLogin(redirectUri(), code, state);
          say("ログインしました。リフレッシュトークンを保存しました。");
        } catch (e) {
          say(`ログインの完了に失敗: ${(e as Error).message}`);
        }
      }
      if (code || err) window.history.replaceState(null, "", window.location.pathname);
      await refreshSession();
    })();
  }, [refreshSession, say]);

  /** 操作のたびにアクセストークンを取得する(期限の確認と延長もここで行う)。 */
  async function withToken<T>(fn: (token: string) => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    try {
      const r = await getAccessToken();
      if (r.status === "expired") say("期限切れです。Dropbox 側で取り消し、保存したトークンを消しました(下書きは残しています)。");
      if (r.status !== "ok") {
        if (r.status === "none") say("ログインしていません。");
        await refreshSession();
        return undefined;
      }
      await refreshSession();
      return await fn(r.accessToken);
    } catch (e) {
      say(`エラー: ${(e as Error).message}`);
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  const openFolder = (p: string) =>
    withToken(async (t) => {
      const list = await listFolder(t, p);
      setFolder(p);
      setEntries(list);
      say(`${p} を開きました(${list.length} 件)`);
    });

  const openFile = (e: Entry) =>
    withToken(async (t) => {
      const f = await downloadFile(t, e.path);
      setPath(e.path);
      setRev(f.rev);
      setConflict(false);
      const draft = await loadDraft(e.path);
      if (draft && draft.content !== f.content) {
        setText(draft.content);
        say(`${e.name} を開きました。保存していない下書きが残っていたので、下書きを表示しています(rev ${f.rev})`);
      } else {
        setText(f.content);
        say(`${e.name} を開きました(rev ${f.rev})`);
      }
    });

  const save = () =>
    withToken(async (t) => {
      if (!path || !rev) return;
      await saveDraft(path, { content: text, baseRev: rev, savedAt: Date.now() });
      const r = await saveWithRev(t, path, rev, text);
      if (r.ok) {
        setRev(r.rev);
        setConflict(false);
        await clearDraft(path);
        say(`保存しました(新しい rev ${r.rev})`);
      } else {
        setConflict(true);
        say("競合しました: 開いたあとに Dropbox 側で更新されています。");
      }
    });

  const overwrite = () =>
    withToken(async (t) => {
      if (!path) return;
      const r = await saveOverwrite(t, path, text);
      if (r.ok) {
        setRev(r.rev);
        setConflict(false);
        await clearDraft(path);
        say(`上書きしました(新しい rev ${r.rev})`);
      }
    });

  const reload = () => {
    const e = entries.find((x) => x.path === path);
    if (e) void openFile(e);
  };

  async function simulateAge(days: number) {
    const s = await loadSession();
    if (!s) return say("ログインしていません。");
    await saveSession({ ...s, lastUsedAt: Date.now() - days * 24 * 60 * 60 * 1000 });
    await refreshSession();
    say(`最終利用を ${days} 日前に書き換えました(期限切れの動作確認用)`);
  }

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Link href="/" className="text-sm underline">
        ← 戻る
      </Link>
      <h1 className="text-xl font-bold">スパイク1: Dropbox 連携</h1>

      {!key && (
        <div className="rounded-lg border border-amber-500 bg-amber-50 p-3 text-sm text-neutral-900">
          App key が未設定です。README の手順で Dropbox App を作り、環境変数 <code>NEXT_PUBLIC_DROPBOX_APP_KEY</code> を設定してください。
        </div>
      )}

      <section className="space-y-2 rounded-lg border p-3 text-sm">
        <div>
          状態: <b>{session ? "ログイン中" : "未ログイン"}</b>
        </div>
        {session && (
          <div className="text-neutral-600 dark:text-neutral-400">
            最終利用 {fmt(session.lastUsedAt)} / 期限 {fmt(expiresAt(session))}(最終利用から {SESSION_TTL_MS / 86400000} 日)
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {!session ? (
            <button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={!key} onClick={() => startLogin(redirectUri())}>
              Dropbox でログイン
            </button>
          ) : (
            <>
              <button className="rounded border px-4 py-2" disabled={busy} onClick={() => openFolder(folder)}>
                フォルダを開く
              </button>
              <button className="rounded border px-4 py-2" disabled={busy} onClick={() => logout().then(refreshSession).then(() => say("ログアウトしました(Dropbox 側でも取り消しを試みました)"))}>
                ログアウト
              </button>
              <button className="rounded border px-4 py-2" onClick={() => simulateAge(2)}>
                最終利用を2日前に
              </button>
              <button className="rounded border px-4 py-2" onClick={() => simulateAge(4)}>
                最終利用を4日前に(期限切れ)
              </button>
            </>
          )}
        </div>
      </section>

      {session && (
        <section className="space-y-2">
          <div className="flex gap-2">
            <input className="min-w-0 flex-1 rounded border px-3 py-2 text-base dark:bg-neutral-900" value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="フォルダのパス" />
            <button className="rounded border px-4 py-2" disabled={busy} onClick={() => openFolder(folder)}>
              開く
            </button>
          </div>
          <ul className="divide-y rounded-lg border">
            {entries
              .filter((e) => e.tag === "folder" || ASCIIDOC_EXT.test(e.name))
              .map((e) => (
                <li key={e.path}>
                  <button className="w-full px-3 py-3 text-left active:bg-neutral-100 dark:active:bg-neutral-800" onClick={() => (e.tag === "folder" ? openFolder(e.path) : openFile(e))}>
                    {e.tag === "folder" ? "📁" : "📄"} {e.name}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {path && (
        <section className="space-y-2">
          <div className="text-sm">
            {path} <span className="text-neutral-500">(rev {rev})</span>
          </div>
          <textarea className="h-64 w-full rounded border p-3 font-mono text-base dark:bg-neutral-900" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy} onClick={save}>
              保存(rev つき)
            </button>
          </div>
          {conflict && (
            <div className="space-y-2 rounded-lg border border-red-500 p-3 text-sm">
              <p>Dropbox 側でこのファイルが更新されています。どうしますか?</p>
              <div className="flex flex-wrap gap-2">
                <button className="rounded bg-red-600 px-4 py-2 text-white" onClick={overwrite}>
                  それでも上書き
                </button>
                <button className="rounded border px-4 py-2" onClick={reload}>
                  再読み込み(下書きは残る)
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold">ログ</h2>
        <ul className="mt-1 space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
          {log.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
