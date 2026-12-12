// リフレッシュトークンの保持ルール: 最終利用から3日(使うたびに延長)。純粋な関数だけにして試験しやすくしている。

export const SESSION_TTL_MS = 3 * 24 * 60 * 60 * 1000;
/** 書き込みが多くなりすぎないよう、最終利用時刻の更新はこの間隔以上あけて行う。 */
export const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

export type StoredSession = {
  refreshToken: string;
  /** 最後に使った時刻(ミリ秒)。 */
  lastUsedAt: number;
};

export function expiresAt(s: StoredSession): number {
  return s.lastUsedAt + SESSION_TTL_MS;
}

export function isExpired(s: StoredSession, now: number): boolean {
  return now >= expiresAt(s);
}

/** 期限内なら最終利用時刻を延ばした新しい値を返す。間隔内なら同じ値を返す。 */
export function touch(s: StoredSession, now: number): { session: StoredSession; changed: boolean } {
  if (now - s.lastUsedAt < TOUCH_INTERVAL_MS) return { session: s, changed: false };
  return { session: { ...s, lastUsedAt: now }, changed: true };
}
