import { buildAuthorizeUrl, codeChallengeS256, exchangeCode, randomString, refreshAccessToken, revokeToken } from "./pkce";
import { isExpired, touch, type StoredSession } from "./session";
import { clearSession, loadSession, saveSession } from "./store";

const VERIFIER_KEY = "adpaper:pkce-verifier";
const STATE_KEY = "adpaper:pkce-state";

// アクセストークンはメモリ上にだけ置く(短命。保存しない)。
let cached: { token: string; expiresAt: number } | null = null;
const SAFETY_MS = 60_000;

export const appKey = () => process.env.NEXT_PUBLIC_DROPBOX_APP_KEY ?? "";

export async function startLogin(redirectUri: string): Promise<void> {
  const verifier = randomString(48);
  const state = randomString(16);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  sessionStorage.setItem(STATE_KEY, state);
  const codeChallenge = await codeChallengeS256(verifier);
  window.location.assign(buildAuthorizeUrl({ appKey: appKey(), redirectUri, codeChallenge, state }));
}

/** ログイン後に戻ってきたとき、URL の code をトークンに交換して保存する。 */
export async function finishLogin(redirectUri: string, code: string, state: string): Promise<void> {
  const expected = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  if (!expected || !verifier || expected !== state) throw new Error("state が一致しません。もう一度ログインしてください。");
  const t = await exchangeCode({ appKey: appKey(), code, verifier, redirectUri });
  if (!t.refresh_token) throw new Error("リフレッシュトークンが返ってきませんでした(token_access_type=offline を確認)。");
  await saveSession({ refreshToken: t.refresh_token, lastUsedAt: Date.now() });
}

export type AccessResult =
  | { status: "ok"; accessToken: string; session: StoredSession }
  | { status: "none" }
  | { status: "expired" };

/**
 * 保存済みセッションからアクセストークンを得る。
 * 期限切れなら Dropbox 側で取り消し、保存したトークンを消す(下書きは残す)。
 */
export async function getAccessToken(now = Date.now()): Promise<AccessResult> {
  const stored = await loadSession();
  if (!stored) {
    cached = null;
    return { status: "none" };
  }
  const key = appKey();
  if (isExpired(stored, now)) {
    try {
      const t = await refreshAccessToken({ appKey: key, refreshToken: stored.refreshToken });
      await revokeToken(t.access_token);
    } catch {
      // すでに無効な場合などは、ローカルの削除だけ行う。
    }
    cached = null;
    await clearSession();
    return { status: "expired" };
  }
  const { session, changed } = touch(stored, now);
  if (changed) await saveSession(session);
  if (cached && cached.expiresAt - SAFETY_MS > now) return { status: "ok", accessToken: cached.token, session };
  const t = await refreshAccessToken({ appKey: key, refreshToken: stored.refreshToken });
  cached = { token: t.access_token, expiresAt: now + t.expires_in * 1000 };
  return { status: "ok", accessToken: t.access_token, session };
}

export async function logout(): Promise<void> {
  cached = null;
  const stored = await loadSession();
  if (stored) {
    try {
      const t = await refreshAccessToken({ appKey: appKey(), refreshToken: stored.refreshToken });
      await revokeToken(t.access_token);
    } catch {
      // 取り消しに失敗してもローカルは消す。
    }
  }
  await clearSession();
}
