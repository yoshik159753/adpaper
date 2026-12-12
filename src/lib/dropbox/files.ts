// Dropbox Files API(ブラウザから直接)。アクセストークンは呼び出し側がメモリ上で持つ。

const API = "https://api.dropboxapi.com/2";
const CONTENT = "https://content.dropboxapi.com/2";

export type Entry = { tag: "file" | "folder"; name: string; path: string; rev?: string };

/** Dropbox-API-Arg ヘッダーは ASCII のみ許されるため、非 ASCII は \uXXXX にする。 */
export function headerSafeJson(value: unknown): string {
  return JSON.stringify(value).replace(/[\u007f-￿]/g, (c) => "\\u" + ("0000" + c.charCodeAt(0).toString(16)).slice(-4));
}

export const ASCIIDOC_EXT = /\.(adoc|asciidoc|asc)$/i;

async function rpc<T>(token: string, endpoint: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}/${endpoint}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${endpoint} ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

type RawEntry = { ".tag": string; name: string; path_display: string; rev?: string };

export async function listFolder(token: string, path: string): Promise<Entry[]> {
  const out: Entry[] = [];
  let r = await rpc<{ entries: RawEntry[]; cursor: string; has_more: boolean }>(token, "files/list_folder", {
    path: path === "/" ? "" : path,
  });
  for (;;) {
    for (const e of r.entries) {
      if (e[".tag"] === "folder") out.push({ tag: "folder", name: e.name, path: e.path_display });
      else if (e[".tag"] === "file") out.push({ tag: "file", name: e.name, path: e.path_display, rev: e.rev });
    }
    if (!r.has_more) break;
    r = await rpc(token, "files/list_folder/continue", { cursor: r.cursor });
  }
  return out.sort((a, b) => (a.tag === b.tag ? a.name.localeCompare(b.name, "ja") : a.tag === "folder" ? -1 : 1));
}

export async function downloadFile(token: string, path: string): Promise<{ content: string; rev: string }> {
  const res = await fetch(`${CONTENT}/files/download`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Dropbox-API-Arg": headerSafeJson({ path }) },
  });
  if (!res.ok) throw new Error(`download ${res.status}: ${await res.text()}`);
  const meta = JSON.parse(res.headers.get("dropbox-api-result") ?? "{}") as { rev?: string };
  if (!meta.rev) throw new Error("rev を取得できませんでした(dropbox-api-result ヘッダーが読めない可能性)。");
  return { content: await res.text(), rev: meta.rev };
}

export type SaveResult = { ok: true; rev: string } | { ok: false; conflict: true } ;

/** Dropbox の競合エラー(path/conflict)かどうかを判定する。 */
export function isConflictBody(body: unknown): boolean {
  const e = (body as { error?: { ".tag"?: string; reason?: { ".tag"?: string }; path?: { ".tag"?: string }; } })?.error;
  if (!e) return false;
  // upload のエラーは { error: { ".tag": "path", reason: { ".tag": "conflict", ... } } }
  return e[".tag"] === "path" && (e.reason?.[".tag"] === "conflict" || e.path?.[".tag"] === "conflict");
}

async function upload(token: string, path: string, content: string, mode: unknown): Promise<SaveResult> {
  const res = await fetch(`${CONTENT}/files/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/octet-stream",
      "Dropbox-API-Arg": headerSafeJson({ path, mode, autorename: false, mute: true }),
    },
    body: new TextEncoder().encode(content),
  });
  if (res.ok) return { ok: true, rev: ((await res.json()) as { rev: string }).rev };
  const text = await res.text();
  if (res.status === 409) {
    try {
      if (isConflictBody(JSON.parse(text))) return { ok: false, conflict: true };
    } catch {
      // JSON でなければそのままエラーにする
    }
  }
  throw new Error(`upload ${res.status}: ${text}`);
}

/** 開いたときの rev を渡して保存する。他で更新されていれば conflict を返す。 */
export const saveWithRev = (token: string, path: string, rev: string, content: string) =>
  upload(token, path, content, { ".tag": "update", update: rev });

/** 競合を承知で上書きする(「それでも上書き」)。 */
export const saveOverwrite = (token: string, path: string, content: string) =>
  upload(token, path, content, { ".tag": "overwrite" });
