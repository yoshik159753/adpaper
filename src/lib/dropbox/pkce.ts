// Dropbox OAuth2 (PKCE, offline access) をブラウザだけで行うための小さな関数群。
// App secret は使わない(公開リポジトリのため)。

const AUTHORIZE_URL = "https://www.dropbox.com/oauth2/authorize";
const TOKEN_URL = "https://api.dropboxapi.com/oauth2/token";
const REVOKE_URL = "https://api.dropboxapi.com/2/auth/token/revoke";

export const SCOPES = ["files.metadata.read", "files.content.read", "files.content.write"];

function base64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function randomString(byteLength = 32): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(byteLength)));
}

export async function codeChallengeS256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export function buildAuthorizeUrl(p: {
  appKey: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
}): string {
  const q = new URLSearchParams({
    client_id: p.appKey,
    response_type: "code",
    redirect_uri: p.redirectUri,
    code_challenge: p.codeChallenge,
    code_challenge_method: "S256",
    token_access_type: "offline",
    scope: SCOPES.join(" "),
    state: p.state,
  });
  return `${AUTHORIZE_URL}?${q.toString()}`;
}

export type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

async function postForm(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  });
  if (!res.ok) throw new Error(`token endpoint ${res.status}: ${await res.text()}`);
  return (await res.json()) as TokenResponse;
}

export function exchangeCode(p: {
  appKey: string;
  code: string;
  verifier: string;
  redirectUri: string;
}): Promise<TokenResponse> {
  return postForm({
    grant_type: "authorization_code",
    code: p.code,
    code_verifier: p.verifier,
    client_id: p.appKey,
    redirect_uri: p.redirectUri,
  });
}

export function refreshAccessToken(p: { appKey: string; refreshToken: string }): Promise<TokenResponse> {
  return postForm({ grant_type: "refresh_token", refresh_token: p.refreshToken, client_id: p.appKey });
}

/** アクセストークンを取り消す。対応するリフレッシュトークンも無効になる想定(要実機確認)。 */
export async function revokeToken(accessToken: string): Promise<void> {
  const res = await fetch(REVOKE_URL, { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`revoke ${res.status}: ${await res.text()}`);
}
