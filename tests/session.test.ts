import { describe, expect, it } from "vitest";
import { expiresAt, isExpired, SESSION_TTL_MS, TOUCH_INTERVAL_MS, touch } from "@/lib/dropbox/session";

const DAY = 24 * 60 * 60 * 1000;
const base = { refreshToken: "r", lastUsedAt: 1_000_000 };

describe("トークンの保持期間(最終利用から3日)", () => {
  it("期限は最終利用から3日後", () => {
    expect(SESSION_TTL_MS).toBe(3 * DAY);
    expect(expiresAt(base)).toBe(base.lastUsedAt + 3 * DAY);
  });
  it("3日未満なら有効、3日ちょうどで期限切れ", () => {
    expect(isExpired(base, base.lastUsedAt + 3 * DAY - 1)).toBe(false);
    expect(isExpired(base, base.lastUsedAt + 3 * DAY)).toBe(true);
  });
  it("使うたびに延長される(間隔以上あいたとき)", () => {
    const now = base.lastUsedAt + 2 * DAY;
    const r = touch(base, now);
    expect(r.changed).toBe(true);
    expect(r.session.lastUsedAt).toBe(now);
    expect(isExpired(r.session, now + 2 * DAY)).toBe(false);
  });
  it("短い間隔では書き込まない", () => {
    const r = touch(base, base.lastUsedAt + TOUCH_INTERVAL_MS - 1);
    expect(r.changed).toBe(false);
    expect(r.session).toBe(base);
  });
});
