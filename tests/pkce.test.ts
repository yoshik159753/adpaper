import { describe, expect, it } from "vitest";
import { buildAuthorizeUrl, codeChallengeS256, randomString } from "@/lib/dropbox/pkce";

describe("PKCE", () => {
  it("RFC 7636 付録 B の例と同じ code_challenge になる", async () => {
    expect(await codeChallengeS256("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });
  it("ランダム文字列は URL に使える文字だけで毎回違う", () => {
    const a = randomString(32);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a).not.toBe(randomString(32));
  });
  it("認可 URL に offline・S256・スコープが入る", () => {
    const u = new URL(buildAuthorizeUrl({ appKey: "k", redirectUri: "https://x/y/", codeChallenge: "c", state: "s" }));
    expect(u.searchParams.get("token_access_type")).toBe("offline");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("scope")).toBe("files.metadata.read files.content.read files.content.write");
    expect(u.searchParams.get("client_id")).toBe("k");
  });
});
