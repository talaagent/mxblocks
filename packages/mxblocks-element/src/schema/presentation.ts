import { httpsUrl, isObj, line, mxcUri } from "./common.ts";

export const MAX_AVATAR_SIZE = 64;
export interface Author {
  name: string;
  detail: string | null;
  avatar: { url: string; size: number } | null;
}
export interface Badge {
  text: string;
  tone: "neutral" | "positive" | "warning" | "negative";
}

/** Strictly project untrusted metadata; invalid images never reach a DOM sink. */
export function parseAuthor(value: unknown): Author | null {
  if (!isObj(value)) return null;
  const name = line(value.name, 120);
  if (!name) return null;
  let avatar: Author["avatar"] = null;
  if (isObj(value.avatar)) {
    const url = mxcUri(value.avatar.url) ?? httpsUrl(value.avatar.url);
    const size = value.avatar.size ?? 32;
    if (
      url &&
      typeof size === "number" &&
      Number.isInteger(size) &&
      size >= 1 &&
      size <= MAX_AVATAR_SIZE
    )
      avatar = { url, size };
  }
  return { name, detail: line(value.detail, 200), avatar };
}
export function parseBadge(value: unknown): Badge | null {
  if (!isObj(value)) return null;
  const text = line(value.text, 80);
  if (!text) return null;
  const tone = value.tone;
  return {
    text,
    tone: tone === "positive" || tone === "negative" || tone === "warning" ? tone : "neutral",
  };
}
