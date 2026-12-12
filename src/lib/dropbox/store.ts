import { del, get, set } from "idb-keyval";
import type { StoredSession } from "./session";

const SESSION_KEY = "adpaper:session";
const draftKey = (path: string) => `adpaper:draft:${path}`;

export const loadSession = () => get<StoredSession>(SESSION_KEY);
export const saveSession = (s: StoredSession) => set(SESSION_KEY, s);
/** トークンだけ消す。未保存の下書きは消さない(決定事項)。 */
export const clearSession = () => del(SESSION_KEY);

export type Draft = { content: string; baseRev: string; savedAt: number };
export const loadDraft = (path: string) => get<Draft>(draftKey(path));
export const saveDraft = (path: string, d: Draft) => set(draftKey(path), d);
export const clearDraft = (path: string) => del(draftKey(path));
